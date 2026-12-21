package com.cag.aoe2.captureagev2.desktop;

import com.cag.aoe2.captureagev2.desktop.wire.CadeRemoteGrpc;
import com.cag.aoe2.captureagev2.desktop.wire.Observation.*;
import io.grpc.ManagedChannel;
import io.grpc.Status;
import io.grpc.StatusRuntimeException;
import io.grpc.netty.shaded.io.grpc.netty.NettyChannelBuilder;
import io.grpc.stub.StreamObserver;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

/** One explicitly configured local replay at a time. Never searches for a game or reads a video. */
final class ReplayEngine implements AutoCloseable {
    record Player(int id, long market, long sent, long received) {}
    record View(String status, UUID id, long build, long api, long frames, Long firstTick, Long tick,
                long patches, long reversePatches, long skippedSteps, long removals, long market,
                long tributes, List<Player> players) {}
    record Result(String status, boolean accepted, Boolean changed, Integer perspective) {}
    enum Action { PAUSE, RESUME, PERSPECTIVE }

    private final int port;
    private final java.util.concurrent.ScheduledExecutorService timer =
            Executors.newSingleThreadScheduledExecutor(Thread.ofPlatform().daemon().factory());
    private Session active;
    private long touched;

    ReplayEngine(int port) {
        this.port = port;
        if (configured()) timer.scheduleWithFixedDelay(this::expire,5,5,TimeUnit.SECONDS);
    }

    private boolean configured() {
        return port > 0 && port <= 65535;
    }

    private static View offline(String status) {
        return new View(status,null,0,0,0,null,null,0,0,0,0,0,0,List.of());
    }

    private static String error(Throwable e) {
        return switch (Status.fromThrowable(e).getCode()) {
            case PERMISSION_DENIED, UNAUTHENTICATED -> "denied";
            case UNIMPLEMENTED, RESOURCE_EXHAUSTED -> "incompatible";
            case DEADLINE_EXCEEDED -> "timeout";
            default -> "unavailable";
        };
    }

    synchronized View open() {
        if (!configured()) return offline("disabled");
        if (active != null && !active.channel.isShutdown()) return offline("busy");
        var channel = NettyChannelBuilder.forAddress("127.0.0.1",port)
                .usePlaintext().disableRetry().maxInboundMessageSize(16*1024*1024).build();
        try {
            var info = CadeRemoteGrpc.newBlockingStub(channel).withDeadlineAfter(2,TimeUnit.SECONDS)
                    .info(VersionQuery.getDefaultInstance());
            if (info.getGameBuild()==0 || info.getApiVersion()==0) {
                channel.shutdownNow();
                return offline("incompatible");
            }
            active = new Session(channel,info);
            touched = System.nanoTime();
            var options = ObservationOptions.newBuilder().setOmitCommands(true).setOmitParticles(true).build();
            CadeRemoteGrpc.newStub(channel).frames(options,active);
            return active.view();
        } catch (StatusRuntimeException e) {
            channel.shutdownNow();
            return offline(error(e));
        }
    }

    private boolean owns(UUID id) {
        return active != null && active.id.equals(id);
    }

    synchronized View read(UUID id) {
        if (!owns(id)) return offline("closed");
        touched = System.nanoTime();
        return active.view();
    }

    synchronized Result control(UUID id, Action action, Integer player) {
        if (!owns(id) || !active.ready()) return new Result("not_ready",false,null,null);
        touched = System.nanoTime();
        var client = CadeRemoteGrpc.newBlockingStub(active.channel).withDeadlineAfter(2,TimeUnit.SECONDS);
        try {
            if (action == Action.PERSPECTIVE) {
                if (player==null || player<1 || player>8) return new Result("invalid",false,null,null);
                var reply = client.setPerspective(PerspectiveRequest.newBuilder().setPlayerId(player).build());
                boolean accepted = reply.getSuccess() && player == reply.getPlayerId();
                return new Result(accepted ? "ok" : "rejected",accepted,null,reply.getPlayerId());
            }
            var reply = client.pause(PlaybackRequest.newBuilder().setPaused(action == Action.PAUSE).build());
            return new Result(reply.getSuccess() ? "ok" : "rejected",reply.getSuccess(),reply.getChanged(),null);
        } catch (StatusRuntimeException e) {
            return new Result(error(e),false,null,null);
        }
    }

    synchronized void disconnect(UUID id) {
        if (owns(id)) {
            active.finish("closed");
            active = null;
        }
    }

    private synchronized void expire() {
        if (active == null) return;
        long now = System.nanoTime();
        if (now-touched > TimeUnit.SECONDS.toNanos(90)) disconnect(active.id);
        else active.checkFirstFrame(now);
    }

    @Override public synchronized void close() {
        if (active != null) disconnect(active.id);
        timer.shutdownNow();
    }

    private static final class Session implements StreamObserver<Batch> {
        final UUID id = UUID.randomUUID();
        final ManagedChannel channel;
        final Versions version;
        final long started = System.nanoTime();
        private final long[] trades = new long[9], sent = new long[9], received = new long[9];
        private String status = "waiting";
        private Long firstTick, tick;
        private long frames, patches, reverse, skipped, removals, market, tributes;

        Session(ManagedChannel channel, Versions version) {
            this.channel = channel;
            this.version = version;
        }

        synchronized boolean ready() { return "streaming".equals(status) && !channel.isShutdown(); }

        synchronized void checkFirstFrame(long now) {
            if (frames==0 && now-started>TimeUnit.SECONDS.toNanos(12)) finish("no_frames");
        }

        @Override public synchronized void onNext(Batch batch) {
            if (channel.isShutdown()) return;
            for (var sample : batch.getSamplesList()) {
                long time = Integer.toUnsignedLong(sample.getClock());
                // Never combine counts from a reset clock with the previous run.
                if (tick != null && time<tick) {
                    finish("clock_reset");
                    return;
                }
                if (firstTick==null) firstTick = time;
                status = "streaming";
                tick = time;
                frames++;
                if (!sample.getPatch().isEmpty()) patches++;
                if (!sample.getReversePatch().isEmpty()) reverse++;
                skipped += Integer.toUnsignedLong(sample.getSkippedSteps());
                for (var event : sample.getNotificationsList()) {
                    switch (event.getKindCase()) {
                        case ENTITY_KILLED -> removals++;
                        case TRADE -> {
                            market++;
                            increment(trades,event.getTrade().getPlayerId());
                        }
                        case TRIBUTE -> {
                            tributes++;
                            increment(sent,event.getTribute().getSenderId());
                            increment(received,event.getTribute().getReceiverId());
                        }
                        default -> { /* Ignore chat and other notifications. */ }
                    }
                }
            }
        }

        private void increment(long[] counts, int player) {
            if (player>=1 && player<=8) counts[player]++;
        }

        synchronized View view() {
            List<Player> players = new ArrayList<>();
            for (int i=1;i<=8;i++) {
                if (trades[i]+sent[i]+received[i]>0) players.add(new Player(i,trades[i],sent[i],received[i]));
            }
            return new View(status,id,Integer.toUnsignedLong(version.getGameBuild()),
                    Integer.toUnsignedLong(version.getApiVersion()),frames,firstTick,tick,patches,reverse,
                    skipped,removals,market,tributes,players);
        }

        synchronized void finish(String reason) {
            if (!channel.isShutdown()) {
                status = reason;
                channel.shutdownNow();
            }
        }

        @Override public void onError(Throwable e) { finish(error(e)); }
        @Override public synchronized void onCompleted() { finish(frames==0 ? "no_frames" : "ended"); }
    }
}
