package com.ziggiz.backend.controller;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.core.env.Environment;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.http.MediaType;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.time.LocalDate;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Contract test for every endpoint the React app consumes. It uses the real
 * HTTP stack, the real database and the real seeder, so a frontend/backend
 * field rename or status-code change fails here.
 */
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
                "spring.datasource.url=jdbc:h2:mem:contracttest;DB_CLOSE_DELAY=-1",
                "app.admin-password=contract-admin-pass",
                "spring.h2.console.enabled=true",
                "payment.youcanpay.enabled=false"
        }
)
@ActiveProfiles("dev")
public class ApiContractIntegrationTest {

    @LocalServerPort
    private int port;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private Environment environment;

    private RestClient client;
    private String token;

    @BeforeEach
    protected void setUp() throws Exception {
        client = RestClient.builder().baseUrl("http://localhost:" + port).build();
        token = login();
    }

    @Test
    @DisplayName("public catalogue, reviews and booking endpoints match the frontend contract")
    protected void publicEndpoints() throws Exception {
        var health = client.get().uri("/api/health").retrieve().toEntity(String.class);
        assertEquals("ok", health.getBody());
        assertEquals("nosniff", health.getHeaders().getFirst("X-Content-Type-Options"));
        assertEquals("DENY", health.getHeaders().getFirst("X-Frame-Options"));

        var secureHealth = client.get().uri("/api/health")
                .header("X-Forwarded-Proto", "https")
                .retrieve().toEntity(String.class);
        assertEquals("max-age=31536000; includeSubDomains",
                secureHealth.getHeaders().getFirst("Strict-Transport-Security"));

        JsonNode services = json(client.get().uri("/api/services").retrieve().body(String.class));
        assertEquals(6, services.size());
        JsonNode excursions = findByName(services, "Excursions");
        JsonNode detail = json(client.get().uri("/api/services/{id}", excursions.path("id").asLong())
                .retrieve().body(String.class));
        assertEquals("Excursions", detail.path("name").asText());
        assertEquals(13, detail.path("options").size());
        assertTrue(excursions.path("requiresTime").asBoolean());

        JsonNode reviews = json(client.get().uri("/api/reviews").retrieve().body(String.class));
        assertEquals(3, reviews.size());

        JsonNode availability = json(client.get().uri("/api/payments/availability").retrieve().body(String.class));
        assertFalse(availability.path("enabled").asBoolean());
        assertEquals(2, availability.path("methods").size());
        assertEquals("CARD", availability.path("methods").get(0).asText());
        assertEquals("CASH", availability.path("methods").get(1).asText());

        String email = "contract-" + System.nanoTime() + "@example.com";
        JsonNode createdReview = json(client.post()
                .uri("/api/reviews")
                .contentType(MediaType.APPLICATION_JSON)
                .body(objectMapper.writeValueAsString(Map.of(
                        "name", "Contract Test",
                        "email", email,
                        "quote", "The booking and review contract works end to end.",
                        "role", "Tester"
                )))
                .retrieve()
                .body(String.class));
        assertTrue(createdReview.path("ok").asBoolean());
        long reviewId = createdReview.path("review").path("id").asLong();
        assertFalse(createdReview.path("review").path("displayed").asBoolean());

        JsonNode booking = json(client.post()
                .uri("/api/bookings")
                .contentType(MediaType.APPLICATION_JSON)
                .body(objectMapper.writeValueAsString(Map.of(
                        "service", "Excursions",
                        "option", "Agadir Tour",
                        "date", LocalDate.now().plusDays(30).toString(),
                        "time", "15:00",
                        "people", 2,
                        "name", "Contract Test",
                        "email", email,
                        "message", "Contract check",
                        "paymentMethod", "CASH"
                )))
                .retrieve()
                .body(String.class));
        assertTrue(booking.path("ok").asBoolean());
        long bookingId = booking.path("booking").path("id").asLong();
        assertEquals("Excursions", booking.path("booking").path("serviceName").asText());
        assertEquals("PENDING", booking.path("booking").path("status").asText());
        assertEquals("CASH", booking.path("booking").path("paymentMethod").asText());

        JsonNode detailBooking = json(client.get().uri("/api/bookings/{id}", bookingId)
                .header("Authorization", "Bearer " + token).retrieve().body(String.class));
        assertEquals(email, detailBooking.path("customerEmail").asText());
        client.patch().uri("/api/bookings/{id}/status", bookingId).header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).body(Map.of("status", "CONFIRMED")).retrieve().toBodilessEntity();
        var filtered = client.get().uri("/api/bookings/status/CONFIRMED")
                .header("Authorization", "Bearer " + token).retrieve().toEntity(String.class);
        assertTrue(filtered.getHeaders().getCacheControl().contains("no-store"));
        assertTrue(json(filtered.getBody()).valueStream().anyMatch(row -> row.path("id").asLong() == bookingId));
        if (environment.matchesProfiles("prod")) {
            var debug = assertThrows(RestClientResponseException.class, () -> client.get().uri("/api/debug/db")
                    .header("Authorization", "Bearer " + token).retrieve().toBodilessEntity());
            assertEquals(404, debug.getStatusCode().value());
        } else {
            var debug = json(client.get().uri("/api/debug/db").header("Authorization", "Bearer " + token)
                    .retrieve().body(String.class));
            assertTrue(debug.path("bookings").isArray());
            var denied = assertThrows(RestClientResponseException.class, () -> client.get().uri("/api/debug/db")
                    .retrieve().toBodilessEntity());
            assertEquals(401, denied.getStatusCode().value());
        }
        cleanupReview(reviewId);
        cleanupBooking(bookingId);
    }

    @Test
    @DisplayName("admin login unlocks the booking and review management endpoints")
    protected void adminEndpoints() throws Exception {
        assertFalse(token.isBlank());

        JsonNode bookings = json(client.get()
                .uri("/api/bookings")
                .header("Authorization", "Bearer " + token)
                .retrieve()
                .body(String.class));
        assertTrue(bookings.isArray());

        JsonNode allReviews = json(client.get()
                .uri("/api/reviews/all")
                .header("Authorization", "Bearer " + token)
                .retrieve()
                .body(String.class));
        assertTrue(allReviews.isArray());
        assertTrue(allReviews.size() >= 3);

        String email = "admin-contract-" + System.nanoTime() + "@example.com";
        long reviewId = json(client.post()
                .uri("/api/reviews")
                .contentType(MediaType.APPLICATION_JSON)
                .body(objectMapper.writeValueAsString(Map.of(
                        "name", "Admin Contract",
                        "email", email,
                        "quote", "A review waiting for the moderation queue."
                )))
                .retrieve()
                .body(String.class))
                .path("review").path("id").asLong();

        JsonNode approved = json(client.patch()
                .uri("/api/reviews/{id}/approve", reviewId)
                .header("Authorization", "Bearer " + token)
                .retrieve()
                .body(String.class));
        assertTrue(approved.path("displayed").asBoolean());

        JsonNode latest = json(client.get().uri("/api/reviews/latest").retrieve().body(String.class));
        assertEquals(3, latest.size());
        assertEquals(reviewId, latest.get(0).path("id").asLong());

        JsonNode rejected = json(client.patch()
                .uri("/api/reviews/{id}/reject", reviewId)
                .header("Authorization", "Bearer " + token)
                .retrieve()
                .body(String.class));
        assertFalse(rejected.path("displayed").asBoolean());

        JsonNode afterRejection = json(client.get().uri("/api/reviews/latest").retrieve().body(String.class));
        assertEquals(3, afterRejection.size());
        assertTrue(afterRejection.get(0).path("id").asLong() < reviewId);

        cleanupReview(reviewId);
    }

    @Test
    @DisplayName("admin endpoints reject missing and invalid tokens")
    protected void adminEndpointsRequireAuth() {
        RestClientResponseException missing = assertThrows(RestClientResponseException.class,
                () -> client.get().uri("/api/bookings").retrieve().toBodilessEntity());
        assertEquals(401, missing.getStatusCode().value());

        RestClientResponseException invalid = assertThrows(RestClientResponseException.class,
                () -> client.get().uri("/api/bookings")
                        .header("Authorization", "Bearer not-a-jwt")
                        .retrieve()
                        .toBodilessEntity());
        assertEquals(401, invalid.getStatusCode().value());
    }

    @Test
    protected void reviewCursorReturnsDistinctPagesAndRejectsInvalidLimits() {
        JsonNode first = json(client.get().uri("/api/reviews?limit=2").retrieve().body(String.class));
        assertEquals(2, first.size());
        long cursor = first.get(1).path("id").asLong();
        JsonNode second = json(client.get().uri("/api/reviews?after={id}&limit=2", cursor).retrieve().body(String.class));
        assertEquals(1, second.size());
        assertTrue(second.get(0).path("id").asLong() > cursor);
        var invalid = assertThrows(RestClientResponseException.class,
                () -> client.get().uri("/api/reviews?limit=101").retrieve().toBodilessEntity());
        assertEquals(400, invalid.getStatusCode().value());
    }

    @Test
    @DisplayName("oversized payload fields are rejected before they reach the database")
    protected void oversizedPayloadsAreRejected() {
        var longQuote = assertThrows(RestClientResponseException.class,
                () -> client.post().uri("/api/reviews")
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(objectMapper.writeValueAsString(Map.of(
                                "name", "Oversized Review",
                                "email", "oversized@example.com",
                                "quote", "x".repeat(2001)
                        )))
                        .retrieve().toBodilessEntity());
        assertEquals(400, longQuote.getStatusCode().value());

        var longPassword = assertThrows(RestClientResponseException.class,
                () -> client.post().uri("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(objectMapper.writeValueAsString(Map.of(
                                "email", "admin@ziggiz.com",
                                "password", "x".repeat(129)
                        )))
                        .retrieve().toBodilessEntity());
        assertEquals(400, longPassword.getStatusCode().value());
    }

    @Test
    protected void missingBookingStatusIsAClientError() {
        var invalid = assertThrows(RestClientResponseException.class,
                () -> client.patch().uri("/api/bookings/1/status").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).body("{}").retrieve().toBodilessEntity());
        assertEquals(400, invalid.getStatusCode().value());
    }

    @Test
    protected void consoleFollowsApplicationProfile() {
        if (environment.matchesProfiles("prod")) {
            var missing = assertThrows(RestClientResponseException.class, () -> client.get().uri("/h2-console/")
                    .retrieve().toBodilessEntity());
            assertEquals(404, missing.getStatusCode().value());
        } else {
            var console = client.get().uri("/h2-console/").retrieve().toEntity(String.class);
            assertEquals(200, console.getStatusCode().value());
            assertEquals("SAMEORIGIN", console.getHeaders().getFirst("X-Frame-Options"));
        }
    }

    @Test
    protected void webhookSizeIsBoundedBeforeParsing() {
        var large = assertThrows(RestClientResponseException.class, () -> client.post().uri("/api/payments/webhook/youcanpay")
                .contentType(MediaType.APPLICATION_JSON).body(new byte[256 * 1024 + 1]).retrieve().toBodilessEntity());
        assertEquals(413, large.getStatusCode().value());
    }

    private String login() throws Exception {
        JsonNode response = json(client.post()
                .uri("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .body(objectMapper.writeValueAsString(Map.of(
                        "email", "admin@ziggiz.com",
                        "password", "contract-admin-pass"
                )))
                .retrieve()
                .body(String.class));
        assertTrue(response.path("ok").asBoolean());
        String value = response.path("user").path("token").asText();
        assertNotNull(value);
        return value;
    }

    private void cleanupReview(long id) {
        client.delete().uri("/api/reviews/{id}", id)
                .header("Authorization", "Bearer " + token)
                .retrieve()
                .toBodilessEntity();
    }

    private void cleanupBooking(long id) {
        client.delete().uri("/api/bookings/{id}", id)
                .header("Authorization", "Bearer " + token)
                .retrieve()
                .toBodilessEntity();
    }

    private JsonNode json(String body) {
        return objectMapper.readTree(body);
    }

    private JsonNode findByName(JsonNode array, String name) {
        for (JsonNode node : array) {
            if (name.equals(node.path("name").asText())) {
                return node;
            }
        }
        throw new AssertionError("Missing service " + name);
    }
}
