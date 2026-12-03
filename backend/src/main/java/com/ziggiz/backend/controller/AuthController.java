package com.ziggiz.backend.controller;

import com.ziggiz.backend.config.JwtUtil;
import com.ziggiz.backend.config.LoginAttemptService;
import com.ziggiz.backend.dto.AuthRequest;
import com.ziggiz.backend.dto.AuthResponse;
import com.ziggiz.backend.model.User;
import com.ziggiz.backend.repository.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Locale;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final UserRepository userRepository;
    private final JwtUtil jwtUtil;
    private final LoginAttemptService loginAttemptService;

    private final org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder encoder = new org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder();

    @PostMapping("/login")
    public ResponseEntity<Map<String, Object>> login(
            @Valid @RequestBody AuthRequest request,
            HttpServletRequest httpRequest) {
        String clientKey = clientKey(httpRequest);
        if (loginAttemptService.isBlocked(clientKey)) {
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .header(HttpHeaders.RETRY_AFTER, String.valueOf(loginAttemptService.retryAfterSeconds(clientKey)))
                    .body(Map.of("ok", false, "error", "Too many login attempts. Try again later."));
        }

        User user = userRepository.findByEmail(normalizeEmail(request.getEmail()))
                .filter(account -> account.getRole() == com.ziggiz.backend.model.Role.ADMIN)
                .orElse(null);

        if (user == null || !user.getPassword().startsWith("$2") || !encoder.matches(request.getPassword(), user.getPassword())) {
            loginAttemptService.loginFailed(clientKey);
            return ResponseEntity.status(401).body(Map.of("ok", false, "error", "Invalid email or password"));
        }

        loginAttemptService.loginSucceeded(clientKey);
        String token = jwtUtil.generateToken(user.getId(), user.getEmail(), user.getRole().name());

        AuthResponse response = AuthResponse.builder()
                .token(token)
                .userId(user.getId())
                .email(user.getEmail())
                .fullName(user.getFullName())
                .role(user.getRole().name())
                .build();

        return ResponseEntity.ok(Map.of("ok", true, "user", response));
    }

    private String clientKey(HttpServletRequest request) {
        String remoteAddress = request == null ? null : request.getRemoteAddr();
        return remoteAddress == null || remoteAddress.isBlank() ? "unknown" : remoteAddress;
    }

    private String normalizeEmail(String email) {
        return email == null ? null : email.trim().toLowerCase(Locale.ROOT);
    }
}
