package com.cag.aoe2.captureagev2.sync;

import com.cag.aoe2.captureagev2.model.Match;
import com.cag.aoe2.captureagev2.model.MatchMember;
import com.cag.aoe2.captureagev2.repository.MatchRepository;
import com.cag.aoe2.captureagev2.sync.dto.ExternalMatchDto;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Arrays;
import java.util.List;

@Service
public class MatchSyncService {

    private static final Logger log = LoggerFactory.getLogger(MatchSyncService.class);

    private final MatchRepository repository;
    private final MatchSourceClient matchSourceClient;
    private final List<Long> profileIds;

    public MatchSyncService(
            MatchRepository repository,
            MatchSourceClient matchSourceClient,
            @Value("${app.sync.profile-ids:}") String rawProfileIds
    ) {
        this.repository = repository;
        this.matchSourceClient = matchSourceClient;
        this.profileIds = Arrays.stream(rawProfileIds.split(","))
                .map(String::trim)
                .filter(s -> !s.isBlank())
                .map(Long::valueOf)
                .toList();
    }

    @Transactional
    public int syncMatches() {
        List<ExternalMatchDto> incoming = matchSourceClient.fetchRecentMatches(profileIds);
        if (incoming.isEmpty()) {
            log.info("No se recibieron partidas nuevas para los perfiles {}.", profileIds);
            return 0;
        }

        int processed = 0;
        for (ExternalMatchDto dto : incoming) {
            if (dto.matchUuid() == null || dto.matchUuid().isBlank()) {
                continue;
            }

            Match match = repository.findByMatchUuid(dto.matchUuid()).orElseGet(Match::new);

            match.setMatchUuid(dto.matchUuid());
            match.setMapName(dto.mapName());
            match.setDurationSeconds(dto.durationSeconds());
            match.setPatchVersion(dto.patchVersion());
            match.setPlayedAt(dto.playedAt());

            List<MatchMember> mappedMembers = dto.members().stream()
                    .map(m -> {
                        MatchMember member = new MatchMember();
                        member.setProfileId(m.profileId());
                        member.setCivilizationId(m.civilizationId());
                        member.setTeamId(m.teamId());
                        member.setOutcome(m.outcome());
                        member.setOldRating(m.oldRating());
                        member.setNewRating(m.newRating());
                        return member;
                    })
                    .toList();

            match.replaceMembers(mappedMembers);

            repository.save(match);
            processed++;
        }

        log.info("Sincronización real completada: {} partidas procesadas.", processed);
        return processed;
    }
}
