package com.cag.aoe2.captureagev2.sync;

import com.cag.aoe2.captureagev2.sync.dto.ExternalMatchDto;

import java.util.List;

public interface MatchSourceClient {
    List<ExternalMatchDto> fetchRecentMatches(List<Long> profileIds);
}
