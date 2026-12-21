package com.cag.aoe2.captureagev2.desktop;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.BasicFileAttributes;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.HashMap;

import static java.nio.file.LinkOption.NOFOLLOW_LINKS;

/** Local index. Clients receive opaque references, never paths to open. */
final class SteamRecordings {
    static final int LIMIT = 64 * 1024 * 1024;
    private final Path root;
    private volatile Map<UUID, Entry> entries = Map.of();
    private record Entry(Path path, long modified, long size) {}
    record Recording(UUID id, String profile, String name, long modified, long size) {}

    SteamRecordings(Path root) {
        this.root = root.toAbsolutePath().normalize();
    }

    synchronized List<Recording> refresh() throws IOException {
        var previous = new HashMap<Entry, UUID>();
        entries.forEach((id, entry) -> previous.put(entry, id));
        var active = new HashMap<UUID, Entry>();
        var found = new ArrayList<Recording>();
        if (Files.isDirectory(root, NOFOLLOW_LINKS)) {
            try (var profiles = Files.list(root)) {
                for (Path profile : profiles.toList()) {
                    String steamId = profile.getFileName().toString();
                    if (!steamId.matches("[0-9]{17}") || !Files.isDirectory(profile, NOFOLLOW_LINKS)) continue;
                    for (Entry entry : recordingsIn(profile.resolve("savegame"))) {
                        UUID id = previous.computeIfAbsent(entry, ignored -> UUID.randomUUID());
                        active.put(id,entry);
                        found.add(new Recording(id, steamId.substring(13), entry.path.getFileName().toString(),
                                entry.modified, entry.size));
                    }
                }
            }
        }
        entries = Map.copyOf(active);
        found.sort(Comparator.comparingLong(Recording::modified).reversed().thenComparing(Recording::name));
        return List.copyOf(found);
    }

    private List<Entry> recordingsIn(Path directory) throws IOException {
        if (!Files.isDirectory(directory, NOFOLLOW_LINKS)) return List.of();
        var result = new ArrayList<Entry>();
        try (var files = Files.list(directory)) {
            for (Path file : files.toList()) {
                if (!file.getFileName().toString().toLowerCase(Locale.ROOT).endsWith(".aoe2record")) continue;
                try {
                    Entry entry = stat(file);
                    if (entry != null) result.add(entry);
                } catch (IOException ignored) {
                    // A recording may disappear or be locked while the game writes it.
                }
            }
        }
        return result;
    }

    private Entry stat(Path file) throws IOException {
        var attrs = Files.readAttributes(file, BasicFileAttributes.class, NOFOLLOW_LINKS);
        if (!attrs.isRegularFile() || attrs.size() < 48 || attrs.size() > LIMIT) return null;
        return new Entry(file, attrs.lastModifiedTime().toMillis(), attrs.size());
    }

    Optional<byte[]> read(UUID id) throws IOException {
        Entry selected = entries.get(id);
        if (selected == null) return Optional.empty();
        Path file = selected.path;
        if (!file.toRealPath().equals(root.toRealPath().resolve(root.relativize(file))) ||
                !selected.equals(stat(file))) return Optional.empty();
        try (var in = Files.newInputStream(file, NOFOLLOW_LINKS)) {
            byte[] data = in.readNBytes((int) selected.size + 1);
            if (data.length != selected.size || !selected.equals(stat(file))) return Optional.empty();
            return Optional.of(data);
        }
    }
}
