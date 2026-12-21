package com.cag.aoe2.captureagev2.desktop;

import java.io.IOException;
import java.nio.file.FileAlreadyExistsException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static java.nio.file.LinkOption.NOFOLLOW_LINKS;

/** Copies the exact cached recording that the browser analysed, only on explicit request. */
final class ReplayInstaller {
    record Destination(UUID id, String profile) {}
    record Result(String name, boolean created) {}

    private final Path root;
    private final Path cache;
    private final Map<Path,UUID> folders = new HashMap<>();

    ReplayInstaller(Path root, Path cache) {
        this.root = root.toAbsolutePath().normalize();
        this.cache = cache.toAbsolutePath().normalize();
    }

    private boolean eligible(Path dir) throws IOException {
        return Files.isDirectory(dir.getParent(), NOFOLLOW_LINKS)
                && Files.isDirectory(dir, NOFOLLOW_LINKS)
                && dir.toRealPath().equals(root.toRealPath().resolve(root.relativize(dir)));
    }

    synchronized List<Destination> destinations() throws IOException {
        var current = new HashMap<Path,UUID>();
        if (Files.isDirectory(root, NOFOLLOW_LINKS)) {
            try (var profiles = Files.list(root)) {
                for (Path profile : profiles.toList()) {
                    Path dir = profile.resolve("savegame");
                    if (profile.getFileName().toString().matches("[0-9]{17}") && eligible(dir)) {
                        current.put(dir, folders.getOrDefault(dir, UUID.randomUUID()));
                    }
                }
            }
        }
        folders.clear();
        folders.putAll(current);
        return folders.entrySet().stream()
                .map(e -> new Destination(e.getValue(), e.getKey().getParent().getFileName().toString().substring(9)))
                .sorted(Comparator.comparing(Destination::profile)).toList();
    }

    private static String fingerprint(byte[] bytes) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    synchronized Result prepare(UUID destination, long matchId, String expected) throws IOException {
        Path dir = folders.entrySet().stream().filter(e -> e.getValue().equals(destination))
                .map(Map.Entry::getKey).findFirst().orElseThrow(() -> new IOException("Unknown profile"));
        Path source = cache.resolve(matchId + ".aoe2record");
        if (matchId <= 0 || !eligible(dir) || !Files.isRegularFile(source, NOFOLLOW_LINKS)
                || Files.size(source) > SteamRecordings.LIMIT) throw new IOException("Recording unavailable");
        byte[] bytes;
        try (var in = Files.newInputStream(source, NOFOLLOW_LINKS)) {
            bytes = in.readNBytes(SteamRecordings.LIMIT + 1);
        }
        if (bytes.length < 48 || bytes.length > SteamRecordings.LIMIT || !fingerprint(bytes).equals(expected)) {
            throw new IOException("Recording changed");
        }
        String name = "CaptureAgeV2-" + matchId + ".aoe2record";
        Path target = dir.resolve(name);
        if (Files.exists(target, NOFOLLOW_LINKS)) {
            if (Files.isRegularFile(target, NOFOLLOW_LINKS) && Files.size(target) == bytes.length) {
                try (var in = Files.newInputStream(target, NOFOLLOW_LINKS)) {
                    if (Arrays.equals(in.readNBytes(bytes.length + 1), bytes)) return new Result(name, false);
                }
            }
            throw new FileAlreadyExistsException(name);
        }
        Path temp = Files.createTempFile(dir, ".cav2-", ".part");
        try {
            Files.write(temp, bytes);
            Files.move(temp, target); // Never replace a player's file.
            return new Result(name, true);
        } finally {
            Files.deleteIfExists(temp);
        }
    }
}
