package com.cag.aoe2.captureagev2.desktop;

import com.cag.aoe2.captureagev2.desktop.wire.CadeRemoteGrpc;
import com.cag.aoe2.captureagev2.desktop.wire.Observation.*;
import io.grpc.Status;
import io.grpc.netty.shaded.io.grpc.netty.NettyServerBuilder;
import io.grpc.stub.StreamObserver;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.net.InetSocketAddress;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class DesktopTests {
    @TempDir Path home;

    @Test
    void multipleAccountsAndReplacedFiles() throws Exception {
        Path root = home.resolve("Games/Age of Empires 2 DE");
        var library = new SteamRecordings(root);
        assertTrue(library.refresh().isEmpty());
        String filename = "Partida #1.aoe2record";
        Path one = Files.createDirectories(root.resolve("76561111111111111/savegame"));
        Path two = Files.createDirectories(root.resolve("76561111111112222/savegame"));
        Path other = Files.createDirectories(root.resolve("20717762/savegame"));
        Files.write(other.resolve(filename), new byte[128]);
        Files.write(one.resolve("incomplete.aoe2record"),new byte[1]);
        Files.write(one.resolve("Partida.aoe2spgame"), new byte[128]);
        Files.setLastModifiedTime(Files.write(one.resolve(filename),new byte[70]),FileTime.fromMillis(1000));
        Path current = Files.write(two.resolve(filename), new byte[128]);
        var listing = library.refresh();
        assertEquals(2,listing.size());
        var first = listing.getFirst();
        assertEquals("2222", first.profile());
        assertNotEquals(first.id(),listing.getLast().id());
        assertEquals(listing,library.refresh());
        assertEquals(128,library.read(first.id()).orElseThrow().length);
        assertTrue(library.read(UUID.randomUUID()).isEmpty());
        Files.write(current,new byte[256]);
        assertTrue(library.read(first.id()).isEmpty());
        assertNotEquals(first.id(),library.refresh().getFirst().id());
    }

    @Test
    void observationOffByDefault() {
        assertEquals("disabled", new ReplayObservation(0).read().status());
        assertEquals("disabled", new ReplayObservation(65536).read().status());
    }

    @Test
    void readOnlyStreamOnExplicitLocalService() throws Exception {
        var server = NettyServerBuilder.forAddress(new InetSocketAddress("127.0.0.1",0))
                .addService(new CadeRemoteGrpc.CadeRemoteImplBase() {
                    @Override public void info(VersionQuery query, StreamObserver<Versions> response) {
                        response.onNext(Versions.newBuilder().setGameBuild(188329).setApiVersion(1).build());
                        response.onCompleted();
                    }
                    @Override public void frames(ObservationOptions options, StreamObserver<Batch> response) {
                        if (!options.getOmitCommands() || !options.getOmitParticles()) {
                            response.onError(Status.INVALID_ARGUMENT.asRuntimeException());
                            return;
                        }
                        var sample = Sample.newBuilder().setClock(120)
                                .addNotifications(Notification.newBuilder().setTrade(Presence.getDefaultInstance()))
                                .addNotifications(Notification.getDefaultInstance());
                        response.onNext(Batch.newBuilder().addSamples(sample)
                                .addSamples(Sample.newBuilder().setClock(200)).build());
                        response.onCompleted();
                    }
                }).build().start();
        try {
            var report = new ReplayObservation(server.getPort()).read();
            assertEquals("sampled",report.status());
            assertEquals(188329,report.gameBuild());
            assertEquals(2,report.frames());
            assertEquals(120L,report.firstClock());
            assertEquals(200L,report.lastClock());
            assertEquals(1,report.trades());
            assertEquals(0,report.entityKilled());
        } finally {
            server.shutdownNow();
        }
    }

    @Test
    void serviceCanDeclineAccess() throws Exception {
        var server = NettyServerBuilder.forAddress(new InetSocketAddress("127.0.0.1",0))
                .addService(new CadeRemoteGrpc.CadeRemoteImplBase() {
                    @Override public void info(VersionQuery query, StreamObserver<Versions> response) {
                        response.onError(Status.PERMISSION_DENIED.asRuntimeException());
                    }
                }).build().start();
        try {
            assertEquals("denied",new ReplayObservation(server.getPort()).read().status());
        } finally {
            server.shutdownNow();
        }
    }
}
