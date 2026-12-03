package com.ziggiz.backend.service;

import com.ziggiz.backend.dto.ServiceOptionResponse;
import com.ziggiz.backend.dto.ServiceResponse;
import com.ziggiz.backend.model.SurfService;
import com.ziggiz.backend.model.ServiceOption;
import com.ziggiz.backend.repository.SurfServiceRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class SurfServiceService {

    private final SurfServiceRepository surfServiceRepository;

    @Transactional(readOnly = true)
    public List<ServiceResponse> getAllServices() {
        return surfServiceRepository.findAll().stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public ServiceResponse getServiceById(Long id) {
        SurfService surfService = surfServiceRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Service not found with id: " + id));
        return toResponse(surfService);
    }

    private ServiceResponse toResponse(SurfService surfService) {
        List<ServiceOptionResponse> options = surfService.getOptions().stream()
                .map(this::toOptionResponse)
                .collect(Collectors.toList());

        return ServiceResponse.builder()
                .id(surfService.getId())
                .name(surfService.getName())
                .description(surfService.getDescription())
                .image(surfService.getImage())
                .requiresTime(surfService.isRequiresTime())
                .options(options)
                .build();
    }

    private ServiceOptionResponse toOptionResponse(ServiceOption option) {
        List<String> times = option.getTimes();
        return ServiceOptionResponse.builder()
                .id(option.getId())
                .name(option.getName())
                .note(option.getNote())
                .priceMad(option.getPriceMad())
                .times(times.isEmpty() ? null : times)
                .build();
    }
}
