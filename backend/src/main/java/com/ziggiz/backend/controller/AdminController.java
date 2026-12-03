package com.ziggiz.backend.controller;

import com.ziggiz.backend.config.JwtUtil;
import com.ziggiz.backend.dto.AdminMetricsResponse;
import com.ziggiz.backend.service.AdminMetricsService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.concurrent.TimeUnit;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminController {

    private final AdminMetricsService adminMetricsService;
    private final JwtUtil jwtUtil;

    /**
     * Dashboard summary: reservation counts by status plus the reservation and
     * payment amounts. Admin token required; never cache the response.
     */
    @GetMapping("/metrics")
    public ResponseEntity<AdminMetricsResponse> getMetrics(HttpServletRequest request) {
        jwtUtil.requireAdmin(request.getHeader("Authorization"));
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(0, TimeUnit.SECONDS).cachePrivate().noStore())
                .body(adminMetricsService.getMetrics());
    }
}
