package com.ziggiz.backend.repository;

import com.ziggiz.backend.model.SurfService;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SurfServiceRepository extends JpaRepository<SurfService, Long> {

    /**
     * Service responses contain their options. Fetch both in one query
     * instead of one additional query per service (N+1).
     */
    @Override
    @EntityGraph(attributePaths = "options")
    List<SurfService> findAll();

    @Override
    @EntityGraph(attributePaths = "options")
    Optional<SurfService> findById(Long id);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select s from SurfService s where s.name = :name")
    Optional<SurfService> findForBookingByName(@org.springframework.data.repository.query.Param("name") String name);

    Optional<SurfService> findByName(String name);
}
