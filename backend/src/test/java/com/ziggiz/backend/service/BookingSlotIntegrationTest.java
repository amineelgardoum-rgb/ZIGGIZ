package com.ziggiz.backend.service;

import com.ziggiz.backend.dto.BookingRequest;
import com.ziggiz.backend.dto.ReviewRequest;
import com.ziggiz.backend.model.BookingStatus;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.stream.IntStream;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * A departure slot belongs to one option, not to the whole service. Two
 * different excursions may leave at the same time; the same excursion may not.
 */
@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:bookingslottest;DB_CLOSE_DELAY=-1")
@Transactional
class BookingSlotIntegrationTest {

    @Autowired
    private BookingService bookingService;

    @Test
    @DisplayName("the same time is allowed on a different option of the same service")
    void sameTimeDifferentOption_isAllowed() {
        LocalDate date = LocalDate.now().plusDays(14);

        assertNotNull(bookingService.createBooking(request("Agadir Tour", "10:00", date, "slot-a@example.com")));
        assertNotNull(bookingService.createBooking(request("Crocoparc", "10:00", date, "slot-b@example.com")));
    }

    @Test
    @DisplayName("the same time on the same option is rejected")
    void sameTimeSameOption_isRejected() {
        LocalDate date = LocalDate.now().plusDays(15);

        bookingService.createBooking(request("Agadir Tour", "10:00", date, "slot-c@example.com"));

        IllegalArgumentException exception = assertThrows(IllegalArgumentException.class,
                () -> bookingService.createBooking(request("Agadir Tour", "10:00", date, "slot-d@example.com")));
        assertTrue(exception.getMessage().contains("time slot"));
    }

    @Test
    void cannotRestoreACancelledBookingAfterItsSlotIsRebooked() {
        LocalDate date = LocalDate.now().plusDays(16);
        var first = bookingService.createBooking(request("Agadir Tour", "10:00", date, "first@example.com"));
        bookingService.updateBookingStatus(first.getId(), BookingStatus.CANCELLED);
        bookingService.createBooking(request("Agadir Tour", "10:00", date, "second@example.com"));

        assertThrows(IllegalArgumentException.class,
                () -> bookingService.updateBookingStatus(first.getId(), BookingStatus.CONFIRMED));
    }

    @Autowired
    private ReviewService reviews;

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void simultaneousSubmissionsCanCreateTheSameGuest() throws Exception {
        var workers = Executors.newFixedThreadPool(4);
        var ready = new CountDownLatch(4);
        var start = new CountDownLatch(1);
        String email = "parallel-" + System.nanoTime() + "@example.com";
        Callable<Long> submit = () -> {
            ready.countDown();
            if (!start.await(5, TimeUnit.SECONDS)) throw new IllegalStateException("start timed out");
            return reviews.createReview(ReviewRequest.builder()
                    .name("Concurrent Guest").email(email).quote("A great surf lesson").build()).getUserId();
        };
        try {
            var submissions = IntStream.range(0, 4).mapToObj(i -> workers.submit(submit)).toList();
            assertTrue(ready.await(5, TimeUnit.SECONDS));
            start.countDown();
            Long userId = submissions.get(0).get(10, TimeUnit.SECONDS);
            for (var submission : submissions) {
                org.junit.jupiter.api.Assertions.assertEquals(userId, submission.get(10, TimeUnit.SECONDS));
            }
        } finally {
            start.countDown();
            workers.shutdownNow();
        }
    }

    private BookingRequest request(String option, String time, LocalDate date, String email) {
        return BookingRequest.builder()
                .service("Excursions")
                .option(option)
                .date(date)
                .time(time)
                .people(2)
                .name("Slot Test")
                .email(email)
                .build();
    }
}
