package com.ziggiz.backend.repository;

import com.ziggiz.backend.model.Booking;
import com.ziggiz.backend.model.BookingStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;

public interface BookingRepository extends JpaRepository<Booking, Long> {

    /**
     * Every booking response needs its option, the option's service and the
     * customer. Fetch them in the same query instead of triggering three
     * lazy loads per booking (N+1).
     */
    @Override
    @EntityGraph(attributePaths = {"option", "option.service", "user"})
    List<Booking> findAll();

    @Override
    @EntityGraph(attributePaths = {"option", "option.service", "user"})
    Optional<Booking> findById(Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Booking> findForUpdateById(Long id);

    /**
     * Slots belong to the option, not the whole service: two different
     * excursions of the same service may run at the same time. A cancelled
     * booking must not keep its slot blocked forever, therefore the status is
     * part of the query.
     *
     * Native SQL with an explicit CAST is required on SQL Server: Hibernate
     * binds LocalTime as datetime, and SQL Server refuses to compare that with
     * the time column ("data types time and datetime are incompatible").
     */
    @Query(value = """
            SELECT COUNT(*)
            FROM bookings b
            WHERE b.option_id = :optionId
              AND b.date = :date
              AND b.session_time = CAST(:sessionTime AS time)
              AND b.status <> :excludedStatus
            """, nativeQuery = true)
    long countBookedSlots(
            @Param("optionId") Long optionId,
            @Param("date") LocalDate date,
            @Param("sessionTime") LocalTime sessionTime,
            @Param("excludedStatus") String excludedStatus
    );

    @EntityGraph(attributePaths = {"option", "option.service", "user"})
    List<Booking> findByIdGreaterThanOrderByIdAsc(long after, Limit limit);

    @EntityGraph(attributePaths = {"option", "option.service", "user"})
    List<Booking> findByStatusAndIdGreaterThanOrderByIdAsc(BookingStatus status, long after, Limit limit);

    /** [status, count, sum(totalPriceMad)] per status, for the admin dashboard. */
    @Query("select b.status, count(b), sum(b.totalPriceMad) from Booking b group by b.status")
    List<Object[]> summarizeByStatus();
}
