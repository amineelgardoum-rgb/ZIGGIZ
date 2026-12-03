package com.ziggiz.backend.repository;

import com.ziggiz.backend.controller.ApiContractIntegrationTest;
import com.ziggiz.backend.dto.BookingRequest;
import com.ziggiz.backend.dto.BookingResponse;
import com.ziggiz.backend.model.BookingStatus;
import com.ziggiz.backend.model.PaymentMethod;
import com.ziggiz.backend.service.BookingService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.MSSQLServerContainer;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Run the shared HTTP contract, slot concurrency checks and upgrade rehearsal
 * on a disposable SQL Server using the production application profile.
 */
@Testcontainers(disabledWithoutDocker = true)
@ActiveProfiles(value = "prod", inheritProfiles = false)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "app.admin-password=contract-admin-pass",
        "jwt.secret=sql-contract-test-secret-for-this-container-only",
        "payment.youcanpay.success-url=http://localhost/success",
        "payment.youcanpay.error-url=http://localhost/error",
        "payment.youcanpay.enabled=false"
})
class SqlServerIntegrationTest extends ApiContractIntegrationTest {

    @TestConfiguration(proxyBeanMethods = false)
    static class Database {
        @Bean
        @ServiceConnection
        MSSQLServerContainer<?> sqlServer() {
            return new MSSQLServerContainer<>("mcr.microsoft.com/mssql/server:2022-latest").acceptLicense();
        }
    }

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

    @Autowired
    private TransactionTemplate transactions;

    @Autowired
    private JdbcTemplate jdbc;

    @Test
    void anotherOptionCanBeBookedWhileTheFirstBookingIsUncommitted() {
        var worker = Executors.newSingleThreadExecutor();
        LocalDate date = LocalDate.now().plusDays(22);
        try {
            transactions.executeWithoutResult(tx -> {
                bookingService.createBooking(request("Agadir Tour", "10:00", date, "sarah@example.com", PaymentMethod.CASH));
                var other = worker.submit(() -> bookingService.createBooking(
                        request("Crocoparc", "10:00", date, "ahmed@example.com", PaymentMethod.CASH)));
                try {
                    assertEquals("Crocoparc", other.get(5, TimeUnit.SECONDS).getOptionName());
                } catch (Exception ex) {
                    throw new AssertionError(jdbc.queryForList("""
                            SELECT r.wait_type, r.wait_resource, t.text
                            FROM sys.dm_exec_requests r CROSS APPLY sys.dm_exec_sql_text(r.sql_handle) t
                            WHERE r.blocking_session_id > 0
                            """).toString(), ex);
                }
            });
        } finally {
            worker.shutdownNow();
        }
    }

    @Test
    void upgradePreservesLegacyBookingAndCanRunTwice() throws Exception {
        String migration = new ClassPathResource("sql/20261203-booking-access.sql")
                .getContentAsString(StandardCharsets.UTF_8);
        transactions.executeWithoutResult(tx -> {
            var booking = bookingService.createBooking(request("Agadir Tour", "10:00", LocalDate.now().plusDays(25),
                    "migration@example.com", PaymentMethod.CASH));
            jdbc.execute("DROP INDEX ix_booking_slot ON dbo.bookings");
            jdbc.execute("DROP INDEX ix_payment_transaction ON dbo.payments");
            jdbc.execute("ALTER TABLE dbo.bookings DROP COLUMN customer_name, payment_access_hash");
            jdbc.execute("ALTER TABLE dbo.reviews DROP COLUMN author_name");

            jdbc.execute(migration);
            jdbc.execute(migration);
            var legacy = jdbc.queryForMap("SELECT total_price_mad, customer_name, payment_access_hash FROM dbo.bookings WHERE id=?",
                    booking.getId());
            assertEquals(0, new BigDecimal("600.00").compareTo((BigDecimal) legacy.get("total_price_mad")));
            assertNull(legacy.get("customer_name"));
            assertNull(legacy.get("payment_access_hash"));
            assertEquals(2, jdbc.queryForObject("""
                    SELECT COUNT(*) FROM sys.indexes WHERE
                    (object_id=OBJECT_ID('dbo.bookings') AND name='ix_booking_slot') OR
                    (object_id=OBJECT_ID('dbo.payments') AND name='ix_payment_transaction')
                    """, Integer.class));
            tx.setRollbackOnly();
        });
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
