package com.cag.aoe2.captureagev2.controller;

import com.cag.aoe2.captureagev2.model.Match;
import com.cag.aoe2.captureagev2.model.MatchMember;
import com.cag.aoe2.captureagev2.replay.ReplayResolverService;
import com.cag.aoe2.captureagev2.repository.MatchRepository;
import com.cag.aoe2.captureagev2.web.ReplayDataDto;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/matches")
public class MatchController {

    private final MatchRepository matchRepository;
    private final ReplayResolverService replayResolverService;

    public MatchController(MatchRepository matchRepository, ReplayResolverService replayResolverService) {
        this.matchRepository = matchRepository;
        this.replayResolverService = replayResolverService;
    }

    @GetMapping
    public List<Match> findAll(@RequestParam(required = false) String mapName) {
        if (mapName != null && !mapName.isBlank()) {
            return matchRepository.findByMapNameIgnoreCaseOrderByPlayedAtDesc(mapName.trim());
        }
        return matchRepository.findAllByOrderByPlayedAtDesc();
    }

    @GetMapping("/{id}")
    public ResponseEntity<Match> findById(@PathVariable Long id) {
        return matchRepository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/uuid/{matchUuid}")
    public ResponseEntity<Match> findByMatchUuid(@PathVariable String matchUuid) {
        return matchRepository.findByMatchUuid(matchUuid)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/{matchUuid}/replay-data")
    public ResponseEntity<ReplayDataDto> getReplayData(@PathVariable String matchUuid) {

        Match match = matchRepository.findByMatchUuid(matchUuid).orElse(null);
        if (match == null) {
            return ResponseEntity.notFound().build();
        }

        // 1. Si ya tienes un JSON real generado por Python (aoc-mgz), lo sirves desde aquí.
        //    Ej: Files.exists(Path.of("replays-parsed/" + matchUuid + ".json"))

        // 2. Mientras conectas el parser a cada .aoe2record, devolvemos un esqueleto
        //    con los jugadores reales y la duración exacta de la partida para probar el reproductor.
        String[] palette = { "#3b82f6", "#ef4444", "#22c55e", "#eab308", "#06b6d4", "#a855f7", "#f97316", "#ec4899" };
        List<ReplayDataDto.ReplayPlayerDto> players = new ArrayList<>();
        List<MatchMember> members = match.getMembers();
        for (int i = 0; i < members.size(); i++) {
            MatchMember m = members.get(i);
            players.add(new ReplayDataDto.ReplayPlayerDto(
                    m.getProfileId(),
                    "#" + m.getProfileId(),
                    m.getTeamId() != null ? m.getTeamId() : i,
                    palette[i % palette.length]
            ));
        }

        int duration = match.getDurationSeconds() != null ? match.getDurationSeconds() : 0;

        return ResponseEntity.ok(new ReplayDataDto(
                match.getMatchUuid(),
                match.getMapName(),
                duration,
                false,
                players,
                List.of()
        ));
    }


    // Replays
    @GetMapping("/{matchUuid}/replay/status")
    public ResponseEntity<?> replayStatus(@PathVariable String matchUuid) {
        Match match = matchRepository.findByMatchUuid(matchUuid).orElse(null);
        if (match == null) return ResponseEntity.notFound().build();

        boolean hasParsed = replayResolverService.findParsedJson(matchUuid).isPresent();
        var resolved = replayResolverService.resolve(match);

        return ResponseEntity.ok(Map.of(
                "matchUuid", matchUuid,
                "hasParsedJson", hasParsed,
                "available", resolved.isPresent(),
                "source", resolved.map(ReplayResolverService.ResolvedReplay::source).orElse("none")
        ));
    }

    @GetMapping("/{matchUuid}/replay/download")
    public ResponseEntity<Resource> downloadReplay(@PathVariable String matchUuid) {

        Match match = matchRepository.findByMatchUuid(matchUuid).orElse(null);
        if (match == null) return ResponseEntity.notFound().build();

        return replayResolverService.resolve(match)
                .map(res -> ResponseEntity.ok()
                        .contentType(MediaType.APPLICATION_OCTET_STREAM)
                        .header("X-Replay-Source", res.source())
                        .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + matchUuid + ".aoe2record\"")
                        .body((Resource) new FileSystemResource(res.file())))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping("/{matchUuid}/replay/upload")
    public ResponseEntity<?> uploadReplay(@PathVariable String matchUuid,
                                          @RequestParam("file") MultipartFile file) {
        if (file.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Archivo vacío"));
        }
        try {
            replayResolverService.saveUploadedReplay(matchUuid, file.getBytes());
            return ResponseEntity.ok(Map.of("matchUuid", matchUuid, "status", "cached"));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("message", e.getMessage()));
        }
    }


}
