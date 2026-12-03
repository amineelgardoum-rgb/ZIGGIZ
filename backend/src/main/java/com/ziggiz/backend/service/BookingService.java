package com.ziggiz.backend.service;

import com.ziggiz.backend.dto.*;
import com.ziggiz.backend.model.*;
import com.ziggiz.backend.repository.BookingRepository;
import com.ziggiz.backend.repository.PaymentRepository;
import com.ziggiz.backend.repository.ServiceOptionRepository;
import com.ziggiz.backend.repository.SurfServiceRepository;
import com.ziggiz.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.resilience.annotation.Retryable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class BookingService {

    private final BookingRepository bookingRepository;
    private final PaymentRepository paymentRepository;
    private final SurfServiceRepository surfServiceRepository;
    private final ServiceOptionRepository serviceOptionRepository;
    private final UserRepository userRepository;

    @Retryable(includes = DuplicateKeyException.class, maxRetries = 1, delay = 0)
    @Transactional
    public BookingResponse createBooking(BookingRequest request) {
        SurfService surfService = findServiceByName(request.getService());

        LocalTime sessionTime = null;
        if (request.getTime() != null && !request.getTime().isBlank()) {
            sessionTime = LocalTime.parse(request.getTime());
            if (sessionTime.getNano() != 0) {
                throw new IllegalArgumentException("Use a session time in whole seconds.");
            }
        }

        if (surfService.isRequiresTime() && sessionTime == null) {
            throw new IllegalArgumentException("A session time is required for " + surfService.getName() + ".");
        }

        ServiceOption option = serviceOptionRepository
                .findByServiceIdAndName(surfService.getId(), request.getOption())
                .orElseThrow(() -> new IllegalArgumentException(
                        "Option not found: " + request.getOption() + " for service id: " + surfService.getId()));
        if (sessionTime != null) {
            // Serialize concurrent bookings for the same option. Locking by the
            // primary key avoids SQL Server range locks on the two-column index.
            option = serviceOptionRepository.findForUpdateById(option.getId())
                    .orElseThrow(() -> new IllegalArgumentException(
                            "Option not found: " + request.getOption()));
        }
        List<String> allowedTimes = option.getTimes();
        LocalTime requestedTime = sessionTime;
        if (requestedTime != null && !allowedTimes.isEmpty()
                && allowedTimes.stream().noneMatch(slot -> LocalTime.parse(slot).equals(requestedTime))) {
            throw new IllegalArgumentException("Departure time must be one of: " + String.join(", ", allowedTimes));
        }

        requireAvailableSlot(option.getId(), request.getDate(), sessionTime);

        User user = userRepository.findOrCreateGuest(request.getEmail(), request.getName());

        BigDecimal unitPriceMad = option.getPriceMad();
        BigDecimal totalPriceMad = unitPriceMad != null
                ? unitPriceMad.multiply(BigDecimal.valueOf(request.getPeople()))
                : null;

        PaymentMethod paymentMethod = request.getPaymentMethod() != null
                ? request.getPaymentMethod()
                : PaymentMethod.CASH;
        if (paymentMethod == PaymentMethod.CARD
                && (totalPriceMad == null || totalPriceMad.signum() <= 0)) {
            throw new IllegalArgumentException(
                    "Card payment requires a priced option. Choose pay on arrival instead.");
        }

        Booking booking = Booking.builder()
                .option(option)
                .date(request.getDate())
                .sessionTime(sessionTime)
                .people(request.getPeople())
                .unitPriceMad(unitPriceMad)
                .totalPriceMad(totalPriceMad)
                .user(user)
                .customerName(request.getName())
                .message(request.getMessage())
                .status(BookingStatus.PENDING)
                .paymentMethod(paymentMethod)
                .build();

        String token = paymentMethod == PaymentMethod.CARD ? booking.issuePaymentToken() : null;
        BookingResponse response = toResponse(bookingRepository.save(booking));
        response.setPaymentAccessToken(token);
        return response;
    }

    @Transactional(readOnly = true)
    public List<BookingResponse> getAllBookings(ListWindow window) {
        return bookingRepository.findByIdGreaterThanOrderByIdAsc(window.afterId(), window.queryLimit()).stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<BookingResponse> getBookingsByStatus(BookingStatus status, ListWindow window) {
        return bookingRepository.findByStatusAndIdGreaterThanOrderByIdAsc(status, window.afterId(), window.queryLimit()).stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public BookingResponse getBookingById(Long id) {
        Booking booking = bookingRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Booking not found with id: " + id));
        return toResponse(booking);
    }

    @Transactional
    public BookingResponse updateBookingStatus(Long id, BookingStatus status) {
        Booking booking = bookingRepository.findForUpdateById(id)
                .orElseThrow(() -> new IllegalArgumentException("Booking not found with id: " + id));
        if (booking.getStatus() == BookingStatus.CANCELLED && status != BookingStatus.CANCELLED
                && booking.getSessionTime() != null) {
            Long optionId = booking.getOption().getId();
            serviceOptionRepository.findForUpdateById(optionId).orElseThrow();
            requireAvailableSlot(optionId, booking.getDate(), booking.getSessionTime());
        }
        booking.setStatus(status);
        return toResponse(bookingRepository.save(booking));
    }

    @Transactional
    public void deleteBooking(Long id) {
        bookingRepository.findForUpdateById(id).ifPresent(booking -> {
            if (paymentRepository.existsByBookingId(id)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "This booking has a payment record. Cancel the booking to keep its payment history.");
            }
            bookingRepository.delete(booking);
        });
    }

    private void requireAvailableSlot(Long optionId, LocalDate date, LocalTime time) {
        if (time != null && bookingRepository.countBookedSlots(optionId, date, time, BookingStatus.CANCELLED.name()) > 0) {
            throw new IllegalArgumentException("This time slot is already booked. Please choose another time.");
        }
    }

    private SurfService findServiceByName(String name) {
        return surfServiceRepository.findByName(name)
                .orElseThrow(() -> new IllegalArgumentException("Service not found: " + name));
    }

    private BookingResponse toResponse(Booking booking) {
        User user = booking.getUser();
        ServiceOption option = booking.getOption();
        return BookingResponse.builder()
                .id(booking.getId())
                .userId(user.getId())
                .serviceName(option.getService().getName())
                .optionName(option.getName())
                .date(booking.getDate())
                .time(booking.getSessionTime() != null ? booking.getSessionTime().toString() : null)
                .people(booking.getPeople())
                .unitPriceMad(booking.getUnitPriceMad())
                .totalPriceMad(booking.getTotalPriceMad())
                .customerName(booking.getCustomerName() != null ? booking.getCustomerName() : user.getFullName())
                .customerEmail(user.getEmail())
                .message(booking.getMessage())
                .status(booking.getStatus().name())
                .paymentMethod(booking.getPaymentMethod() != null
                        ? booking.getPaymentMethod().name()
                        : PaymentMethod.CASH.name())
                .createdAt(booking.getCreatedAt())
                .build();
    }
}
