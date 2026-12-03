package com.ziggiz.backend.controller;

import com.ziggiz.backend.dto.PaymentInitiateRequest;
import com.ziggiz.backend.dto.PaymentInitiateResponse;
import com.ziggiz.backend.dto.PaymentResponse;
import com.ziggiz.backend.payment.PaymentGateway;
import com.ziggiz.backend.service.PaymentService;
import com.ziggiz.backend.payment.PaymentException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/payments")
@RequiredArgsConstructor
public class PaymentController {

    private static final int MAX_WEBHOOK_BYTES = 256 * 1024;
    private final PaymentService paymentService;

    private final PaymentGateway gateway;

    @GetMapping("/availability")
    public Map<String, Object> availability() {
        boolean enabled = gateway.checkoutAvailable();
        return Map.of(
                "enabled", enabled,
                "methods", List.of("CARD", "CASH")
        );
    }

    /**
     * Step 1 of the YouCan Pay flow. The response contains tokenId/publicKey;
     * the browser renders the card form with yp.js.
     */
    @PostMapping("/bookings/{bookingId}/initiate")
    public ResponseEntity<PaymentInitiateResponse> initiatePayment(
            @PathVariable Long bookingId,
            @Valid @RequestBody PaymentInitiateRequest request,
            @RequestHeader(value = "X-Booking-Token", required = false) String accessToken
    ) {
        return ResponseEntity.ok(paymentService.initiatePayment(bookingId, accessToken));
    }

    @PostMapping("/bookings/{bookingId}/cash")
    public ResponseEntity<Void> chooseCash(
            @PathVariable Long bookingId,
            @Valid @RequestBody PaymentInitiateRequest request,
            @RequestHeader(value = "X-Booking-Token", required = false) String accessToken
    ) {
        paymentService.chooseCash(bookingId, accessToken);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/bookings/{bookingId}")
    public ResponseEntity<PaymentResponse> getPayment(
            @PathVariable Long bookingId,
            @RequestHeader(value = "X-Booking-Token", required = false) String accessToken
    ) {
        return ResponseEntity.ok(paymentService.getPayment(bookingId, accessToken));
    }

    /**
     * Public endpoint called by YouCan Pay. The signature over the raw body is
     * the authentication; do not add a user JWT here.
     */
    @PostMapping("/webhook/youcanpay")
    public ResponseEntity<Map<String, Object>> youCanPayWebhook(
            HttpServletRequest request,
            @RequestHeader(value = "X-YOUCANPAY-SIGNATURE", required = false) String signature
    ) throws IOException {
        byte[] rawBody = request.getInputStream().readNBytes(MAX_WEBHOOK_BYTES + 1);
        if (rawBody.length > MAX_WEBHOOK_BYTES) {
            throw new PaymentException(HttpStatus.CONTENT_TOO_LARGE, "Webhook payload too large.");
        }
        if (rawBody.length == 0) {
            throw new PaymentException(HttpStatus.BAD_REQUEST, "Missing webhook payload.");
        }
        paymentService.handleWebhook(rawBody, signature);
        return ResponseEntity.ok(Map.of("ok", true));
    }
}
