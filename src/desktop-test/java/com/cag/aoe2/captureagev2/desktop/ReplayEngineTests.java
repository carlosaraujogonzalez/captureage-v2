package com.cag.aoe2.captureagev2.desktop;

import com.cag.aoe2.captureagev2.desktop.wire.CadeRemoteGrpc;
import com.cag.aoe2.captureagev2.desktop.wire.Observation.*;
import com.google.protobuf.ByteString;
import io.grpc.Status;
import io.grpc.netty.shaded.io.grpc.netty.NettyServerBuilder;
import io.grpc.stub.StreamObserver;
import org.junit.jupiter.api.Test;

import java.net.InetSocketAddress;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Consumer;

import static com.cag.aoe2.captureagev2.desktop.ReplayEngine.Action.*;
import static org.junit.jupiter.api.Assertions.*;

class ReplayEngineTests {
    private static class Source extends CadeRemoteGrpc.CadeRemoteImplBase {
        volatile StreamObserver<Batch> output;
        final CountDownLatch subscribed = new CountDownLatch(1);
        volatile boolean paused, deny;
        final AtomicInteger actions = new AtomicInteger();

        @Override public void info(VersionQuery query, StreamObserver<Versions> response) {
            if (deny) {
                response.onError(Status.PERMISSION_DENIED.asRuntimeException());
                return;
            }
            response.onNext(Versions.newBuilder().setGameBuild(188329).setApiVersion(1).build());
            response.onCompleted();
        }

        @Override public void frames(ObservationOptions options, StreamObserver<Batch> response) {
            if (!options.getOmitCommands() || !options.getOmitParticles()) {
                response.onError(Status.INVALID_ARGUMENT.asRuntimeException());
                return;
            }
            output=response;
            subscribed.countDown();
        }

        @Override public void pause(PlaybackRequest query, StreamObserver<PlaybackReply> response) {
            actions.incrementAndGet();
            if (deny) {
                response.onError(Status.PERMISSION_DENIED.asRuntimeException());
                return;
            }
            boolean changed=paused!=query.getPaused();
            paused=query.getPaused();
            response.onNext(PlaybackReply.newBuilder().setSuccess(true).setChanged(changed).build());
            response.onCompleted();
        }

        @Override public void setPerspective(PerspectiveRequest query, StreamObserver<PerspectiveReply> response) {
            actions.incrementAndGet();
            response.onNext(PerspectiveReply.newBuilder().setSuccess(true).setPlayerId(3).build());
            response.onCompleted();
        }

        void emit(int tick) {
            output.onNext(Batch.newBuilder().addSamples(Sample.newBuilder().setClock(tick)
                    .setPatch(ByteString.copyFromUtf8("sample")).setReversePatch(ByteString.copyFromUtf8("delta"))
                    .addNotifications(Notification.newBuilder().setTrade(Market.newBuilder().setPlayerId(3)))
                    .addNotifications(Notification.newBuilder().setTribute(
                            Transfer.newBuilder().setSenderId(3).setReceiverId(7)))).build());
        }
    }

    private void run(Source source, Consumer<ReplayEngine> test) throws Exception {
        var server=NettyServerBuilder.forAddress(new InetSocketAddress("127.0.0.1",0))
                .addService(source).build().start();
        try (var engine=new ReplayEngine(server.getPort())) { test.accept(engine); }
        finally { server.shutdownNow(); }
    }

    @Test void noConfigurationOrDeniedServiceNeverEnablesControls() throws Exception {
        try (var disabled=new ReplayEngine(0)) {
            assertEquals("disabled",disabled.open().status());
        }
        var source=new Source();
        source.deny=true;
        run(source, engine -> {
            assertEquals("denied",engine.open().status());
            assertFalse(engine.control(java.util.UUID.randomUUID(),PAUSE,null).accepted());
            assertEquals(0,source.actions.get());
        });
    }

    @Test void realRpcCallsRequireFramesAndRespectReplies() throws Exception {
        var source=new Source();
        run(source, engine -> {
            var id=engine.open().id();
            assertNotNull(id);
            assertEquals("busy",engine.open().status());
            assertFalse(engine.control(id,PAUSE,null).accepted());
            org.awaitility.Awaitility.await().atMost(3,TimeUnit.SECONDS).until(()->source.subscribed.getCount()==0);
            source.emit(272000);
            org.awaitility.Awaitility.await().atMost(3,TimeUnit.SECONDS).until(()->engine.read(id).frames()==1);
            var view=engine.read(id);
            assertEquals(272000L,view.tick());
            assertEquals(1,view.patches());
            assertEquals(1,view.reversePatches());
            assertEquals(new ReplayEngine.Player(3,1,1,0),view.players().getFirst());
            assertEquals(new ReplayEngine.Player(7,0,0,1),view.players().getLast());
            assertFalse(engine.control(id,PERSPECTIVE,9).accepted());
            assertEquals(0,source.actions.get());
            assertTrue(engine.control(id,PAUSE,null).changed());
            assertTrue(source.paused);
            assertFalse(engine.control(id,PAUSE,null).changed());
            assertTrue(engine.control(id,RESUME,null).accepted());
            assertFalse(source.paused);
            assertTrue(engine.control(id,PERSPECTIVE,3).accepted());
            assertFalse(engine.control(id,PERSPECTIVE,2).accepted());
            source.deny=true;
            assertEquals("denied",engine.control(id,PAUSE,null).status());
            assertFalse(source.paused);
            engine.disconnect(id);
            assertEquals("closed",engine.read(id).status());
            assertFalse(engine.control(id,PAUSE,null).accepted());
        });
    }

    @Test void resetDoesNotMergeStatsFromDifferentMatches() throws Exception {
        var source=new Source();
        run(source, engine -> {
            var id=engine.open().id();
            org.awaitility.Awaitility.await().atMost(3,TimeUnit.SECONDS).until(()->source.subscribed.getCount()==0);
            source.emit(7000);
            source.emit(9000);
            source.emit(500);
            org.awaitility.Awaitility.await().atMost(3,TimeUnit.SECONDS)
                    .until(()->"clock_reset".equals(engine.read(id).status()));
            var view=engine.read(id);
            assertEquals(9000L,view.tick());
            assertEquals(2,view.frames());
            assertEquals(2,view.market());
            assertFalse(engine.control(id,RESUME,null).accepted());
        });
    }
}
