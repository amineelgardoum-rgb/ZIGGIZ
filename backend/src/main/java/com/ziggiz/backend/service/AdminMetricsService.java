package com.ziggiz.backend.service;

import com.ziggiz.backend.dto.AdminMetricsResponse;
import com.ziggiz.backend.model.BookingStatus;
import com.ziggiz.backend.model.PaymentStatus;
import com.ziggiz.backend.repository.BookingRepository;
import com.ziggiz.backend.repository.PaymentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;

@Service
@RequiredArgsConstructor
public class AdminMetricsService {

    private static final BigDecimal ZERO = BigDecimal.ZERO.setScale(2);

    private final BookingRepository bookingRepository;
    private final PaymentRepository paymentRepository;

    @Transactional(readOnly = true)
    public AdminMetricsResponse getMetrics() {
        long totalReservations = 0;
        long pendingReservations = 0;
        long confirmedReservations = 0;
        long cancelledReservations = 0;
        BigDecimal totalReservationAmount = ZERO;
        BigDecimal pendingReservationAmount = ZERO;
        BigDecimal confirmedReservationAmount = ZERO;
        BigDecimal cancelledReservationAmount = ZERO;

        for (Object[] row : bookingRepository.summarizeByStatus()) {
            BookingStatus status = (BookingStatus) row[0];
            long count = ((Number) row[1]).longValue();
            BigDecimal amount = money(row[2]);

            totalReservations += count;
            totalReservationAmount = totalReservationAmount.add(amount);
            switch (status) {
                case PENDING -> {
                    pendingReservations = count;
                    pendingReservationAmount = amount;
                }
                case CONFIRMED -> {
                    confirmedReservations = count;
                    confirmedReservationAmount = amount;
                }
                case CANCELLED -> {
                    cancelledReservations = count;
                    cancelledReservationAmount = amount;
                }
            }
        }

        long paidReservations = 0;
        long pendingPayments = 0;
        BigDecimal paidRevenue = ZERO;
        BigDecimal pendingPaymentAmount = ZERO;
        for (Object[] row : paymentRepository.summarizeByStatus()) {
            PaymentStatus status = (PaymentStatus) row[0];
            long count = ((Number) row[1]).longValue();
            BigDecimal amount = money(row[2]);
            switch (status) {
                case PAID -> {
                    paidReservations = count;
                    paidRevenue = amount;
                }
                case PENDING -> {
                    pendingPayments = count;
                    pendingPaymentAmount = amount;
                }
                default -> {
                    // FAILED and REFUNDED rows are intentionally not revenue.
                }
            }
        }

        return AdminMetricsResponse.builder()
                .currency("MAD")
                .totalReservations(totalReservations)
                .pendingReservations(pendingReservations)
                .confirmedReservations(confirmedReservations)
                .cancelledReservations(cancelledReservations)
                .totalReservationAmountMad(totalReservationAmount)
                .pendingReservationAmountMad(pendingReservationAmount)
                .confirmedReservationAmountMad(confirmedReservationAmount)
                .cancelledReservationAmountMad(cancelledReservationAmount)
                .paidReservations(paidReservations)
                .paidRevenueMad(paidRevenue)
                .pendingPayments(pendingPayments)
                .pendingPaymentAmountMad(pendingPaymentAmount)
                .build();
    }

    private BigDecimal money(Object value) {
        if (value == null) {
            return ZERO;
        }
        if (value instanceof BigDecimal decimal) {
            return decimal;
        }
        return new BigDecimal(value.toString());
    }
}
