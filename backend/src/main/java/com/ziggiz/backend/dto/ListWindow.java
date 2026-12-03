package com.ziggiz.backend.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.data.domain.Limit;

/** A stable ID cursor. Existing clients can still request the complete collection. */
public record ListWindow(@Min(0) Long after, @Min(1) @Max(100) Integer limit) {
    public long afterId() {
        return after == null ? 0L : after;
    }

    public Limit queryLimit() {
        if (limit != null) {
            return Limit.of(limit);
        }
        return after == null ? Limit.unlimited() : Limit.of(50);
    }
}
