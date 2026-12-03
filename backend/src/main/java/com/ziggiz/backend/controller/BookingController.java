package com.ziggiz.backend.controller;

import com.ziggiz.backend.config.JwtUtil;
import com.ziggiz.backend.dto.BookingRequest;
import com.ziggiz.backend.dto.BookingResponse;
import com.ziggiz.backend.dto.ListWindow;
import com.ziggiz.backend.model.BookingStatus;
import com.ziggiz.backend.service.BookingService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/bookings")
@RequiredArgsConstructor
public class BookingController {

    private final BookingService bookingService;
    private final JwtUtil jwtUtil;

    @PostMapping
    public ResponseEntity<Map<String, Object>> createBooking(@Valid @RequestBody BookingRequest request) {
        BookingResponse booking = bookingService.createBooking(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(Map.of("ok", true, "booking", booking));
    }

    @GetMapping
    public ResponseEntity<?> getAllBookings(HttpServletRequest request, @Valid @ModelAttribute ListWindow window) {
        jwtUtil.requireAdmin(request.getHeader("Authorization"));
        return ResponseEntity.ok(bookingService.getAllBookings(window));
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getBookingById(@PathVariable Long id, HttpServletRequest request) {
        jwtUtil.requireAdmin(request.getHeader("Authorization"));
        return ResponseEntity.ok(bookingService.getBookingById(id));
    }

    @GetMapping("/status/{status}")
    public ResponseEntity<?> getBookingsByStatus(@PathVariable BookingStatus status, HttpServletRequest request, @Valid @ModelAttribute ListWindow window) {
        jwtUtil.requireAdmin(request.getHeader("Authorization"));
        return ResponseEntity.ok(bookingService.getBookingsByStatus(status, window));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<?> updateBookingStatus(
            @PathVariable Long id,
            @Valid @RequestBody StatusUpdate body,
            HttpServletRequest request) {
        jwtUtil.requireAdmin(request.getHeader("Authorization"));
        return ResponseEntity.ok(bookingService.updateBookingStatus(id, body.status()));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteBooking(@PathVariable Long id, HttpServletRequest request) {
        jwtUtil.requireAdmin(request.getHeader("Authorization"));
        bookingService.deleteBooking(id);
        return ResponseEntity.noContent().build();
    }

    public record StatusUpdate(@NotNull BookingStatus status) {}
}
