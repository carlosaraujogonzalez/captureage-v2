package com.cag.aoe2.captureagev2.sync;

import com.cag.aoe2.captureagev2.sync.dto.SyncResultDto;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;

@RestController
@RequestMapping("/api/sync")
public class SyncController {

    private final MatchSyncService matchSyncService;

    public SyncController(MatchSyncService matchSyncService) {
        this.matchSyncService = matchSyncService;
    }

    @PostMapping("/matches")
    public ResponseEntity<SyncResultDto> syncMatches() {
        int processed = matchSyncService.syncMatches();
        SyncResultDto result = new SyncResultDto(processed, Instant.now(), "OK");
        return ResponseEntity.ok(result);
    }
}
