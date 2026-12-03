package com.ziggiz.backend.dto;

import com.ziggiz.backend.model.PaymentMethod;
import jakarta.validation.constraints.*;
import lombok.*;

import java.time.LocalDate;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BookingRequest {

    @NotBlank(message = "Service is required")
    @Size(max = 255)
    private String service;

    @NotBlank(message = "Option is required")
    @Size(max = 255)
    private String option;

    @NotNull(message = "Date is required")
    @FutureOrPresent(message = "Date cannot be in the past")
    private LocalDate date;

    @Size(max = 8, message = "Time must be HH:mm or HH:mm:ss")
    private String time;

    @NotNull(message = "Number of people is required")
    @Min(value = 1, message = "At least 1 person required")
    @Max(value = 10, message = "Maximum 10 people allowed")
    private Integer people;

    @NotBlank(message = "Name is required")
    @Size(min = 2, max = 255, message = "Name must be between 2 and 255 characters")
    private String name;

    @NotBlank(message = "Email is required")
    @Email(message = "Invalid email format")
    @Size(max = 255)
    private String email;

    @Size(max = 255)
    private String message;

    /**
     * Optional for backwards compatibility. Missing means CASH.
     */
    private PaymentMethod paymentMethod;
}
