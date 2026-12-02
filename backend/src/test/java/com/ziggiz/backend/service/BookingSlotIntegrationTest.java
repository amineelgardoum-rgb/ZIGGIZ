package com.ziggiz.backend.service;

import com.ziggiz.backend.dto.BookingRequest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;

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
