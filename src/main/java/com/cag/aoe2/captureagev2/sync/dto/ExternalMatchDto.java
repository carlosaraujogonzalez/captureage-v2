package com.cag.aoe2.captureagev2.sync.dto;

import java.time.Instant;
import java.util.List;

public record ExternalMatchDto(
        String matchUuid,
        String mapName,
        Integer durationSeconds,
        String patchVersion,
        Instant playedAt,
        List<ExternalMatchMemberDto> members
) {
    public record ExternalMatchMemberDto(
            Long profileId,
            Integer civilizationId,
            Integer teamId,
            Integer outcome,
            Integer oldRating,
            Integer newRating
    ) {}
}
