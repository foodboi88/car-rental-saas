package com.carrental.car_rental_backend.account.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.carrental.car_rental_backend.account.dto.RoleSummaryDTO;
import com.carrental.car_rental_backend.account.entity.Role;
import com.carrental.car_rental_backend.account.repository.RoleRepository;
import com.carrental.car_rental_backend.common.constant.RoleConstant;
import com.carrental.car_rental_backend.common.exception.AppException;
import com.carrental.car_rental_backend.common.exception.ErrorCode;
import com.carrental.car_rental_backend.security.context.TenantContext;

@ExtendWith(MockitoExtension.class)
class UserServiceImplAssignableRolesTest {

  @Mock
  private RoleRepository roleRepository;

  @InjectMocks
  private UserServiceImpl userService;

  @AfterEach
  void clearContext() {
    TenantContext.clear();
  }

  @Test
  void should_return_roles_of_the_current_tenant_without_tenant_admin() {
    UUID tenantId = UUID.randomUUID();
    Role staff = Role.builder().id(UUID.randomUUID()).tenantId(tenantId).code("STAFF").name("Nhân viên").build();
    TenantContext.setTenantId(tenantId);
    when(roleRepository.findByTenantIdAndCodeNot(tenantId, RoleConstant.TENANT_ADMIN)).thenReturn(List.of(staff));

    List<RoleSummaryDTO> roles = userService.getAssignableRoles();

    assertThat(roles)
        .extracting(RoleSummaryDTO::getId, RoleSummaryDTO::getCode, RoleSummaryDTO::getName)
        .containsExactly(org.assertj.core.groups.Tuple.tuple(staff.getId(), "STAFF", "Nhân viên"));
  }

  @Test
  void should_reject_when_no_tenant_is_selected() {
    assertThatThrownBy(() -> userService.getAssignableRoles())
        .isInstanceOfSatisfying(AppException.class,
            error -> assertThat(error.getErrorCode()).isEqualTo(ErrorCode.BAD_REQUEST));
    verifyNoInteractions(roleRepository);
  }
}
