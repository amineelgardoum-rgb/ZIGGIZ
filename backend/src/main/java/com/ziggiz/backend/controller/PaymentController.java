package com.ziggiz.backend.controller;

import com.ziggiz.backend.dto.PaymentInitiateRequest;
import com.ziggiz.backend.dto.PaymentInitiateResponse;
import com.ziggiz.backend.dto.PaymentResponse;
import com.ziggiz.backend.service.PaymentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/payments")
@RequiredArgsConstructor
public class PaymentController {

    private final PaymentService paymentService;

    private final com.ziggiz.backend.payment.PaymentGateway gateway;

    @GetMapping("/availability")
    public Map<String, Object> availability() {
        boolean enabled = gateway.isConfigured()
                && gateway.publicKey() != null
                && !gateway.publicKey().isBlank();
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
            @Valid @RequestBody PaymentInitiateRequest request
    ) {
        return ResponseEntity.ok(paymentService.initiatePayment(bookingId, request));
    }

    @GetMapping("/bookings/{bookingId}")
    public ResponseEntity<PaymentResponse> getPayment(
            @PathVariable Long bookingId,
            @RequestParam String email
    ) {
        return ResponseEntity.ok(paymentService.getPayment(bookingId, email));
    }

    /**
     * Public endpoint called by YouCan Pay. The signature over the raw body is
     * the authentication; do not add a user JWT here.
     */
    @PostMapping("/webhook/youcanpay")
    public ResponseEntity<Map<String, Object>> youCanPayWebhook(
            @RequestBody byte[] rawBody,
            @RequestHeader(value = "X-YOUCANPAY-SIGNATURE", required = false) String signature
    ) {
        paymentService.handleWebhook(rawBody, signature);
        return ResponseEntity.ok(Map.of("ok", true));
    }
}
