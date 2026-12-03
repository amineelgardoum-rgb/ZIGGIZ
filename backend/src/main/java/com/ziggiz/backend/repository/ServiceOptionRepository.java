package com.ziggiz.backend.repository;

import com.ziggiz.backend.model.ServiceOption;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import java.util.Optional;

public interface ServiceOptionRepository extends JpaRepository<ServiceOption, Long> {

    Optional<ServiceOption> findByServiceIdAndName(Long serviceId, String name);

    /**
     * Locks by primary key on purpose. A primary-key lookup is always a unique
     * seek, so only the requested option row is locked.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<ServiceOption> findForUpdateById(Long id);
}
