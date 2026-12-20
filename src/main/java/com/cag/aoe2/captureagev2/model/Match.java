package com.cag.aoe2.captureagev2.model;

import jakarta.persistence.*;
import lombok.Data;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;

@Entity
@Table(name = "matches")
@Data
public class Match {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String matchUuid;

    private String mapName;
    private Integer durationSeconds;
    private String patchVersion;
    private Instant playedAt;

    @OneToMany(mappedBy = "match", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<MatchMember> members = new ArrayList<>();

    public void replaceMembers(List<MatchMember> newMembers) {
        this.members.clear();
        if (newMembers != null) {
            for (MatchMember member : newMembers) {
                member.setMatch(this);
                this.members.add(member);
            }
        }
    }

}
