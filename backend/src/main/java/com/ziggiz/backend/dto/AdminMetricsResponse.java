package com.ziggiz.backend.dto;

import lombok.*;

import java.math.BigDecimal;

/**
 * Aggregated reservation figures for the admin dashboard. All money values are
 * in MAD and summed from the price snapshot stored on each booking, so later
 * catalogue price changes do not rewrite history.
 */
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AdminMetricsResponse {
    private long totalReservations;
    private long pendingReservations;
    private long confirmedReservations;
    private long cancelledReservations;

    /** Sum of every reservation, including cancelled ones. */
    private BigDecimal totalReservationAmountMad;
    /** Sum of reservations still waiting for confirmation. */
    private BigDecimal pendingReservationAmountMad;
    /** Sum of confirmed reservations. */
    private BigDecimal confirmedReservationAmountMad;
    /** Sum of cancelled reservations, kept for reconciliation. */
    private BigDecimal cancelledReservationAmountMad;

    /** Bookings whose online payment reached the PAID state. */
    private long paidReservations;
    private BigDecimal paidRevenueMad;

    /** Online payments still waiting for the provider webhook. */
    private long pendingPayments;
    private BigDecimal pendingPaymentAmountMad;

    private String currency;
}
