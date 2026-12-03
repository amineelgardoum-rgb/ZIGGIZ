package com.ziggiz.backend.controller;

import com.ziggiz.backend.config.JwtUtil;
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

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * End-to-end coverage for the admin dashboard metrics endpoint: HTTP auth,
 * aggregation of reservation counts and the MAD amount snapshot.
 */
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
                "spring.datasource.url=jdbc:h2:mem:metricstest;DB_CLOSE_DELAY=-1",
                "app.admin-password=metrics-admin-pass",
                "payment.youcanpay.enabled=false"
        }
)
class AdminMetricsIntegrationTest {

    @LocalServerPort
    private int port;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JwtUtil jwtUtil;

    private RestClient client;
    private String adminToken;

    @BeforeEach
    void setUp() throws Exception {
        client = RestClient.builder().baseUrl("http://localhost:" + port).build();
        if (adminToken == null) {
            adminToken = login();
        }
    }

    @Test
    @DisplayName("metrics require an admin token and are never cached")
    void metricsRequireAdmin() {
        RestClientResponseException missing = assertThrows(RestClientResponseException.class,
                () -> client.get().uri("/api/admin/metrics").retrieve().toBodilessEntity());
        assertEquals(401, missing.getStatusCode().value());

        RestClientResponseException invalid = assertThrows(RestClientResponseException.class,
                () -> client.get().uri("/api/admin/metrics")
                        .header("Authorization", "Bearer not-a-jwt")
                        .retrieve().toBodilessEntity());
        assertEquals(401, invalid.getStatusCode().value());

        String clientToken = jwtUtil.generateToken(2L, "client@example.com", "CLIENT");
        RestClientResponseException forbidden = assertThrows(RestClientResponseException.class,
                () -> client.get().uri("/api/admin/metrics")
                        .header("Authorization", "Bearer " + clientToken)
                        .retrieve().toBodilessEntity());
        assertEquals(403, forbidden.getStatusCode().value());

        var response = client.get().uri("/api/admin/metrics")
                .header("Authorization", "Bearer " + adminToken)
                .retrieve()
                .toEntity(String.class);
        assertEquals(200, response.getStatusCode().value());
        assertTrue(response.getHeaders().getFirst("Cache-Control").contains("no-store"));
    }

    @Test
    @DisplayName("metrics expose reservation count and total MAD amount")
    void metricsAggregateReservationsAndAmounts() throws Exception {
        LocalDate date = LocalDate.now().plusDays(40);
        long pendingId = createBooking("Agadir Tour", "10:00", date, 2);
        long confirmedId = createBooking("Paradise Valley", "09:10", date, 1);
        long cancelledId = createBooking("Crocoparc", "10:00", date, 1);

        updateStatus(confirmedId, "CONFIRMED");
        updateStatus(cancelledId, "CANCELLED");

        JsonNode metrics = json(client.get().uri("/api/admin/metrics")
                .header("Authorization", "Bearer " + adminToken)
                .retrieve()
                .body(String.class));

        assertEquals("MAD", metrics.path("currency").asText());
        assertEquals(3, metrics.path("totalReservations").asLong());
        assertEquals(1, metrics.path("pendingReservations").asLong());
        assertEquals(1, metrics.path("confirmedReservations").asLong());
        assertEquals(1, metrics.path("cancelledReservations").asLong());
        assertMoney("1500.00", metrics.path("totalReservationAmountMad"));
        assertMoney("600.00", metrics.path("pendingReservationAmountMad"));
        assertMoney("500.00", metrics.path("confirmedReservationAmountMad"));
        assertMoney("400.00", metrics.path("cancelledReservationAmountMad"));
        assertEquals(0, metrics.path("paidReservations").asLong());
        assertMoney("0.00", metrics.path("paidRevenueMad"));
        assertTrue(pendingId > 0);
    }

    private long createBooking(String option, String time, LocalDate date, int people) throws Exception {
        JsonNode response = json(client.post()
                .uri("/api/bookings")
                .contentType(MediaType.APPLICATION_JSON)
                .body(objectMapper.writeValueAsString(Map.of(
                        "service", "Excursions",
                        "option", option,
                        "date", date.toString(),
                        "time", time,
                        "people", people,
                        "name", "Metrics Test",
                        "email", "metrics-" + System.nanoTime() + "@example.com",
                        "paymentMethod", "CASH"
                )))
                .retrieve()
                .body(String.class));
        assertTrue(response.path("ok").asBoolean());
        return response.path("booking").path("id").asLong();
    }

    private void updateStatus(long bookingId, String status) {
        client.patch().uri("/api/bookings/{id}/status", bookingId)
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("status", status))
                .retrieve()
                .toBodilessEntity();
    }

    private String login() throws Exception {
        JsonNode response = json(client.post()
                .uri("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .body(objectMapper.writeValueAsString(Map.of(
                        "email", "admin@ziggiz.com",
                        "password", "metrics-admin-pass"
                )))
                .retrieve()
                .body(String.class));
        assertTrue(response.path("ok").asBoolean());
        return response.path("user").path("token").asText();
    }

    private void assertMoney(String expected, JsonNode value) {
        assertEquals(0, new BigDecimal(expected).compareTo(value.decimalValue()));
    }

    private JsonNode json(String body) {
        return objectMapper.readTree(body);
    }
}
