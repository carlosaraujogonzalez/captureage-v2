package com.cag.aoe2.captureagev2.replay;

import com.cag.aoe2.captureagev2.model.Match;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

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

    private final Path cacheDir;
    private final Path parsedDir;
    private final Path savegameDir;
    private final String remoteUrlTemplate;
    private final String communityUrlTemplate;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .followRedirects(HttpClient.Redirect.NORMAL)
            .connectTimeout(Duration.ofSeconds(5))
            .build();

    public ReplayResolverService(
            @Value("${captureage.replay.cache-dir:replays}") String cacheDir,
            @Value("${captureage.replay.parsed-dir:replays-parsed}") String parsedDir,
            @Value("${captureage.replay.savegame-dir:}") String savegameDir,
            @Value("${captureage.replay.remote-url-template:}") String remoteUrlTemplate,
            @Value("${captureage.replay.community-url-template:}") String communityUrlTemplate
    ) {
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
                    .min(Comparator.comparingLong(p -> Math.abs(p.toFile().lastModified() - match.getPlayedAt()
                            .toEpochSecond(ZoneOffset.UTC) * 1000L)));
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
                    .timeout(Duration.ofSeconds(15))
                    .header("User-Agent", "CaptureAge-v2")
                    .GET()
                    .build();

            Path temp = cacheDir.resolve(target.getFileName().toString() + ".part");
            HttpResponse<Path> res = httpClient.send(req, HttpResponse.BodyHandlers.ofFile(temp));
            if (res.statusCode() == 200 && isNonEmptyFile(temp)) {
                Files.move(temp, target, java.nio.file.StandardCopyOption.REPLACE_EXISTING);
                return Optional.of(target);
            }
            Files.deleteIfExists(temp);
        } catch (Exception ignored) {
            // Si la fuente falla o no tiene el replay, continuamos
        }
        return Optional.empty();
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
