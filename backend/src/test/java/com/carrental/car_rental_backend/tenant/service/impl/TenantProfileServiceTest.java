package com.carrental.car_rental_backend.tenant.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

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
import com.carrental.car_rental_backend.tenant.dto.response.TenantResponseDTO;
import com.carrental.car_rental_backend.tenant.entity.Tenant;
import com.carrental.car_rental_backend.tenant.repository.TenantRepository;

@ExtendWith(MockitoExtension.class)
class TenantProfileServiceTest {

  private final UUID tenantId = UUID.randomUUID();

  @Mock
  private TenantRepository tenantRepository;

  @InjectMocks
  private TenantServiceImpl tenantService;

  @AfterEach
  void clearContext() {
    TenantContext.clear();
  }

  @Test
  void should_return_the_profile_of_the_current_tenant() {
    Tenant tenant = Tenant.builder().id(tenantId).name("Nhà xe A").domain("a.vn").build();
    TenantContext.setTenantId(tenantId);
    when(tenantRepository.findById(tenantId)).thenReturn(Optional.of(tenant));

    TenantResponseDTO response = tenantService.getTenantProfile();

    assertThat(response.getId()).isEqualTo(tenantId);
    assertThat(response.getName()).isEqualTo("Nhà xe A");
    assertThat(response.getDomain()).isEqualTo("a.vn");
  }

  @Test
  void should_reject_when_no_tenant_is_selected() {
    assertThatThrownBy(() -> tenantService.getTenantProfile())
        .isInstanceOf(AppException.class)
        .hasFieldOrPropertyWithValue("errorCode", ErrorCode.BAD_REQUEST);
    verifyNoInteractions(tenantRepository);
  }

  @Test
  void should_report_not_found_when_the_current_tenant_is_missing() {
    TenantContext.setTenantId(tenantId);
    when(tenantRepository.findById(tenantId)).thenReturn(Optional.empty());

    assertThatThrownBy(() -> tenantService.getTenantProfile())
        .isInstanceOf(AppException.class)
        .hasFieldOrPropertyWithValue("errorCode", ErrorCode.TENANT_NOT_FOUND);
  }
}
