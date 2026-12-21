package com.cag.aoe2.captureagev2.desktop;

import com.cag.aoe2.captureagev2.desktop.wire.CadeRemoteGrpc;
import com.cag.aoe2.captureagev2.desktop.wire.Observation.ObservationOptions;
import com.cag.aoe2.captureagev2.desktop.wire.Observation.VersionQuery;
import io.grpc.Status;
import io.grpc.StatusRuntimeException;
import io.grpc.netty.shaded.io.grpc.netty.NettyChannelBuilder;

import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

/** Bounded, read-only experiment on a single explicitly configured replay service. */
final class ReplayObservation {
    private final int port;
    private final AtomicBoolean running = new AtomicBoolean();

    ReplayObservation(int port) {
        this.port = port;
    }

    boolean configured() {
        return port > 0 && port <= 65535;
    }

    record Report(String status, long gameBuild, long apiVersion, int frames, Long firstClock,
                  Long lastClock, int entityKilled, int trades, int tributes) {}

    private static class Counters {
        long build, version;
        int frames, kills, trades, tributes;
        Long first, last;

        Report report(String status) {
            return new Report(status, build, version, frames, first, last, kills, trades, tributes);
        }
    }

    Report read() {
        var counters = new Counters();
        if (!configured()) return counters.report("disabled");
        if (!running.compareAndSet(false,true)) return counters.report("busy");
        try {
            return observe(counters);
        } finally {
            running.set(false);
        }
    }

    private Report observe(Counters c) {
        var channel = NettyChannelBuilder.forAddress("127.0.0.1", port)
                .usePlaintext().disableRetry().maxInboundMessageSize(16 * 1024 * 1024).build();
        try {
            var client = CadeRemoteGrpc.newBlockingStub(channel);
            var info = client.withDeadlineAfter(2, TimeUnit.SECONDS).info(VersionQuery.getDefaultInstance());
            c.build = Integer.toUnsignedLong(info.getGameBuild());
            c.version = Integer.toUnsignedLong(info.getApiVersion());
            if (c.build == 0 || c.version == 0) return c.report("incompatible");
            var options = ObservationOptions.newBuilder().setOmitCommands(true).setOmitParticles(true).build();
            var stream = client.withDeadlineAfter(3, TimeUnit.SECONDS).frames(options);
            while (stream.hasNext()) {
                for (var sample : stream.next().getSamplesList()) {
                    long clock = Integer.toUnsignedLong(sample.getClock());
                    if (c.first == null) c.first = clock;
                    c.last = clock;
                    c.frames++;
                    for (var event : sample.getNotificationsList()) {
                        switch (event.getKindCase()) {
                            case ENTITY_KILLED -> c.kills++;
                            case TRADE -> c.trades++;
                            case TRIBUTE -> c.tributes++;
                            default -> { /* Do not extract chats or unknown events. */ }
                        }
                    }
                    if (c.frames >= 256) return c.report("sampled");
                }
            }
            return c.report(c.frames == 0 ? "no_frames" : "sampled");
        } catch (StatusRuntimeException ex) {
            Status.Code code = ex.getStatus().getCode();
            if (code == Status.Code.DEADLINE_EXCEEDED && c.frames > 0) return c.report("sampled");
            return c.report(switch (code) {
                case UNAUTHENTICATED, PERMISSION_DENIED -> "denied";
                case UNIMPLEMENTED, RESOURCE_EXHAUSTED -> "incompatible";
                case DEADLINE_EXCEEDED -> c.version == 0 ? "unavailable" : "no_frames";
                default -> "unavailable";
            });
        } finally {
            channel.shutdownNow();
        }
    }
}
