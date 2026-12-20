package com.cag.aoe2.captureagev2.sync;

import com.cag.aoe2.captureagev2.sync.dto.ExternalMatchDto;
import com.cag.aoe2.captureagev2.sync.dto.ExternalMatchDto.ExternalMatchMemberDto;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.JsonNode;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

@Component
public class WorldsEdgeMatchClient implements MatchSourceClient {

    private final RestClient restClient;

    public WorldsEdgeMatchClient(
            RestClient.Builder restClientBuilder,
            @Value("${app.sync.base-url}") String baseUrl
    ) {
        this.restClient = restClientBuilder.baseUrl(baseUrl).build();
    }

    @Override
    public List<ExternalMatchDto> fetchRecentMatches(List<Long> profileIds) {
        if (profileIds == null || profileIds.isEmpty()) {
            return List.of();
        }

        String idsParam = profileIds.stream()
                .map(String::valueOf)
                .collect(Collectors.joining(","));

        JsonNode root = restClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/community/leaderboard/getRecentMatchHistory")
                        .queryParam("title", "age2")
                        .queryParam("profile_ids", "[" + idsParam + "]")
                        .build())
                .retrieve()
                .body(JsonNode.class);

        if (root == null || !root.has("matchHistoryStats") || !root.get("matchHistoryStats").isArray()) {
            return List.of();
        }

        List<ExternalMatchDto> result = new ArrayList<>();
        for (JsonNode item : root.get("matchHistoryStats")) {
            long rawId = item.path("id").asLong(0);
            if (rawId <= 0) {
                continue;
            }
            String matchUuid = String.valueOf(rawId);

            String mapName = cleanMapName(item.path("mapname").asText("Unknown"));

            long startTime = item.path("startgametime").asLong(0);
            long completionTime = item.path("completiontime").asLong(0);
            int durationSeconds = (completionTime > startTime)
                    ? (int) (completionTime - startTime)
                    : 0;

            String patchVersion = "unknown";
            Instant playedAt = completionTime > 0
                    ? Instant.ofEpochSecond(completionTime)
                    : Instant.now();

            List<ExternalMatchMemberDto> members = parseMembers(item.path("matchhistorymember"));

            result.add(new ExternalMatchDto(
                    matchUuid,
                    mapName,
                    durationSeconds,
                    patchVersion,
                    playedAt,
                    members
            ));
        }
        return result;
    }

    private String cleanMapName(String rawMap) {
        if (rawMap == null || rawMap.isBlank()) {
            return "Unknown";
        }
        // Limpia .rms, .rms2, .rmx, etc.
        return rawMap.replaceAll("(?i)\\.rms\\d*$", "");
    }

    private List<ExternalMatchMemberDto> parseMembers(JsonNode membersNode) {
        if (membersNode == null || !membersNode.isArray()) {
            return List.of();
        }

        List<ExternalMatchMemberDto> members = new ArrayList<>();
        for (JsonNode m : membersNode) {
            long profileId = m.path("profile_id").asLong(0);
            if (profileId <= 0) {
                continue;
            }
            Integer civId = m.hasNonNull("civilization_id") ? m.get("civilization_id").asInt() : null;
            Integer teamId = m.hasNonNull("teamid") ? m.get("teamid").asInt() : null;
            Integer outcome = m.hasNonNull("outcome") ? m.get("outcome").asInt() : null;
            Integer oldRating = m.hasNonNull("oldrating") ? m.get("oldrating").asInt() : null;
            Integer newRating = m.hasNonNull("newrating") ? m.get("newrating").asInt() : null;

            members.add(new ExternalMatchMemberDto(profileId, civId, teamId, outcome, oldRating, newRating));
        }
        return members;
    }
}
