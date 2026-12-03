package com.ziggiz.backend.repository;

import com.ziggiz.backend.model.ServiceOption;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import java.util.Optional;

public interface ServiceOptionRepository extends JpaRepository<ServiceOption, Long> {

    Optional<ServiceOption> findByServiceIdAndName(Long serviceId, String name);

    /**
     * Locks by primary key on purpose. Locking the (service_id, name) query on
     * SQL Server can make the optimizer scan the clustered index, and with
     * UPDLOCK/HOLDLOCK that scan blocks unrelated option rows. A primary-key
     * lookup is always a unique seek, so only the requested option is locked.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<ServiceOption> findForUpdateById(Long id);
}
