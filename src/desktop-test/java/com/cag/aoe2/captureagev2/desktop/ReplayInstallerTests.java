package com.cag.aoe2.captureagev2.desktop;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.IOException;
import java.nio.file.FileAlreadyExistsException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class ReplayInstallerTests {
    @TempDir Path home;

    @Test
    void prepareIsExplicitIdempotentAndDoesNotReplaceDifferentData() throws Exception {
        Path cache = Files.createDirectory(home.resolve("cache"));
        Path a = Files.createDirectories(home.resolve("76561111111111111/savegame"));
        Path b = Files.createDirectories(home.resolve("76561111111112222/savegame"));
        Files.createDirectories(home.resolve("20717762/savegame"));
        var installer = new ReplayInstaller(home,cache);
        var profiles = installer.destinations();
        assertEquals(2,profiles.size());
        assertEquals(profiles,installer.destinations());
        UUID profile = profiles.getLast().id();
        byte[] content = new byte[128];
        Path original = Files.write(cache.resolve("456.aoe2record"),content);
        String fingerprint = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(content));
        assertThrows(IOException.class, () -> installer.prepare(UUID.randomUUID(),456,fingerprint));
        assertThrows(IOException.class, () -> installer.prepare(profile,456,"wrong"));
        assertThrows(IOException.class, () -> installer.prepare(profile,789,fingerprint));
        try (var files = Files.list(b)) { assertEquals(0,files.count()); }
        var copy = installer.prepare(profile,456,fingerprint);
        assertTrue(copy.created());
        assertEquals("CaptureAgeV2-456.aoe2record",copy.name());
        assertFalse(Files.exists(a.resolve(copy.name())));
        Path dest = b.resolve(copy.name());
        assertArrayEquals(content,Files.readAllBytes(dest));
        assertFalse(installer.prepare(profile,456,fingerprint).created());
        Files.writeString(dest,"keep me");
        assertThrows(FileAlreadyExistsException.class, () -> installer.prepare(profile,456,fingerprint));
        assertEquals("keep me",Files.readString(dest));
        assertArrayEquals(content,Files.readAllBytes(original));
    }

    @Test
    void noProfileDirectoryIsCreated() throws IOException {
        var root = home.resolve("missing");
        assertTrue(new ReplayInstaller(root,home).destinations().isEmpty());
        assertFalse(Files.exists(root));
    }
}
