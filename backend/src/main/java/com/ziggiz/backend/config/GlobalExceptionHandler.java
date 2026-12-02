package com.ziggiz.backend.config;

import com.ziggiz.backend.payment.PaymentException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.util.Map;
import java.util.stream.Collectors;

@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(PaymentException.class)
    public ResponseEntity<Map<String, Object>> handlePaymentException(PaymentException ex) {
        return ResponseEntity.status(ex.getStatus())
                .body(Map.of("ok", false, "error", ex.getMessage()));
    }

    @ExceptionHandler(RuntimeException.class)
    public ResponseEntity<Map<String, Object>> handleRuntimeException(RuntimeException ex) {
        String message = ex.getMessage();
        if ("Unauthorized".equals(message)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("ok", false, "error", "Unauthorized"));
        }
        if ("Admin access required".equals(message)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("ok", false, "error", "Admin access required"));
        }
        if (ex instanceof IllegalArgumentException || ex instanceof java.time.format.DateTimeParseException) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "error", "Invalid request".equals(message) || message == null ? "Invalid request" : message));
        }
        return ResponseEntity.internalServerError().body(Map.of("ok", false, "error", "Unable to complete the request"));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidation(MethodArgumentNotValidException ex) {
        String message = ex.getBindingResult().getFieldErrors().stream()
                .map(FieldError::getDefaultMessage)
                .collect(Collectors.joining(", "));
        return ResponseEntity.badRequest()
                .body(Map.of("ok", false, "error", message));
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Map<String, Object>> handleDataIntegrity(DataIntegrityViolationException ex) {
        String message = "A constraint was violated. Please check your input.";
        if (ex.getMessage() != null && ex.getMessage().contains("UK_")) {
            message = "An account with this email already exists.";
        }
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(Map.of("ok", false, "error", message));
    }
}
