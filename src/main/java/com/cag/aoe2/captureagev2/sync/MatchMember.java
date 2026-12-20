package com.cag.aoe2.captureagev2.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "match_members")
@Getter
@Setter
public class MatchMember {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "match_id", nullable = false)
    @JsonIgnore
    private Match match;

    @Column(nullable = false)
    private Long profileId;

    private Integer civilizationId;
    private Integer teamId;
    private Integer outcome;
    private Integer oldRating;
    private Integer newRating;
}
