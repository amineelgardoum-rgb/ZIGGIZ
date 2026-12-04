package com.ziggiz.backend.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.UUID;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

@Entity
@Table(name = "bookings", indexes = {
        @Index(name = "ix_booking_slot", columnList = "option_id, date, session_time, status"),
        // Admin lists filter by status and page by id.
        @Index(name = "ix_booking_status_id", columnList = "status, id")
})
@Setter
@Getter
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class Booking {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /**
     * The option is the single source of truth for the service too:
     * a booking cannot reference a service independently of its option.
     */
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "option_id", nullable = false)
    @ToString.Exclude
    private ServiceOption option;

    @Column(nullable = false)
    private LocalDate date;

    @Column(name = "session_time")
    private LocalTime sessionTime;

    @Column(nullable = false)
    private Integer people;

    /**
     * Price snapshot at booking time. The option price can change later, but
     * the customer must be charged the amount they saw when booking.
     * Null means the option is priced on request.
     */
    @Column(precision = 10, scale = 2)
    private BigDecimal unitPriceMad;

    @Column(precision = 10, scale = 2)
    private BigDecimal totalPriceMad;

    /**
     * The user supplies the contact email. New bookings snapshot the submitted guest name.
     */
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    @ToString.Exclude
    private User user;

    private String customerName;

    @JsonIgnore
    @Column(length = 64, updatable = false)
    private String paymentAccessHash;

    public String issuePaymentToken() {
        String token = UUID.randomUUID().toString();
        paymentAccessHash = HexFormat.of().formatHex(hash(token));
        return token;
    }

    public boolean permitsPaymentAccess(String token) {
        return paymentAccessHash != null && token != null && token.length() == 36
                && MessageDigest.isEqual(HexFormat.of().parseHex(paymentAccessHash), hash(token));
    }

    private static byte[] hash(String token) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }

    private String message;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    @Builder.Default
    private BookingStatus status = BookingStatus.PENDING;

    /**
     * CARD bookings are paid through YouCan Pay before arrival; CASH bookings
     * are settled with the crew on arrival. Nullable for rows created before
     * the column existed; the API reports those as CASH.
     */
    @Enumerated(EnumType.STRING)
    @Column(name = "payment_method", length = 16)
    @Builder.Default
    private PaymentMethod paymentMethod = PaymentMethod.CASH;

    @Column(nullable = false)
    @Builder.Default
    private LocalDateTime createdAt = LocalDateTime.now();
}
