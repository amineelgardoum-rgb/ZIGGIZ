package com.ziggiz.backend.controller;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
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
                "payment.youcanpay.enabled=false"
        }
)
class ApiContractIntegrationTest {

    @LocalServerPort
    private int port;

    @Autowired
    private ObjectMapper objectMapper;

    private RestClient client;
    private String token;

    @BeforeEach
    void setUp() throws Exception {
        client = RestClient.builder().baseUrl("http://localhost:" + port).build();
        if (token == null) {
            token = login();
        }
    }

    @Test
    @DisplayName("public catalogue, reviews and booking endpoints match the frontend contract")
    void publicEndpoints() throws Exception {
        assertEquals("ok", client.get().uri("/api/health").retrieve().body(String.class));

        JsonNode services = json(client.get().uri("/api/services").retrieve().body(String.class));
        assertEquals(6, services.size());
        JsonNode excursions = findByName(services, "Excursions");
        assertEquals(13, excursions.path("options").size());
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

        cleanupReview(reviewId);
        cleanupBooking(bookingId);
    }

    @Test
    @DisplayName("admin login unlocks the booking and review management endpoints")
    void adminEndpoints() throws Exception {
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

        JsonNode rejected = json(client.patch()
                .uri("/api/reviews/{id}/reject", reviewId)
                .header("Authorization", "Bearer " + token)
                .retrieve()
                .body(String.class));
        assertFalse(rejected.path("displayed").asBoolean());

        cleanupReview(reviewId);
    }

    @Test
    @DisplayName("admin endpoints reject missing and invalid tokens")
    void adminEndpointsRequireAuth() {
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

    private JsonNode json(String body) throws Exception {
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
