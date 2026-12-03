package com.ziggiz.backend.repository;

import com.ziggiz.backend.model.Payment;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface PaymentRepository extends JpaRepository<Payment, Long> {

    boolean existsByBookingId(Long bookingId);

    @EntityGraph(attributePaths = "booking")
    Optional<Payment> findByBookingId(Long bookingId);

    @Query("select p.booking.id from Payment p where p.providerTransactionId = :id")
    Optional<Long> findBookingIdByTransactionId(@Param("id") String id);

    /** [status, count, sum(amountMad)] per payment status, for the admin dashboard. */
    @Query("select p.status, count(p), sum(p.amountMad) from Payment p group by p.status")
    List<Object[]> summarizeByStatus();
}
