package com.cag.aoe2.captureagev2.web;

import java.util.List;

public record ReplayDataDto(
        String matchUuid,
        String mapName,
        int durationSeconds,
        boolean hasRealReplay,
        List<ReplayPlayerDto> players,
        List<ReplayEventDto> events
) {
    public record ReplayPlayerDto(
            long profileId,
            String label,
            int teamId,
            String color
    ) {}

    public record ReplayEventDto(
            int t,
            long profileId,
            String type,   // "AGE_UP", "BUILD", "FIGHT", "TECH", "CMD"
            double x,      // Coordenada normalizada 0..1 en el mapa
            double y,      // Coordenada normalizada 0..1 en el mapa
            String detail
    ) {}
}
