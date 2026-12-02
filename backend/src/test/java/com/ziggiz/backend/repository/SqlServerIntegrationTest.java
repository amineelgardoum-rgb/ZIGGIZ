package com.ziggiz.backend.repository;

import com.ziggiz.backend.dto.BookingRequest;
import com.ziggiz.backend.dto.BookingResponse;
import com.ziggiz.backend.model.BookingStatus;
import com.ziggiz.backend.model.PaymentMethod;
import com.ziggiz.backend.service.BookingService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.testcontainers.containers.MSSQLServerContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.time.LocalDate;
import java.time.LocalTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * The unit/contract suites run on H2, but the production database is Azure
 * SQL. This test runs the same repository query against a real SQL Server so
 * dialect-only failures (notably the native time cast) are caught in CI.
 */
@Testcontainers(disabledWithoutDocker = true)
@SpringBootTest(properties = {
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "payment.youcanpay.enabled=false"
})
class SqlServerIntegrationTest {

    @Container
    @ServiceConnection
    static final MSSQLServerContainer<?> SQL_SERVER =
            new MSSQLServerContainer<>("mcr.microsoft.com/mssql/server:2022-latest")
                    .acceptLicense();

    @Autowired
    private BookingService bookingService;

    @Autowired
    private BookingRepository bookingRepository;

    @Test
    @DisplayName("native slot query and payment method work on SQL Server")
    void bookingSlotAndPaymentMethod_workOnSqlServer() {
        LocalDate date = LocalDate.now().plusDays(21);
        String email = "sqlserver-" + System.nanoTime() + "@example.com";

        BookingResponse created = bookingService.createBooking(
                request("Agadir Tour", "10:00", date, email, PaymentMethod.CASH));

        assertEquals("CASH", created.getPaymentMethod());
        assertEquals(PaymentMethod.CASH, bookingRepository.findById(created.getId())
                .orElseThrow()
                .getPaymentMethod());
        assertTrue(bookingRepository.countBookedSlots(
                bookingRepository.findById(created.getId()).orElseThrow().getOption().getId(),
                date,
                LocalTime.of(10, 0),
                BookingStatus.CANCELLED.name()) > 0);

        IllegalArgumentException duplicate = assertThrows(IllegalArgumentException.class,
                () -> bookingService.createBooking(
                        request("Agadir Tour", "10:00", date, "sqlserver-dup@example.com", PaymentMethod.CASH)));
        assertTrue(duplicate.getMessage().contains("time slot"));
    }

    private BookingRequest request(String option, String time, LocalDate date, String email, PaymentMethod method) {
        return BookingRequest.builder()
                .service("Excursions")
                .option(option)
                .date(date)
                .time(time)
                .people(2)
                .name("SQL Server Test")
                .email(email)
                .paymentMethod(method)
                .build();
    }
}
