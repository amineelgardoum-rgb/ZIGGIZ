package com.ziggiz.backend.config;

import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;

/**
 * Small in-memory brute-force guard for the admin login. The production app
 * runs at most three replicas, so a per-instance window is enough to make
 * password guessing impractical without adding a database round-trip to every
 * login. A successful login clears the counter for that client.
 */
@Component
public class LoginAttemptService {

    private static final int DEFAULT_MAX_ATTEMPTS = 5;
    private static final Duration DEFAULT_WINDOW = Duration.ofMinutes(15);
    private static final int MAX_CLIENTS = 10_000;

    private final int maxAttempts;
    private final Duration window;
    private final LinkedHashMap<String, Attempt> attempts = new LinkedHashMap<>(16, 0.75f, true);

    public LoginAttemptService() {
        this(DEFAULT_MAX_ATTEMPTS, DEFAULT_WINDOW);
    }

    LoginAttemptService(int maxAttempts, Duration window) {
        this.maxAttempts = maxAttempts;
        this.window = window;
    }

    public synchronized boolean isBlocked(String clientKey) {
        Attempt attempt = attempts.get(clientKey);
        if (attempt == null) {
            return false;
        }
        Instant now = Instant.now();
        if (attempt.blockedUntil() != null && attempt.blockedUntil().isAfter(now)) {
            return true;
        }
        if (attempt.blockedUntil() != null || attempt.windowStart().plus(window).isBefore(now)) {
            attempts.remove(clientKey, attempt);
        }
        return false;
    }

    public synchronized long retryAfterSeconds(String clientKey) {
        Attempt attempt = attempts.get(clientKey);
        if (attempt == null || attempt.blockedUntil() == null) {
            return 0;
        }
        long seconds = Duration.between(Instant.now(), attempt.blockedUntil()).toSeconds();
        return Math.max(seconds, 1);
    }

    public synchronized void loginFailed(String clientKey) {
        Instant now = Instant.now();
        Attempt previous = attempts.get(clientKey);
        if (previous != null && previous.blockedUntil() != null && previous.blockedUntil().isAfter(now)) {
            return;
        }
        boolean expired = previous == null || !previous.windowStart().plus(window).isAfter(now);
        int failures = expired ? 1 : previous.failures() + 1;
        Instant windowStart = expired ? now : previous.windowStart();
        Instant blockedUntil = failures >= maxAttempts ? now.plus(window) : null;
        attempts.put(clientKey, new Attempt(failures, windowStart, blockedUntil));
        if (attempts.size() > MAX_CLIENTS) {
            attempts.remove(attempts.keySet().iterator().next());
        }
    }

    public synchronized void loginSucceeded(String clientKey) {
        attempts.remove(clientKey);
    }

    private record Attempt(int failures, Instant windowStart, Instant blockedUntil) {
    }
}
