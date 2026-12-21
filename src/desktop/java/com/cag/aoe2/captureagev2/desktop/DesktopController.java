package com.cag.aoe2.captureagev2.desktop;

import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.annotation.Profile;
import org.springframework.context.event.EventListener;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.awt.Desktop;
import java.io.IOException;
import java.net.URI;
import java.nio.file.Path;
import java.util.List;
import java.util.UUID;

@RestController
@Profile("desktop")
@RequestMapping(value="/api/desktop", headers="X-CaptureAge-Desktop=1")
class DesktopController {
    private static final Logger log = LoggerFactory.getLogger(DesktopController.class);
    private final SteamRecordings library;
    private final ReplayInstaller installer;
    private final ReplayObservation observation;
    private final ReplayEngine engine;
    private final boolean openBrowser;

    DesktopController(@Value("${app.desktop.root}") String root,
                      @Value("${app.captureage.replay.cache-dir:replays}") String cache,
                      @Value("${app.desktop.replay-port}") int port,
                      @Value("${app.desktop.open-browser}") boolean openBrowser) {
        this.installer = new ReplayInstaller(Path.of(root), Path.of(cache));
        this.library = new SteamRecordings(Path.of(root));
        this.observation = new ReplayObservation(port);
        this.engine = new ReplayEngine(port);
        this.openBrowser = openBrowser;
    }

    @EventListener
    void ready(ApplicationReadyEvent event) {
        int port = event.getApplicationContext().getEnvironment().getRequiredProperty("local.server.port", Integer.class);
        URI url = URI.create("http://127.0.0.1:" + port + "/?desktop=1");
        log.info("CaptureAgeV2 Desktop → {}", url);
        if (!openBrowser) return;
        try {
            if (Desktop.isDesktopSupported() && Desktop.getDesktop().isSupported(Desktop.Action.BROWSE)) {
                Desktop.getDesktop().browse(url);
            }
        } catch (IOException | RuntimeException e) {
            log.warn("Abre manualmente la dirección de CaptureAgeV2 Desktop.");
        }
    }

    @ModelAttribute
    void localOnly(HttpServletRequest request) {
        String origin = request.getHeader("Origin");
        String local = "http://127.0.0.1:" + request.getLocalPort();
        if (!"127.0.0.1".equals(request.getRemoteAddr()) || !"127.0.0.1".equals(request.getServerName())
                || (origin != null && !local.equals(origin))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
    }

    record Library(List<SteamRecordings.Recording> recordings, boolean observationEnabled) {}

    @GetMapping("/recordings")
    ResponseEntity<Library> recordings() throws IOException {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(new Library(library.refresh(), observation.configured()));
    }

    @GetMapping(value="/recordings/{id}", produces=MediaType.APPLICATION_OCTET_STREAM_VALUE)
    ResponseEntity<byte[]> recording(@PathVariable UUID id) throws IOException {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(library.read(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND)));
    }

    @GetMapping("/destinations")
    ResponseEntity<List<ReplayInstaller.Destination>> destinations() throws IOException {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(installer.destinations());
    }

    @PostMapping("/destinations/{destination}/recordings/{matchId}")
    ReplayInstaller.Result prepare(@PathVariable UUID destination, @PathVariable long matchId,
                                   @RequestHeader("X-Recording-SHA256") String fingerprint) {
        try {
            return installer.prepare(destination, matchId, fingerprint);
        } catch (java.nio.file.FileAlreadyExistsException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        } catch (IOException ex) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_CONTENT);
        }
    }

    @PostMapping("/observation")
    ResponseEntity<ReplayObservation.Report> observe() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(observation.read());
    }

    @PostMapping("/engine")
    ReplayEngine.View openReplayEngine() {
        return engine.open();
    }

    @GetMapping("/engine/{id}")
    ResponseEntity<ReplayEngine.View> replayEngine(@PathVariable UUID id) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(engine.read(id));
    }

    @PostMapping("/engine/{id}/{action}")
    ReplayEngine.Result replayCommand(@PathVariable UUID id, @PathVariable ReplayEngine.Action action,
                                      @RequestParam(required=false) Integer player) {
        return engine.control(id,action,player);
    }

    @DeleteMapping("/engine/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void disconnectEngine(@PathVariable UUID id) {
        engine.disconnect(id);
    }

    @jakarta.annotation.PreDestroy
    void closeEngine() {
        engine.close();
    }
}
