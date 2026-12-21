package com.cag.aoe2.captureagev2.replay;

import com.cag.aoe2.captureagev2.model.Match;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.InputStream;
import java.util.zip.ZipInputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.Locale;
import java.util.Optional;
import java.util.stream.Stream;

@Service
public class ReplayResolverService {

    private static final int MAX_BYTES = 64 * 1024 * 1024;
    private final String profile;
    private final Path cacheDir;
    private final Path parsedDir;
    private final Path savegameDir;
    private final String remoteUrlTemplate;
    private final String communityUrlTemplate;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .followRedirects(HttpClient.Redirect.NORMAL)
            .connectTimeout(Duration.ofSeconds(12))
            .build();

    public ReplayResolverService(
            @Value("${app.sync.profile-ids}") String profiles,
            @Value("${app.captureage.replay.cache-dir:replays}") String cacheDir,
            @Value("${app.captureage.replay.parsed-dir:replays-parsed}") String parsedDir,
            @Value("${app.captureage.replay.savegame-dir:}") String savegameDir,
            @Value("${app.captureage.replay.remote-url-template:}") String remoteUrlTemplate,
            @Value("${app.captureage.replay.community-url-template:}") String communityUrlTemplate
    ) {
        this.profile = profiles.split(",")[0].trim();
        this.cacheDir = Path.of(cacheDir);
        this.parsedDir = Path.of(parsedDir);
        this.savegameDir = (savegameDir == null || savegameDir.isBlank()) ? null : Path.of(savegameDir);
        this.remoteUrlTemplate = remoteUrlTemplate;
        this.communityUrlTemplate = communityUrlTemplate;
    }

    public record ResolvedReplay(Path file, String source) {}

    public Optional<Path> findParsedJson(String matchUuid) {
        Path json = parsedDir.resolve(sanitizeUuid(matchUuid) + ".json");
        return Files.isRegularFile(json) ? Optional.of(json) : Optional.empty();
    }

    public Optional<ResolvedReplay> resolve(Match match) {
        String safeId = sanitizeUuid(match.getMatchUuid());

        // 1. Caché local / subidos manualmente
        Path cached = cacheDir.resolve(safeId + ".aoe2record");
        if (isNonEmptyFile(cached)) {
            return Optional.of(new ResolvedReplay(cached, "local-cache"));
        }

        // Use the exact game ID before trying any configured local heuristic.
        if (safeId.matches("[0-9]+") && profile.matches("[0-9]+")) {
            String url = "https://aoe.ms/replay/?gameId={matchUuid}&profileId=" + profile;
            var exact = downloadToCache(url, safeId, cached);
            if (exact.isPresent()) return Optional.of(new ResolvedReplay(cached, "ageofempires"));
        }

        // 2. Carpeta savegame local (coincidencia aproximada por fecha YYYY.MM.DD)
        if (savegameDir != null && Files.isDirectory(savegameDir) && match.getPlayedAt() != null) {
            Optional<Path> localMatch = findInSavegame(match);
            if (localMatch.isPresent()) {
                return Optional.of(new ResolvedReplay(localMatch.get(), "savegame-local"));
            }
        }

        // 3. Espejo HTTP propio / configurado
        Optional<Path> fromMirror = downloadToCache(remoteUrlTemplate, match.getMatchUuid(), cached);
        if (fromMirror.isPresent()) {
            return Optional.of(new ResolvedReplay(fromMirror.get(), "http-mirror"));
        }

        // 4. Fuente comunitaria secundaria configurada
        Optional<Path> fromCommunity = downloadToCache(communityUrlTemplate, match.getMatchUuid(), cached);
        if (fromCommunity.isPresent()) {
            return Optional.of(new ResolvedReplay(fromCommunity.get(), "community-source"));
        }

        return Optional.empty();
    }

    public Path saveUploadedReplay(String matchUuid, byte[] bytes) throws Exception {
        Files.createDirectories(cacheDir);
        Path target = cacheDir.resolve(sanitizeUuid(matchUuid) + ".aoe2record");
        Files.write(target, bytes);
        return target;
    }

    private Optional<Path> findInSavegame(Match match) {
        long playedAtMillis = match.getPlayedAt().toEpochMilli();
        String dayPrefix = DateTimeFormatter.ofPattern("yyyy.MM.dd")
                .withZone(ZoneOffset.UTC)
                .format(match.getPlayedAt());
        int playerCount = match.getMembers() != null ? match.getMembers().size() : 0;
        String suffix = playerCount > 0 ? "(" + playerCount + ").aoe2record" : ".aoe2record";

        try (Stream<Path> walk = Files.walk(savegameDir, 2)) {
            return walk
                    .filter(Files::isRegularFile)
                    .filter(p -> {
                        String name = p.getFileName().toString().toLowerCase(Locale.ROOT);
                        return name.endsWith(".aoe2record")
                                && name.contains(dayPrefix)
                                && (playerCount == 0 || name.endsWith(suffix));
                    })
                    .min(Comparator.comparingLong(p -> Math.abs(p.toFile().lastModified() - playedAtMillis)));
        } catch (Exception ignored) {
            return Optional.empty();
        }
    }

    private Optional<Path> downloadToCache(String template, String matchUuid, Path target) {
        if (template == null || template.isBlank()) {
            return Optional.empty();
        }
        try {
            Files.createDirectories(cacheDir);
            String url = template.replace("{matchUuid}", matchUuid);
            HttpRequest req = HttpRequest.newBuilder(URI.create(url))
                    .timeout(Duration.ofSeconds(45))
                    .header("User-Agent", "CaptureAge-v2")
                    .GET()
                    .build();

            HttpResponse<InputStream> response = httpClient.send(req, HttpResponse.BodyHandlers.ofInputStream());
            try (InputStream body = response.body()) {
                if (response.statusCode() != 200) return Optional.empty();
                Path temp = Files.createTempFile(cacheDir, "match-", ".part");
                try {
                    if (!extractRecording(body, temp)) return Optional.empty();
                    Files.move(temp, target, java.nio.file.StandardCopyOption.REPLACE_EXISTING);
                    return Optional.of(target);
                } finally {
                    Files.deleteIfExists(temp);
                }
            }
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
        } catch (IOException | IllegalArgumentException ignored) {
            // Una partida antigua puede haber dejado de estar disponible.
        }
        return Optional.empty();
    }

    static boolean extractRecording(InputStream body, Path target) throws IOException {
        var input = new java.io.BufferedInputStream(body);
        input.mark(2);
        boolean zipped = input.read() == 'P' && input.read() == 'K';
        input.reset();
        if (zipped) {
            try (var zip = new ZipInputStream(input)) {
                var entry = zip.getNextEntry();
                if (entry == null || !entry.getName().toLowerCase(Locale.ROOT).endsWith(".aoe2record"))
                    return false;
                return copyRecording(zip, target);
            }
        }
        return copyRecording(input, target);
    }

    private static boolean copyRecording(InputStream input, Path target) throws IOException {
        byte[] chunk = new byte[16384];
        int total = 0;
        try (var out = Files.newOutputStream(target)) {
            for (int n; (n = input.read(chunk)) != -1;) {
                total += n;
                if (total > MAX_BYTES) return false;
                out.write(chunk, 0, n);
            }
        }
        try (var in = new java.io.DataInputStream(Files.newInputStream(target))) {
            if (total < 48) return false;
            int offset = Integer.reverseBytes(in.readInt());
            return offset > 8 && offset < total - 32;
        }
    }

    private boolean isNonEmptyFile(Path p) {
        try {
            return Files.isRegularFile(p) && Files.size(p) > 0;
        } catch (Exception e) {
            return false;
        }
    }

    private String sanitizeUuid(String uuid) {
        return uuid == null ? "unknown" : uuid.replaceAll("[^a-zA-Z0-9_-]", "");
    }
}
