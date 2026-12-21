package com.carrental.car_rental_backend.tenant.service.impl;

import java.util.Objects;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.carrental.car_rental_backend.common.exception.AppException;
import com.carrental.car_rental_backend.common.exception.ErrorCode;
import com.carrental.car_rental_backend.security.context.TenantContext;
import com.carrental.car_rental_backend.tenant.dto.request.UpdateTenantConfigRequestDTO;
import com.carrental.car_rental_backend.tenant.dto.response.TenantConfigResponseDTO;
import com.carrental.car_rental_backend.tenant.entity.TenantConfig;
import com.carrental.car_rental_backend.tenant.repository.TenantConfigRepository;
import com.carrental.car_rental_backend.tenant.service.TenantConfigService;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class TenantConfigServiceImpl implements TenantConfigService {
  private final TenantConfigRepository tenantConfigRepository;

  @Override
  @Transactional(readOnly = true)
  public TenantConfigResponseDTO getTenantConfig() {
    return toResponse(findCurrentConfigOrThrow());
  }

  @Override
  @Transactional
  public TenantConfigResponseDTO updateTenantConfig(UpdateTenantConfigRequestDTO request) {
    TenantConfig config = findCurrentConfigOrThrow();
    if (!Objects.equals(config.getVersion(), request.getVersion())) {
      throw new AppException(ErrorCode.TENANT_CONFIG_STALE);
    }
    config.setHoldTimeoutMinutes(request.getHoldTimeoutMinutes());
    config.setLateHourlyPrice(request.getLateHourlyPrice());
    config.setDefaultCommissionRate(request.getDefaultCommissionRate());
    // Flush để @UpdateTimestamp gán giá trị mới trước khi dựng response.
    this.tenantConfigRepository.flush();
    return toResponse(config);
  }

  private TenantConfig findCurrentConfigOrThrow() {
    UUID tenantId = TenantContext.getTenantId();
    if (tenantId == null) {
      throw new AppException(ErrorCode.BAD_REQUEST);
    }
    return this.tenantConfigRepository.findById(tenantId)
        .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND));
  }

  private static TenantConfigResponseDTO toResponse(TenantConfig config) {
    return TenantConfigResponseDTO.builder()
        .holdTimeoutMinutes(config.getHoldTimeoutMinutes())
        .lateHourlyPrice(config.getLateHourlyPrice())
        .defaultCommissionRate(config.getDefaultCommissionRate())
        .updatedAt(config.getUpdatedAt())
        .version(config.getVersion())
        .build();
  }
}
