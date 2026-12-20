package com.cag.aoe2.captureagev2.sync.dto;

import java.time.Instant;

public record SyncResultDto(
        int processedCount,
        Instant syncedAt,
        String status
) {
}
