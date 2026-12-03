package com.ziggiz.backend.payment;

import com.ziggiz.backend.model.BookingStatus;
import com.ziggiz.backend.model.PaymentMethod;
import com.ziggiz.backend.repository.BookingRepository;
import com.ziggiz.backend.service.BookingService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.HexFormat;
import java.util.Map;
import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import static org.junit.jupiter.api.Assertions.*;
import static org.junit.jupiter.api.Assertions.assertEquals;

/**
 * Exercises the complete backend payment path against a real HTTP server:
 * booking -> tokenize -> signed sandbox webhook -> payment status -> booking.
 */
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {"spring.datasource.url=jdbc:h2:mem:paymentflowtest;DB_CLOSE_DELAY=-1",
                "app.admin-password=payment-metrics-test"}
)
@Import(PaymentFlowIntegrationTest.FakeGatewayConfig.class)
class PaymentFlowIntegrationTest {

    private static final String WEBHOOK_SECRET = "integration-test-private-key";

    @LocalServerPort
    private int port;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private BookingRepository bookingRepository;

    @Autowired
    private BookingService bookingService;

    @Test
    @DisplayName("sandbox payment flow confirms the booking after a signed webhook")
    void sandboxPaymentFlow() throws Exception {
        RestClient client = RestClient.builder()
                .baseUrl("http://localhost:" + port)
                .build();

        var login = client.post().uri("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("email", "admin@ziggiz.com", "password", "payment-metrics-test"))
                .retrieve().body(JsonNode.class);
        String admin = login.path("user").path("token").asText();
        String email = "payment-test-" + System.nanoTime() + "@example.com";
        String bookingBody = objectMapper.writeValueAsString(Map.of(
                "service", "Quad Trips",
                "option", "Sunset Dune Run",
                "date", LocalDate.now().plusDays(10).toString(),
                "time", "06:15",
                "people", 2,
                "name", "Payment Test",
                "email", email,
                "paymentMethod", "CARD"
        ));

        JsonNode bookingResponse = objectMapper.readTree(client.post()
                .uri("/api/bookings")
                .contentType(MediaType.APPLICATION_JSON)
                .body(bookingBody)
                .retrieve()
                .body(String.class));
        long bookingId = bookingResponse.path("booking").path("id").asLong();
        assertTrue(bookingId > 0);
        String accessToken = bookingResponse.path("booking").path("paymentAccessToken").asText();
        assertFalse(accessToken.isBlank());

        String initiateBody = objectMapper.writeValueAsString(Map.of("email", email));
        var denied = assertThrows(RestClientResponseException.class,
                () -> client.post().uri("/api/payments/bookings/{id}/initiate", bookingId)
                        .contentType(MediaType.APPLICATION_JSON).body(initiateBody).retrieve().toBodilessEntity());
        assertEquals(403, denied.getStatusCode().value());
        JsonNode initiateResponse = objectMapper.readTree(client.post()
                .uri("/api/payments/bookings/{id}/initiate", bookingId)
                .header("X-Booking-Token", accessToken)
                .contentType(MediaType.APPLICATION_JSON)
                .body(initiateBody)
                .retrieve()
                .body(String.class));

        assertEquals("PENDING", initiateResponse.path("status").asText());
        assertEquals(0, new BigDecimal("900.00")
                .compareTo(initiateResponse.path("amountMad").decimalValue()));
        assertEquals("token-test-1", initiateResponse.path("tokenId").asText());
        var pendingMetrics = metrics(client, admin);
        assertEquals(1, pendingMetrics.path("pendingPayments").asInt());
        assertEquals(0, new BigDecimal("900.00").compareTo(pendingMetrics.path("pendingPaymentAmountMad").decimalValue()));

        assertEquals(204, client.post().uri("/api/payments/bookings/{id}/cash", bookingId)
                .header("X-Booking-Token", accessToken)
                .contentType(MediaType.APPLICATION_JSON).body(initiateBody).retrieve().toBodilessEntity()
                .getStatusCode().value());
        assertEquals(PaymentMethod.CASH,
                bookingRepository.findById(bookingId).orElseThrow().getPaymentMethod());
        assertNull(bookingService.getBookingById(bookingId).getPaymentAccessToken());

        String webhookBody = """
                {"event_name":"transaction.paid","payload":{"transaction":{
                  "id":"tx-test-1","amount":"90000","currency":"MAD",
                  "order_id":"booking-%d"
                }}}
                """.formatted(bookingId);

        String response = client.post()
                .uri("/api/payments/webhook/youcanpay")
                .contentType(MediaType.APPLICATION_JSON)
                .header("X-YOUCANPAY-SIGNATURE", sign(webhookBody))
                .body(webhookBody)
                .retrieve()
                .body(String.class);
        assertEquals("{\"ok\":true}", response);

        var wrongToken = assertThrows(RestClientResponseException.class,
                () -> client.get().uri("/api/payments/bookings/{id}?email={email}", bookingId, email)
                        .header("X-Booking-Token", UUID.randomUUID().toString())
                        .retrieve().toBodilessEntity());
        assertEquals(403, wrongToken.getStatusCode().value());

        var paymentStatus = client.get()
                .uri("/api/payments/bookings/{id}", bookingId)
                .header("X-Booking-Token", accessToken)
                .retrieve()
                .toEntity(String.class);
        assertEquals("no-store", paymentStatus.getHeaders().getCacheControl());
        JsonNode paymentResponse = objectMapper.readTree(paymentStatus.getBody());
        assertEquals("PAID", paymentResponse.path("status").asText());
        assertEquals("CONFIRMED", paymentResponse.path("bookingStatus").asText());
        assertEquals(PaymentMethod.CARD,
                bookingRepository.findById(bookingId).orElseThrow().getPaymentMethod());
        var deletion = assertThrows(ResponseStatusException.class,
                () -> bookingService.deleteBooking(bookingId));
        assertEquals(409, deletion.getStatusCode().value());
        assertEquals(BookingStatus.CONFIRMED,
                bookingRepository.findById(bookingId).orElseThrow().getStatus());

        var paidMetrics = metrics(client, admin);
        assertEquals(1, paidMetrics.path("paidReservations").asInt());
        assertEquals(0, new BigDecimal("900.00").compareTo(paidMetrics.path("paidRevenueMad").decimalValue()));

        String refund = webhookBody.replace("transaction.paid", "transaction.refunded");
        for (String delivery : new String[]{refund, refund, webhookBody}) {
            client.post().uri("/api/payments/webhook/youcanpay").contentType(MediaType.APPLICATION_JSON)
                    .header("X-YOUCANPAY-SIGNATURE", sign(delivery)).body(delivery).retrieve().toBodilessEntity();
        }
        JsonNode refunded = objectMapper.readTree(client.get().uri("/api/payments/bookings/{id}", bookingId)
                .header("X-Booking-Token", accessToken).retrieve().body(String.class));
        assertEquals("REFUNDED", refunded.path("status").asText());
        assertEquals("CANCELLED", refunded.path("bookingStatus").asText());
        var refundMetrics = metrics(client, admin);
        assertEquals(0, refundMetrics.path("paidReservations").asInt());
        assertEquals(0, refundMetrics.path("paidRevenueMad").decimalValue().signum());
    }

    private JsonNode metrics(RestClient client, String admin) {
        return client.get().uri("/api/admin/metrics").header("Authorization", "Bearer " + admin)
                .retrieve().body(JsonNode.class);
    }

    private static String sign(String body) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(WEBHOOK_SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return HexFormat.of().formatHex(mac.doFinal(body.getBytes(StandardCharsets.UTF_8)));
    }

    @TestConfiguration
    static class FakeGatewayConfig {

        @Bean
        @Primary
        PaymentGateway fakePaymentGateway() {
            return new FakePaymentGateway();
        }
    }

    private static class FakePaymentGateway implements PaymentGateway {

        @Override
        public TokenizeResult tokenize(String orderId, BigDecimal amountMad) {
            assertFalse(TransactionSynchronizationManager.isActualTransactionActive());
            return new TokenizeResult("tx-test-1", "token-test-1");
        }

        @Override
        public TransactionResult fetchTransaction(String transactionId) {
            throw new AssertionError("Sandbox flow must not call the live v2 transactions API");
        }

        @Override
        public boolean verifyWebhookSignature(byte[] rawBody, String signature) {
            assertFalse(TransactionSynchronizationManager.isActualTransactionActive());
            try {
                return signature != null && signature.equals(sign(new String(rawBody, StandardCharsets.UTF_8)));
            } catch (Exception ex) {
                throw new IllegalStateException(ex);
            }
        }

        @Override
        public boolean isConfigured() {
            return true;
        }

        @Override
        public String publicKey() {
            return "pub_sandbox_test";
        }

        @Override
        public boolean isSandbox() {
            return true;
        }
    }
}
