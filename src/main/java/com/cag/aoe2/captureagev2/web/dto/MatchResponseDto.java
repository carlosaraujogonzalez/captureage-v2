package com.cag.aoe2.captureagev2.web.dto;

import com.cag.aoe2.captureagev2.model.Match;
import com.cag.aoe2.captureagev2.model.MatchMember;

import java.time.Instant;
import java.util.List;

public record MatchResponseDto(
        Long id,
        String matchUuid,
        String mapName,
        Integer durationSeconds,
        String patchVersion,
        Instant playedAt,
        PlayerSummaryDto primaryPlayer,
        List<PlayerSummaryDto> members
) {
    public record PlayerSummaryDto(
            Long profileId,
            Integer civilizationId,
            Integer teamId,
            Integer outcome,
            Integer oldRating,
            Integer newRating,
            Integer ratingDelta
    ) {}

    public static MatchResponseDto from(Match match, Long primaryProfileId) {
        List<PlayerSummaryDto> memberDtos = match.getMembers().stream()
                .map(MatchResponseDto::toMemberDto)
                .toList();

        PlayerSummaryDto primary = memberDtos.stream()
                .filter(m -> primaryProfileId != null && primaryProfileId.equals(m.profileId()))
                .findFirst()
                .orElse(memberDtos.isEmpty() ? null : memberDtos.get(0));

        return new MatchResponseDto(
                match.getId(),
                match.getMatchUuid(),
                match.getMapName(),
                match.getDurationSeconds(),
                match.getPatchVersion(),
                match.getPlayedAt(),
                primary,
                memberDtos
        );
    }

    private static PlayerSummaryDto toMemberDto(MatchMember m) {
        Integer delta = (m.getOldRating() != null && m.getNewRating() != null)
                ? m.getNewRating() - m.getOldRating()
                : null;
        return new PlayerSummaryDto(
                m.getProfileId(),
                m.getCivilizationId(),
                m.getTeamId(),
                m.getOutcome(),
                m.getOldRating(),
                m.getNewRating(),
                delta
        );
    }
}
