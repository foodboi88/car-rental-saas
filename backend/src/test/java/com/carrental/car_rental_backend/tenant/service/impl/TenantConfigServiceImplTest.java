package com.carrental.car_rental_backend.tenant.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.carrental.car_rental_backend.common.exception.AppException;
import com.carrental.car_rental_backend.common.exception.ErrorCode;
import com.carrental.car_rental_backend.security.context.TenantContext;
import com.carrental.car_rental_backend.tenant.dto.request.UpdateTenantConfigRequestDTO;
import com.carrental.car_rental_backend.tenant.dto.response.TenantConfigResponseDTO;
import com.carrental.car_rental_backend.tenant.entity.TenantConfig;
import com.carrental.car_rental_backend.tenant.repository.TenantConfigRepository;

@ExtendWith(MockitoExtension.class)
class TenantConfigServiceImplTest {

  private final UUID tenantId = UUID.randomUUID();

  @Mock
  private TenantConfigRepository tenantConfigRepository;

  @InjectMocks
  private TenantConfigServiceImpl tenantConfigService;

  @AfterEach
  void clearContext() {
    TenantContext.clear();
  }

  private TenantConfig storedConfig() {
    return TenantConfig.builder()
        .tenantId(tenantId)
        .holdTimeoutMinutes(30)
        .lateHourlyPrice(new BigDecimal("100000"))
        .defaultCommissionRate(new BigDecimal("5"))
        .version(3L)
        .build();
  }

  private UpdateTenantConfigRequestDTO newValues() {
    return UpdateTenantConfigRequestDTO.builder()
        .holdTimeoutMinutes(45)
        .lateHourlyPrice(new BigDecimal("150000"))
        .defaultCommissionRate(new BigDecimal("7.5"))
        .version(3L)
        .build();
  }

  @Test
  void should_return_the_config_of_the_current_tenant() {
    TenantContext.setTenantId(tenantId);
    when(tenantConfigRepository.findById(tenantId)).thenReturn(Optional.of(storedConfig()));

    TenantConfigResponseDTO response = tenantConfigService.getTenantConfig();

    assertThat(response.getHoldTimeoutMinutes()).isEqualTo(30);
    assertThat(response.getLateHourlyPrice()).isEqualByComparingTo("100000");
    assertThat(response.getDefaultCommissionRate()).isEqualByComparingTo("5");
  }

  @Test
  void should_update_and_flush_the_config_of_the_current_tenant() {
    TenantConfig config = storedConfig();
    TenantContext.setTenantId(tenantId);
    when(tenantConfigRepository.findById(tenantId)).thenReturn(Optional.of(config));

    TenantConfigResponseDTO response = tenantConfigService.updateTenantConfig(newValues());

    assertThat(config.getHoldTimeoutMinutes()).isEqualTo(45);
    assertThat(config.getLateHourlyPrice()).isEqualByComparingTo("150000");
    assertThat(config.getDefaultCommissionRate()).isEqualByComparingTo("7.5");
    assertThat(response.getHoldTimeoutMinutes()).isEqualTo(45);
    verify(tenantConfigRepository).flush();
  }

  @Test
  void should_reject_an_update_made_from_an_older_version() {
    TenantConfig config = storedConfig();
    UpdateTenantConfigRequestDTO request = newValues();
    request.setVersion(2L);
    TenantContext.setTenantId(tenantId);
    when(tenantConfigRepository.findById(tenantId)).thenReturn(Optional.of(config));

    assertThatThrownBy(() -> tenantConfigService.updateTenantConfig(request))
        .isInstanceOfSatisfying(AppException.class,
            error -> assertThat(error.getErrorCode()).isEqualTo(ErrorCode.TENANT_CONFIG_STALE));
    assertThat(config.getHoldTimeoutMinutes()).isEqualTo(30);
  }

  @Test
  void should_return_not_found_when_the_tenant_has_no_config() {
    TenantContext.setTenantId(tenantId);
    when(tenantConfigRepository.findById(tenantId)).thenReturn(Optional.empty());

    assertThatThrownBy(() -> tenantConfigService.getTenantConfig())
        .isInstanceOfSatisfying(AppException.class,
            error -> assertThat(error.getErrorCode()).isEqualTo(ErrorCode.RESOURCE_NOT_FOUND));
  }

  @Test
  void should_reject_when_no_tenant_is_selected() {
    assertThatThrownBy(() -> tenantConfigService.updateTenantConfig(newValues()))
        .isInstanceOfSatisfying(AppException.class,
            error -> assertThat(error.getErrorCode()).isEqualTo(ErrorCode.BAD_REQUEST));
    verifyNoInteractions(tenantConfigRepository);
  }
}
