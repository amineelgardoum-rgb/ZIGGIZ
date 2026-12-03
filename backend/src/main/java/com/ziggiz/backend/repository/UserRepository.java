package com.ziggiz.backend.repository;

import com.ziggiz.backend.model.User;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Locale;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmail(String email);

    default User findOrCreateGuest(String email, String name) {
        String normalizedEmail = email == null ? null : email.trim().toLowerCase(Locale.ROOT);
        return findByEmail(normalizedEmail).orElseGet(() -> {
            try {
                return save(User.builder()
                        .fullName(name)
                        .email(normalizedEmail)
                        .password("!")
                        .build());
            } catch (DataIntegrityViolationException ex) {
                if (ex.getCause() instanceof ConstraintViolationException violation
                        && violation.getKind() == ConstraintViolationException.ConstraintKind.UNIQUE) {
                    throw new DuplicateKeyException("A concurrent request created the guest", ex);
                }
                throw ex;
            }
        });
    }
}
