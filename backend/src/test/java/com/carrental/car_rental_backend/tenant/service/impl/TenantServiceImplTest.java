package com.carrental.car_rental_backend.tenant.service.impl;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Captor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import com.carrental.car_rental_backend.account.entity.Permission;
import com.carrental.car_rental_backend.account.entity.Role;
import com.carrental.car_rental_backend.account.entity.RolePermission;
import com.carrental.car_rental_backend.account.entity.User;
import com.carrental.car_rental_backend.account.entity.UserTenant;
import com.carrental.car_rental_backend.account.repository.PermissionRepository;
import com.carrental.car_rental_backend.account.repository.RolePermissionRepository;
import com.carrental.car_rental_backend.account.repository.RoleRepository;
import com.carrental.car_rental_backend.account.repository.UserRepository;
import com.carrental.car_rental_backend.account.repository.UserTenantRepository;
import com.carrental.car_rental_backend.common.constant.RoleConstant;
import com.carrental.car_rental_backend.common.enums.plan_tier.PlanTierTenant;
import com.carrental.car_rental_backend.common.exception.AppException;
import com.carrental.car_rental_backend.common.exception.ErrorCode;
import com.carrental.car_rental_backend.tenant.constant.DefaultRole;
import com.carrental.car_rental_backend.tenant.dto.request.CreateTenantRequestDTO;
import com.carrental.car_rental_backend.tenant.dto.request.UpdateTenantRequestDTO;
import com.carrental.car_rental_backend.tenant.dto.response.TenantResponseDTO;
import com.carrental.car_rental_backend.tenant.entity.Tenant;
import com.carrental.car_rental_backend.tenant.repository.TenantConfigRepository;
import com.carrental.car_rental_backend.tenant.repository.TenantRepository;

/**
 * Unit test cho logic createTenant. Repository là mock nên test này chứng minh
 * thứ tự kiểm tra và dữ liệu được dựng ra, KHÔNG chứng minh transaction,
 * rollback, FK hay UNIQUE của PostgreSQL (việc của integration test).
 */
@ExtendWith(MockitoExtension.class)
class TenantServiceImplTest {

  private static final String RAW_DOMAIN = "  RentCar.VN ";
  private static final String NORMALIZED_DOMAIN = "rentcar.vn";
  private static final UUID NEW_TENANT_ID = UUID.randomUUID();
  private static final UUID EXISTING_TENANT_ID = UUID.randomUUID();
  private static final int DEFAULT_ROLE_COUNT = DefaultRole.values().length;

  @Mock
  private TenantRepository tenantRepository;
  @Mock
  private UserRepository userRepository;
  @Mock
  private UserTenantRepository userTenantRepository;
  @Mock
  private PermissionRepository permissionRepository;
  @Mock
  private TenantConfigRepository tenantConfigRepository;
  @Mock
  private RoleRepository roleRepository;
  @Mock
  private RolePermissionRepository rolePermissionRepository;

  @InjectMocks
  private TenantServiceImpl tenantService;

  @Captor
  private ArgumentCaptor<Tenant> tenantCaptor;
  @Captor
  private ArgumentCaptor<List<RolePermission>> rolePermissionsCaptor;
  @Captor
  private ArgumentCaptor<List<UserTenant>> membershipsCaptor;

  // ---------------------------------------------------------------------------
  // Các ca bị từ chối: phải ném đúng mã lỗi và KHÔNG có lần ghi nào
  // ---------------------------------------------------------------------------

  @Test
  void should_reject_duplicated_admin_ids_before_querying_users() {
    UUID adminId = UUID.randomUUID();
    CreateTenantRequestDTO request = buildRequest(List.of(adminId, adminId));
    when(tenantRepository.existsByDomain(NORMALIZED_DOMAIN)).thenReturn(false);

    AppException exception = assertThrows(AppException.class, () -> tenantService.createTenant(request));

    assertEquals(ErrorCode.TENANT_ADMIN_IDS_DUPLICATED, exception.getErrorCode());
    verify(tenantRepository, never()).save(any());
    verifyNoInteractions(userRepository, permissionRepository, tenantConfigRepository,
        roleRepository, rolePermissionRepository, userTenantRepository);
  }

  @Test
  void should_reject_when_normalized_domain_already_exists() {
    CreateTenantRequestDTO request = buildRequest(List.of(UUID.randomUUID()));
    when(tenantRepository.existsByDomain(NORMALIZED_DOMAIN)).thenReturn(true);

    AppException exception = assertThrows(AppException.class, () -> tenantService.createTenant(request));

    assertEquals(ErrorCode.TENANT_DOMAIN_ALREADY_EXISTS, exception.getErrorCode());
    verify(tenantRepository, never()).save(any());
    verifyNoInteractions(userRepository, permissionRepository, tenantConfigRepository,
        roleRepository, rolePermissionRepository, userTenantRepository);
  }

  @Test
  void should_reject_when_an_admin_id_does_not_exist() {
    User existingAdmin = buildUser(true, false);
    CreateTenantRequestDTO request = buildRequest(List.of(existingAdmin.getId(), UUID.randomUUID()));
    when(tenantRepository.existsByDomain(NORMALIZED_DOMAIN)).thenReturn(false);
    when(userRepository.findAllById(request.getAdminUserIds())).thenReturn(List.of(existingAdmin));

    AppException exception = assertThrows(AppException.class, () -> tenantService.createTenant(request));

    assertEquals(ErrorCode.TENANT_ADMIN_NOT_FOUND, exception.getErrorCode());
    verify(tenantRepository, never()).save(any());
    verifyNoInteractions(permissionRepository, tenantConfigRepository, roleRepository,
        rolePermissionRepository, userTenantRepository);
  }

  @Test
  void should_reject_when_admin_account_is_locked() {
    User lockedAdmin = buildUser(false, false);
    CreateTenantRequestDTO request = buildRequest(List.of(lockedAdmin.getId()));
    when(tenantRepository.existsByDomain(NORMALIZED_DOMAIN)).thenReturn(false);
    when(userRepository.findAllById(request.getAdminUserIds())).thenReturn(List.of(lockedAdmin));

    AppException exception = assertThrows(AppException.class, () -> tenantService.createTenant(request));

    assertEquals(ErrorCode.TENANT_ADMIN_INACTIVE, exception.getErrorCode());
    verify(tenantRepository, never()).save(any());
  }

  @Test
  void should_treat_null_active_flag_as_locked_without_throwing_npe() {
    User adminWithUnknownStatus = buildUser(null, false);
    CreateTenantRequestDTO request = buildRequest(List.of(adminWithUnknownStatus.getId()));
    when(tenantRepository.existsByDomain(NORMALIZED_DOMAIN)).thenReturn(false);
    when(userRepository.findAllById(request.getAdminUserIds())).thenReturn(List.of(adminWithUnknownStatus));

    AppException exception = assertThrows(AppException.class, () -> tenantService.createTenant(request));

    assertEquals(ErrorCode.TENANT_ADMIN_INACTIVE, exception.getErrorCode());
    verify(tenantRepository, never()).save(any());
  }

  @Test
  void should_reject_whole_request_when_one_admin_is_super_admin() {
    User validAdmin = buildUser(true, false);
    User superAdmin = buildUser(true, true);
    CreateTenantRequestDTO request = buildRequest(List.of(validAdmin.getId(), superAdmin.getId()));
    when(tenantRepository.existsByDomain(NORMALIZED_DOMAIN)).thenReturn(false);
    when(userRepository.findAllById(request.getAdminUserIds())).thenReturn(List.of(validAdmin, superAdmin));

    AppException exception = assertThrows(AppException.class, () -> tenantService.createTenant(request));

    assertEquals(ErrorCode.TENANT_ADMIN_IS_SUPER_ADMIN, exception.getErrorCode());
    verify(tenantRepository, never()).save(any());
  }

  @Test
  void should_reject_when_a_default_permission_is_missing_in_database() {
    User admin = buildUser(true, false);
    CreateTenantRequestDTO request = buildRequest(List.of(admin.getId()));
    when(tenantRepository.existsByDomain(NORMALIZED_DOMAIN)).thenReturn(false);
    when(userRepository.findAllById(request.getAdminUserIds())).thenReturn(List.of(admin));
    List<Permission> allButOne = buildAllDefaultPermissions().subList(1, requiredPermissionCodes().size());
    when(permissionRepository.findAllByCodeIn(anyList())).thenReturn(allButOne);

    AppException exception = assertThrows(AppException.class, () -> tenantService.createTenant(request));

    assertEquals(ErrorCode.TENANT_DEFAULT_PERMISSION_MISSING, exception.getErrorCode());
    verify(tenantRepository, never()).save(any());
    verifyNoInteractions(tenantConfigRepository, roleRepository, rolePermissionRepository, userTenantRepository);
  }

  // ---------------------------------------------------------------------------
  // Ca thành công: kiểm tra dữ liệu được dựng ra cho từng bảng
  // ---------------------------------------------------------------------------

  @Test
  void should_save_tenant_with_normalized_domain_free_plan_and_active_status() {
    User admin = buildUser(true, false);
    CreateTenantRequestDTO request = buildRequest(List.of(admin.getId()));
    stubSuccessfulCreation(request, List.of(admin));

    TenantResponseDTO response = tenantService.createTenant(request);

    verify(tenantRepository).save(tenantCaptor.capture());
    Tenant savedTenant = tenantCaptor.getValue();
    assertEquals(NORMALIZED_DOMAIN, savedTenant.getDomain());
    assertEquals(PlanTierTenant.FREE, savedTenant.getPlanTier());
    assertTrue(savedTenant.isActive());
    assertEquals(NEW_TENANT_ID, response.getId());
    assertEquals(NORMALIZED_DOMAIN, response.getDomain());
    assertEquals(Boolean.TRUE, response.getIsActive());
  }

  @Test
  void should_trim_name_and_store_null_for_blank_optional_fields_when_creating() {
    User admin = buildUser(true, false);
    CreateTenantRequestDTO request = buildRequest(List.of(admin.getId()));
    request.setName("  RentCar Test  ");
    request.setLogoUrl("");
    request.setContactPhone("   ");
    request.setContactEmail(null);
    stubSuccessfulCreation(request, List.of(admin));

    tenantService.createTenant(request);

    verify(tenantRepository).save(tenantCaptor.capture());
    Tenant savedTenant = tenantCaptor.getValue();
    assertEquals("RentCar Test", savedTenant.getName());
    assertNull(savedTenant.getLogoUrl());
    assertNull(savedTenant.getContactEmail());
    assertNull(savedTenant.getContactPhone());
  }

  @Test
  void should_create_three_default_roles_with_all_their_permissions() {
    User admin = buildUser(true, false);
    CreateTenantRequestDTO request = buildRequest(List.of(admin.getId()));
    stubSuccessfulCreation(request, List.of(admin));

    tenantService.createTenant(request);

    verify(roleRepository, times(DEFAULT_ROLE_COUNT)).save(any(Role.class));
    verify(rolePermissionRepository).saveAll(rolePermissionsCaptor.capture());
    assertEquals(totalPermissionLinks(), rolePermissionsCaptor.getValue().size());
  }

  @Test
  void should_give_every_owner_a_tenant_admin_membership_in_the_new_tenant() {
    User firstOwner = buildUser(true, false);
    User secondOwner = buildUser(true, false);
    CreateTenantRequestDTO request = buildRequest(List.of(firstOwner.getId(), secondOwner.getId()));
    UUID tenantAdminRoleId = stubSuccessfulCreation(request, List.of(firstOwner, secondOwner));

    tenantService.createTenant(request);

    verify(userTenantRepository).saveAll(membershipsCaptor.capture());
    List<UserTenant> memberships = membershipsCaptor.getValue();
    assertEquals(2, memberships.size());
    assertEquals(Set.of(firstOwner.getId(), secondOwner.getId()),
        Set.copyOf(memberships.stream().map(UserTenant::getUserId).toList()));
    assertEquals(Set.of(NEW_TENANT_ID), Set.copyOf(memberships.stream().map(UserTenant::getTenantId).toList()));
    assertEquals(Set.of(tenantAdminRoleId), Set.copyOf(memberships.stream().map(UserTenant::getRoleId).toList()));
  }

  @Test
  void should_flush_so_constraint_errors_surface_inside_the_transaction() {
    User admin = buildUser(true, false);
    CreateTenantRequestDTO request = buildRequest(List.of(admin.getId()));
    stubSuccessfulCreation(request, List.of(admin));

    tenantService.createTenant(request);

    verify(tenantRepository).flush();
  }

  // ---------------------------------------------------------------------------
  // updateTenantStatus: khóa / mở nhà xe
  // ---------------------------------------------------------------------------

  @Test
  void should_lock_active_tenant_and_flush_before_mapping_response() {
    Tenant activeTenant = buildExistingTenant(true);
    when(tenantRepository.findById(EXISTING_TENANT_ID)).thenReturn(Optional.of(activeTenant));

    TenantResponseDTO response = tenantService.updateTenantStatus(EXISTING_TENANT_ID, false);

    assertFalse(activeTenant.isActive());
    assertEquals(Boolean.FALSE, response.getIsActive());
    verify(tenantRepository).flush();
  }

  @Test
  void should_unlock_locked_tenant() {
    Tenant lockedTenant = buildExistingTenant(false);
    when(tenantRepository.findById(EXISTING_TENANT_ID)).thenReturn(Optional.of(lockedTenant));

    TenantResponseDTO response = tenantService.updateTenantStatus(EXISTING_TENANT_ID, true);

    assertTrue(lockedTenant.isActive());
    assertEquals(Boolean.TRUE, response.getIsActive());
    verify(tenantRepository).flush();
  }

  @Test
  void should_return_current_status_without_flush_when_status_is_unchanged() {
    Tenant lockedTenant = buildExistingTenant(false);
    when(tenantRepository.findById(EXISTING_TENANT_ID)).thenReturn(Optional.of(lockedTenant));

    TenantResponseDTO response = tenantService.updateTenantStatus(EXISTING_TENANT_ID, false);

    assertEquals(Boolean.FALSE, response.getIsActive());
    verify(tenantRepository, never()).flush();
  }

  @Test
  void should_reject_status_change_when_tenant_does_not_exist() {
    when(tenantRepository.findById(EXISTING_TENANT_ID)).thenReturn(Optional.empty());

    AppException exception = assertThrows(AppException.class,
        () -> tenantService.updateTenantStatus(EXISTING_TENANT_ID, false));

    assertEquals(ErrorCode.TENANT_NOT_FOUND, exception.getErrorCode());
    verify(tenantRepository, never()).flush();
  }

  // ---------------------------------------------------------------------------
  // updateTenant: sửa hồ sơ nhà xe (PUT, thay toàn bộ 4 trường hồ sơ)
  // ---------------------------------------------------------------------------

  @Test
  void should_update_profile_with_trimmed_name_and_flush_before_mapping_response() {
    Tenant tenant = buildExistingTenant(true);
    when(tenantRepository.findById(EXISTING_TENANT_ID)).thenReturn(Optional.of(tenant));
    UpdateTenantRequestDTO request = buildUpdateRequest(
        "  RentCar Renamed  ", "https://cdn.test/logo.png", "lienhe@rentcar.vn", "0912345678");

    TenantResponseDTO response = tenantService.updateTenant(EXISTING_TENANT_ID, request);

    assertEquals("RentCar Renamed", tenant.getName());
    assertEquals("https://cdn.test/logo.png", tenant.getLogoUrl());
    assertEquals("lienhe@rentcar.vn", tenant.getContactEmail());
    assertEquals("0912345678", tenant.getContactPhone());
    assertEquals("RentCar Renamed", response.getName());
    verify(tenantRepository).flush();
  }

  @Test
  void should_store_null_when_optional_fields_are_empty_blank_or_missing() {
    Tenant tenant = buildExistingTenant(true);
    when(tenantRepository.findById(EXISTING_TENANT_ID)).thenReturn(Optional.of(tenant));
    UpdateTenantRequestDTO request = buildUpdateRequest("RentCar", "", null, "   ");

    tenantService.updateTenant(EXISTING_TENANT_ID, request);

    assertNull(tenant.getLogoUrl());
    assertNull(tenant.getContactEmail());
    assertNull(tenant.getContactPhone());
  }

  @Test
  void should_trim_optional_fields_that_have_content() {
    Tenant tenant = buildExistingTenant(true);
    when(tenantRepository.findById(EXISTING_TENANT_ID)).thenReturn(Optional.of(tenant));
    UpdateTenantRequestDTO request = buildUpdateRequest("RentCar", null, null, "  0912345678  ");

    tenantService.updateTenant(EXISTING_TENANT_ID, request);

    assertEquals("0912345678", tenant.getContactPhone());
  }

  @Test
  void should_allow_editing_locked_tenant_without_touching_domain_plan_or_status() {
    Tenant lockedTenant = buildExistingTenant(false);
    when(tenantRepository.findById(EXISTING_TENANT_ID)).thenReturn(Optional.of(lockedTenant));
    UpdateTenantRequestDTO request = buildUpdateRequest("RentCar Locked", null, null, null);

    TenantResponseDTO response = tenantService.updateTenant(EXISTING_TENANT_ID, request);

    assertEquals("RentCar Locked", response.getName());
    assertEquals(NORMALIZED_DOMAIN, lockedTenant.getDomain());
    assertEquals(PlanTierTenant.FREE, lockedTenant.getPlanTier());
    assertFalse(lockedTenant.isActive());
  }

  @Test
  void should_reject_profile_update_when_tenant_does_not_exist() {
    when(tenantRepository.findById(EXISTING_TENANT_ID)).thenReturn(Optional.empty());
    UpdateTenantRequestDTO request = buildUpdateRequest("RentCar", null, null, null);

    AppException exception = assertThrows(AppException.class,
        () -> tenantService.updateTenant(EXISTING_TENANT_ID, request));

    assertEquals(ErrorCode.TENANT_NOT_FOUND, exception.getErrorCode());
    verify(tenantRepository, never()).flush();
  }

  // ---------------------------------------------------------------------------
  // Helper dựng dữ liệu
  // ---------------------------------------------------------------------------

  private Tenant buildExistingTenant(boolean isActive) {
    return Tenant.builder()
        .id(EXISTING_TENANT_ID)
        .name("RentCar Existing")
        .domain(NORMALIZED_DOMAIN)
        .planTier(PlanTierTenant.FREE)
        .isActive(isActive)
        .build();
  }

  private CreateTenantRequestDTO buildRequest(List<UUID> adminUserIds) {
    return CreateTenantRequestDTO.builder()
        .name("RentCar Test")
        .domain(RAW_DOMAIN)
        .adminUserIds(adminUserIds)
        .build();
  }

  private UpdateTenantRequestDTO buildUpdateRequest(
      String name, String logoUrl, String contactEmail, String contactPhone) {
    return UpdateTenantRequestDTO.builder()
        .name(name)
        .logoUrl(logoUrl)
        .contactEmail(contactEmail)
        .contactPhone(contactPhone)
        .build();
  }

  private User buildUser(Boolean isActive, Boolean isSuperAdmin) {
    return User.builder()
        .id(UUID.randomUUID())
        .email("owner-" + UUID.randomUUID() + "@test.local")
        .fullname("Owner Test")
        .isActive(isActive)
        .isSuperAdmin(isSuperAdmin)
        .build();
  }

  private static Set<String> requiredPermissionCodes() {
    Set<String> codes = new HashSet<>();
    for (DefaultRole defaultRole : DefaultRole.values()) {
      codes.addAll(defaultRole.getPermissionCodes());
    }
    return codes;
  }

  private static int totalPermissionLinks() {
    int total = 0;
    for (DefaultRole defaultRole : DefaultRole.values()) {
      total += defaultRole.getPermissionCodes().size();
    }
    return total;
  }

  private static List<Permission> buildAllDefaultPermissions() {
    return requiredPermissionCodes().stream()
        .map(code -> Permission.builder().id(UUID.randomUUID()).code(code).build())
        .toList();
  }

  /**
   * Dựng các stub cho luồng tạo thành công. Tenant và Role được "gán ID" như
   * khi Hibernate lưu thật. Trả về ID của role TENANT_ADMIN để kiểm tra membership.
   */
  private UUID stubSuccessfulCreation(CreateTenantRequestDTO request, List<User> admins) {
    UUID tenantAdminRoleId = UUID.randomUUID();
    when(tenantRepository.existsByDomain(NORMALIZED_DOMAIN)).thenReturn(false);
    when(userRepository.findAllById(request.getAdminUserIds())).thenReturn(admins);
    when(permissionRepository.findAllByCodeIn(anyList())).thenReturn(buildAllDefaultPermissions());
    when(tenantRepository.save(any(Tenant.class))).thenAnswer(invocation -> {
      Tenant tenant = invocation.getArgument(0);
      ReflectionTestUtils.setField(tenant, "id", NEW_TENANT_ID);
      return tenant;
    });
    when(roleRepository.save(any(Role.class))).thenAnswer(invocation -> {
      Role role = invocation.getArgument(0);
      boolean isTenantAdminRole = RoleConstant.TENANT_ADMIN.equals(role.getCode());
      role.setId(isTenantAdminRole ? tenantAdminRoleId : UUID.randomUUID());
      return role;
    });
    return tenantAdminRoleId;
  }
}
