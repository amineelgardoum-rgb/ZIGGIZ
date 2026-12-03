package com.ziggiz.backend.config;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.Duration;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class LoginAttemptServiceTest {

    @Test
    void boundsTrackedClientsAndRetainsRecentlyUsedEntries() {
        var service = new LoginAttemptService(1, Duration.ofMinutes(15));
        for (int i = 0; i < 10_000; i++) {
            service.loginFailed(Integer.toString(i));
        }
        assertTrue(service.isBlocked("0"));
        service.loginFailed("new client");
        assertTrue(service.isBlocked("0"));
        assertFalse(service.isBlocked("1"));
        assertTrue(service.isBlocked("new client"));
    }

    @Test
    @DisplayName("blocks a client after the configured number of failures")
    void loginFailed_whenThresholdReached_blocksClient() {
        LoginAttemptService service = new LoginAttemptService(3, Duration.ofMinutes(15));
        String client = "198.51.100.10";

        service.loginFailed(client);
        service.loginFailed(client);
        assertFalse(service.isBlocked(client));

        service.loginFailed(client);
        assertTrue(service.isBlocked(client));
        assertTrue(service.retryAfterSeconds(client) > 0);
    }

    @Test
    @DisplayName("a successful login clears previous failures")
    void loginSucceeded_clearsFailures() {
        LoginAttemptService service = new LoginAttemptService(2, Duration.ofMinutes(15));
        String client = "198.51.100.11";

        service.loginFailed(client);
        service.loginSucceeded(client);

        service.loginFailed(client);
        assertFalse(service.isBlocked(client));
    }

    @Test
    @DisplayName("the lock expires after the window")
    void isBlocked_whenWindowElapsed_returnsFalse() throws Exception {
        LoginAttemptService service = new LoginAttemptService(1, Duration.ofMillis(50));
        String client = "198.51.100.12";

        service.loginFailed(client);
        assertTrue(service.isBlocked(client));

        Thread.sleep(80);
        assertFalse(service.isBlocked(client));
    }
}
