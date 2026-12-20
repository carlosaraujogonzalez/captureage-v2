package com.cag.aoe2.captureagev2.controller;

import com.cag.aoe2.captureagev2.model.Match;
import com.cag.aoe2.captureagev2.repository.MatchRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/matches")
public class MatchController {

    private final MatchRepository repository;

    public MatchController(MatchRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public List<Match> findAll(@RequestParam(required = false) String mapName) {
        if (mapName != null && !mapName.isBlank()) {
            return repository.findByMapNameIgnoreCaseOrderByPlayedAtDesc(mapName.trim());
        }
        return repository.findAllByOrderByPlayedAtDesc();
    }

    @GetMapping("/{id}")
    public ResponseEntity<Match> findById(@PathVariable Long id) {
        return repository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/uuid/{matchUuid}")
    public ResponseEntity<Match> findByMatchUuid(@PathVariable String matchUuid) {
        return repository.findByMatchUuid(matchUuid)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }
}
