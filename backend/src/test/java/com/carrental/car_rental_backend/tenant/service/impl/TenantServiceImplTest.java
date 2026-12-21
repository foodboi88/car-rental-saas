package com.carrental.car_rental_backend.tenant.service.impl;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Captor;
import org.mockito.InOrder;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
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
import com.carrental.car_rental_backend.tenant.dto.request.AddTenantAdminRequestDTO;
import com.carrental.car_rental_backend.tenant.dto.request.CreateTenantRequestDTO;
import com.carrental.car_rental_backend.tenant.dto.request.UpdateTenantRequestDTO;
import com.carrental.car_rental_backend.tenant.dto.response.TenantAdminSummaryDTO;
import com.carrental.car_rental_backend.tenant.dto.response.TenantDetailResponseDTO;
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
  /** Phải khớp MAX_PAGE_SIZE trong TenantServiceImpl (giới hạn size của GET danh sách). */
  private static final int MAX_PAGE_SIZE = 100;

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
  @Captor
  private ArgumentCaptor<Pageable> pageableCaptor;
  @Captor
  private ArgumentCaptor<UserTenant> userTenantCaptor;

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
  // listTenants: phân trang, tìm kiếm, lọc
  // ---------------------------------------------------------------------------

  @Test
  void should_reject_negative_page_without_querying_database() {
    AppException exception = assertThrows(AppException.class,
        () -> tenantService.listTenants(-1, 10, null, null));

    assertEquals(ErrorCode.BAD_REQUEST, exception.getErrorCode());
    verifyNoInteractions(tenantRepository);
  }

  @Test
  void should_reject_page_size_zero() {
    AppException exception = assertThrows(AppException.class,
        () -> tenantService.listTenants(0, 0, null, null));

    assertEquals(ErrorCode.BAD_REQUEST, exception.getErrorCode());
    verifyNoInteractions(tenantRepository);
  }

  @Test
  void should_reject_page_size_above_maximum() {
    AppException exception = assertThrows(AppException.class,
        () -> tenantService.listTenants(0, MAX_PAGE_SIZE + 1, null, null));

    assertEquals(ErrorCode.BAD_REQUEST, exception.getErrorCode());
    verifyNoInteractions(tenantRepository);
  }

  @Test
  void should_accept_page_size_equal_to_maximum() {
    stubEmptySearch();

    tenantService.listTenants(0, MAX_PAGE_SIZE, null, null);

    verify(tenantRepository).searchTenants(isNull(), isNull(), pageableCaptor.capture());
    assertEquals(MAX_PAGE_SIZE, pageableCaptor.getValue().getPageSize());
  }

  @Test
  void should_request_page_newest_first_with_id_as_tie_breaker() {
    stubEmptySearch();

    tenantService.listTenants(2, 20, null, null);

    verify(tenantRepository).searchTenants(isNull(), isNull(), pageableCaptor.capture());
    Pageable pageable = pageableCaptor.getValue();
    assertEquals(2, pageable.getPageNumber());
    assertEquals(20, pageable.getPageSize());
    assertEquals(Sort.by(Sort.Direction.DESC, "createdAt", "id"), pageable.getSort());
  }

  @Test
  void should_search_with_trimmed_lowercase_contains_pattern() {
    stubEmptySearch();

    tenantService.listTenants(0, 10, "  RentCar HN ", null);

    verify(tenantRepository).searchTenants(eq("%rentcar hn%"), isNull(), any(Pageable.class));
  }

  @Test
  void should_not_filter_by_keyword_when_keyword_is_blank() {
    stubEmptySearch();

    tenantService.listTenants(0, 10, "   ", null);

    verify(tenantRepository).searchTenants(isNull(), isNull(), any(Pageable.class));
  }

  @Test
  void should_pass_active_filter_to_repository() {
    stubEmptySearch();

    tenantService.listTenants(0, 10, null, false);

    verify(tenantRepository).searchTenants(isNull(), eq(false), any(Pageable.class));
  }

  @Test
  void should_map_found_tenants_to_response_and_keep_paging_totals() {
    Tenant tenant = buildExistingTenant(true);
    Pageable requested = PageRequest.of(0, 1);
    when(tenantRepository.searchTenants(any(), any(), any(Pageable.class)))
        .thenReturn(new PageImpl<>(List.of(tenant), requested, 3));

    Page<TenantResponseDTO> result = tenantService.listTenants(0, 1, null, null);

    assertEquals(1, result.getContent().size());
    assertEquals(EXISTING_TENANT_ID, result.getContent().get(0).getId());
    assertEquals("RentCar Existing", result.getContent().get(0).getName());
    assertEquals(3, result.getTotalElements());
    assertEquals(3, result.getTotalPages());
  }

  // ---------------------------------------------------------------------------
  // getTenantDetail: hồ sơ kèm danh sách chủ
  // ---------------------------------------------------------------------------

  @Test
  void should_return_tenant_detail_with_its_tenant_admins() {
    Tenant tenant = buildExistingTenant(true);
    Role adminRole = Role.builder().id(UUID.randomUUID()).tenantId(EXISTING_TENANT_ID)
        .code(RoleConstant.TENANT_ADMIN).build();
    User activeOwner = buildUser(true, false);
    User lockedOwner = buildUser(false, false);
    List<UUID> ownerIds = List.of(activeOwner.getId(), lockedOwner.getId());
    when(tenantRepository.findById(EXISTING_TENANT_ID)).thenReturn(Optional.of(tenant));
    when(roleRepository.findByTenantIdAndCode(EXISTING_TENANT_ID, RoleConstant.TENANT_ADMIN))
        .thenReturn(Optional.of(adminRole));
    when(userTenantRepository.findAllByTenantIdAndRoleId(EXISTING_TENANT_ID, adminRole.getId()))
        .thenReturn(List.of(buildMembership(activeOwner, adminRole), buildMembership(lockedOwner, adminRole)));
    when(userRepository.findAllById(ownerIds)).thenReturn(List.of(activeOwner, lockedOwner));

    TenantDetailResponseDTO detail = tenantService.getTenantDetail(EXISTING_TENANT_ID);

    assertEquals(EXISTING_TENANT_ID, detail.getTenant().getId());
    assertEquals(2, detail.getTenantAdmins().size());
    TenantAdminSummaryDTO firstAdmin = detail.getTenantAdmins().get(0);
    assertEquals(activeOwner.getId(), firstAdmin.getUserId());
    assertEquals(activeOwner.getEmail(), firstAdmin.getEmail());
    assertEquals(activeOwner.getFullname(), firstAdmin.getFullName());
    assertEquals(Boolean.TRUE, firstAdmin.getIsActive());
    assertEquals(Boolean.FALSE, detail.getTenantAdmins().get(1).getIsActive());
  }

  @Test
  void should_return_empty_admin_list_when_tenant_has_no_admin_role() {
    when(tenantRepository.findById(EXISTING_TENANT_ID)).thenReturn(Optional.of(buildExistingTenant(true)));
    when(roleRepository.findByTenantIdAndCode(EXISTING_TENANT_ID, RoleConstant.TENANT_ADMIN))
        .thenReturn(Optional.empty());

    TenantDetailResponseDTO detail = tenantService.getTenantDetail(EXISTING_TENANT_ID);

    assertTrue(detail.getTenantAdmins().isEmpty());
    verifyNoInteractions(userTenantRepository, userRepository);
  }

  @Test
  void should_reject_detail_when_tenant_does_not_exist() {
    when(tenantRepository.findById(EXISTING_TENANT_ID)).thenReturn(Optional.empty());

    AppException exception = assertThrows(AppException.class,
        () -> tenantService.getTenantDetail(EXISTING_TENANT_ID));

    assertEquals(ErrorCode.TENANT_NOT_FOUND, exception.getErrorCode());
    verifyNoInteractions(roleRepository, userTenantRepository, userRepository);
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
  // addTenantAdmin: Super Admin thêm chủ cho nhà xe đã có
  // ---------------------------------------------------------------------------

  @Test
  void should_create_tenant_admin_membership_when_user_is_not_in_tenant() {
    User newAdmin = buildUser(true, false);
    Role adminRole = buildAdminRole();
    stubAddAdminLookups(buildExistingTenant(true), newAdmin, adminRole);
    when(userTenantRepository.findByUserIdAndTenantId(newAdmin.getId(), EXISTING_TENANT_ID))
        .thenReturn(Optional.empty());
    when(userTenantRepository.findAllByTenantIdAndRoleId(EXISTING_TENANT_ID, adminRole.getId()))
        .thenReturn(List.of(buildMembership(newAdmin, adminRole)));

    tenantService.addTenantAdmin(EXISTING_TENANT_ID, buildAddAdminRequest(newAdmin.getId()));

    verify(userTenantRepository).save(userTenantCaptor.capture());
    UserTenant savedMembership = userTenantCaptor.getValue();
    assertEquals(EXISTING_TENANT_ID, savedMembership.getTenantId());
    assertEquals(newAdmin.getId(), savedMembership.getUserId());
    assertEquals(adminRole.getId(), savedMembership.getRoleId());
    assertNotNull(savedMembership.getJoinedAt());
  }

  @Test
  void should_return_tenant_detail_that_lists_the_new_admin() {
    User newAdmin = buildUser(true, false);
    Role adminRole = buildAdminRole();
    stubAddAdminLookups(buildExistingTenant(true), newAdmin, adminRole);
    when(userTenantRepository.findByUserIdAndTenantId(newAdmin.getId(), EXISTING_TENANT_ID))
        .thenReturn(Optional.empty());
    when(userTenantRepository.findAllByTenantIdAndRoleId(EXISTING_TENANT_ID, adminRole.getId()))
        .thenReturn(List.of(buildMembership(newAdmin, adminRole)));

    TenantDetailResponseDTO detail = tenantService.addTenantAdmin(
        EXISTING_TENANT_ID, buildAddAdminRequest(newAdmin.getId()));

    assertEquals(EXISTING_TENANT_ID, detail.getTenant().getId());
    assertEquals(1, detail.getTenantAdmins().size());
    assertEquals(newAdmin.getId(), detail.getTenantAdmins().get(0).getUserId());
  }

  @Test
  void should_flush_new_membership_before_reading_admin_list_for_response() {
    User newAdmin = buildUser(true, false);
    Role adminRole = buildAdminRole();
    stubAddAdminLookups(buildExistingTenant(true), newAdmin, adminRole);
    when(userTenantRepository.findByUserIdAndTenantId(newAdmin.getId(), EXISTING_TENANT_ID))
        .thenReturn(Optional.empty());
    when(userTenantRepository.findAllByTenantIdAndRoleId(EXISTING_TENANT_ID, adminRole.getId()))
        .thenReturn(List.of(buildMembership(newAdmin, adminRole)));

    tenantService.addTenantAdmin(EXISTING_TENANT_ID, buildAddAdminRequest(newAdmin.getId()));

    InOrder writeThenRead = inOrder(userTenantRepository, tenantRepository);
    writeThenRead.verify(userTenantRepository).save(any(UserTenant.class));
    writeThenRead.verify(tenantRepository).flush();
    writeThenRead.verify(userTenantRepository).findAllByTenantIdAndRoleId(EXISTING_TENANT_ID, adminRole.getId());
  }

  @Test
  void should_promote_existing_staff_to_tenant_admin_without_new_row_and_keep_joined_at() {
    User staff = buildUser(true, false);
    Role adminRole = buildAdminRole();
    UUID staffRoleId = UUID.randomUUID();
    Instant originalJoinedAt = Instant.parse("2026-01-15T08:00:00Z");
    UserTenant staffMembership = UserTenant.builder()
        .tenantId(EXISTING_TENANT_ID)
        .userId(staff.getId())
        .roleId(staffRoleId)
        .joinedAt(originalJoinedAt)
        .build();
    stubAddAdminLookups(buildExistingTenant(true), staff, adminRole);
    when(userTenantRepository.findByUserIdAndTenantId(staff.getId(), EXISTING_TENANT_ID))
        .thenReturn(Optional.of(staffMembership));
    when(userTenantRepository.findAllByTenantIdAndRoleId(EXISTING_TENANT_ID, adminRole.getId()))
        .thenReturn(List.of(staffMembership));

    tenantService.addTenantAdmin(EXISTING_TENANT_ID, buildAddAdminRequest(staff.getId()));

    assertEquals(adminRole.getId(), staffMembership.getRoleId());
    assertEquals(originalJoinedAt, staffMembership.getJoinedAt());
    verify(userTenantRepository, never()).save(any(UserTenant.class));
    verify(tenantRepository).flush();
  }

  @Test
  void should_allow_adding_admin_to_locked_tenant() {
    User newAdmin = buildUser(true, false);
    Role adminRole = buildAdminRole();
    stubAddAdminLookups(buildExistingTenant(false), newAdmin, adminRole);
    when(userTenantRepository.findByUserIdAndTenantId(newAdmin.getId(), EXISTING_TENANT_ID))
        .thenReturn(Optional.empty());
    when(userTenantRepository.findAllByTenantIdAndRoleId(EXISTING_TENANT_ID, adminRole.getId()))
        .thenReturn(List.of(buildMembership(newAdmin, adminRole)));

    TenantDetailResponseDTO detail = tenantService.addTenantAdmin(
        EXISTING_TENANT_ID, buildAddAdminRequest(newAdmin.getId()));

    assertFalse(detail.getTenant().getIsActive());
    verify(userTenantRepository).save(any(UserTenant.class));
  }

  @Test
  void should_reject_when_user_is_already_tenant_admin_of_this_tenant() {
    User existingAdmin = buildUser(true, false);
    Role adminRole = buildAdminRole();
    stubAddAdminLookups(buildExistingTenant(true), existingAdmin, adminRole);
    when(userTenantRepository.findByUserIdAndTenantId(existingAdmin.getId(), EXISTING_TENANT_ID))
        .thenReturn(Optional.of(buildMembership(existingAdmin, adminRole)));
    AddTenantAdminRequestDTO request = buildAddAdminRequest(existingAdmin.getId());

    AppException exception = assertThrows(AppException.class,
        () -> tenantService.addTenantAdmin(EXISTING_TENANT_ID, request));

    assertEquals(ErrorCode.TENANT_ADMIN_ALREADY_ASSIGNED, exception.getErrorCode());
    verify(userTenantRepository, never()).save(any(UserTenant.class));
    verify(tenantRepository, never()).flush();
  }

  @Test
  void should_reject_adding_admin_when_tenant_does_not_exist() {
    when(tenantRepository.findById(EXISTING_TENANT_ID)).thenReturn(Optional.empty());
    AddTenantAdminRequestDTO request = buildAddAdminRequest(UUID.randomUUID());

    AppException exception = assertThrows(AppException.class,
        () -> tenantService.addTenantAdmin(EXISTING_TENANT_ID, request));

    assertEquals(ErrorCode.TENANT_NOT_FOUND, exception.getErrorCode());
    verifyNoInteractions(userRepository, roleRepository, userTenantRepository);
  }

  @Test
  void should_reject_adding_admin_when_user_does_not_exist() {
    UUID missingUserId = UUID.randomUUID();
    when(tenantRepository.findById(EXISTING_TENANT_ID)).thenReturn(Optional.of(buildExistingTenant(true)));
    when(userRepository.findAllById(List.of(missingUserId))).thenReturn(List.of());
    AddTenantAdminRequestDTO request = buildAddAdminRequest(missingUserId);

    AppException exception = assertThrows(AppException.class,
        () -> tenantService.addTenantAdmin(EXISTING_TENANT_ID, request));

    assertEquals(ErrorCode.TENANT_ADMIN_NOT_FOUND, exception.getErrorCode());
    verifyNoInteractions(userTenantRepository);
  }

  @Test
  void should_reject_adding_locked_account_as_admin() {
    User lockedUser = buildUser(false, false);
    when(tenantRepository.findById(EXISTING_TENANT_ID)).thenReturn(Optional.of(buildExistingTenant(true)));
    when(userRepository.findAllById(List.of(lockedUser.getId()))).thenReturn(List.of(lockedUser));
    AddTenantAdminRequestDTO request = buildAddAdminRequest(lockedUser.getId());

    AppException exception = assertThrows(AppException.class,
        () -> tenantService.addTenantAdmin(EXISTING_TENANT_ID, request));

    assertEquals(ErrorCode.TENANT_ADMIN_INACTIVE, exception.getErrorCode());
    verifyNoInteractions(userTenantRepository);
  }

  @Test
  void should_reject_adding_super_admin_account_as_admin() {
    User superAdmin = buildUser(true, true);
    when(tenantRepository.findById(EXISTING_TENANT_ID)).thenReturn(Optional.of(buildExistingTenant(true)));
    when(userRepository.findAllById(List.of(superAdmin.getId()))).thenReturn(List.of(superAdmin));
    AddTenantAdminRequestDTO request = buildAddAdminRequest(superAdmin.getId());

    AppException exception = assertThrows(AppException.class,
        () -> tenantService.addTenantAdmin(EXISTING_TENANT_ID, request));

    assertEquals(ErrorCode.TENANT_ADMIN_IS_SUPER_ADMIN, exception.getErrorCode());
    verifyNoInteractions(userTenantRepository);
  }

  @Test
  void should_fail_with_server_error_when_tenant_has_no_admin_role() {
    User newAdmin = buildUser(true, false);
    when(tenantRepository.findById(EXISTING_TENANT_ID)).thenReturn(Optional.of(buildExistingTenant(true)));
    when(userRepository.findAllById(List.of(newAdmin.getId()))).thenReturn(List.of(newAdmin));
    when(roleRepository.findByTenantIdAndCode(EXISTING_TENANT_ID, RoleConstant.TENANT_ADMIN))
        .thenReturn(Optional.empty());
    AddTenantAdminRequestDTO request = buildAddAdminRequest(newAdmin.getId());

    AppException exception = assertThrows(AppException.class,
        () -> tenantService.addTenantAdmin(EXISTING_TENANT_ID, request));

    assertEquals(ErrorCode.TENANT_ADMIN_ROLE_MISSING, exception.getErrorCode());
    verifyNoInteractions(userTenantRepository);
  }

  // ---------------------------------------------------------------------------
  // removeTenantAdmin: Super Admin gỡ chủ khỏi nhà xe
  // ---------------------------------------------------------------------------

  @Test
  void should_delete_admin_membership_when_tenant_has_another_admin() {
    Role adminRole = buildAdminRole();
    UserTenant leavingAdmin = buildMembership(buildUser(true, false), adminRole);
    UserTenant remainingAdmin = buildMembership(buildUser(true, false), adminRole);
    stubRemoveAdminLookups(buildExistingTenant(true), adminRole,
        List.of(leavingAdmin, remainingAdmin), List.of(remainingAdmin));

    tenantService.removeTenantAdmin(EXISTING_TENANT_ID, leavingAdmin.getUserId());

    verify(userTenantRepository).delete(leavingAdmin);
    verify(userTenantRepository, never()).delete(remainingAdmin);
  }

  @Test
  void should_return_tenant_detail_without_the_removed_admin() {
    Role adminRole = buildAdminRole();
    User remainingUser = buildUser(true, false);
    UserTenant leavingAdmin = buildMembership(buildUser(true, false), adminRole);
    UserTenant remainingAdmin = buildMembership(remainingUser, adminRole);
    stubRemoveAdminLookups(buildExistingTenant(true), adminRole,
        List.of(leavingAdmin, remainingAdmin), List.of(remainingAdmin));
    when(userRepository.findAllById(List.of(remainingUser.getId()))).thenReturn(List.of(remainingUser));

    TenantDetailResponseDTO detail = tenantService.removeTenantAdmin(
        EXISTING_TENANT_ID, leavingAdmin.getUserId());

    assertEquals(1, detail.getTenantAdmins().size());
    assertEquals(remainingUser.getId(), detail.getTenantAdmins().get(0).getUserId());
  }

  @Test
  void should_flush_deletion_before_reading_admin_list_for_response() {
    Role adminRole = buildAdminRole();
    UserTenant leavingAdmin = buildMembership(buildUser(true, false), adminRole);
    UserTenant remainingAdmin = buildMembership(buildUser(true, false), adminRole);
    stubRemoveAdminLookups(buildExistingTenant(true), adminRole,
        List.of(leavingAdmin, remainingAdmin), List.of(remainingAdmin));

    tenantService.removeTenantAdmin(EXISTING_TENANT_ID, leavingAdmin.getUserId());

    InOrder deleteThenRead = inOrder(userTenantRepository, tenantRepository);
    deleteThenRead.verify(userTenantRepository).delete(leavingAdmin);
    deleteThenRead.verify(tenantRepository).flush();
    deleteThenRead.verify(userTenantRepository).findAllByTenantIdAndRoleId(EXISTING_TENANT_ID, adminRole.getId());
  }

  @Test
  void should_allow_removing_admin_from_locked_tenant() {
    Role adminRole = buildAdminRole();
    UserTenant leavingAdmin = buildMembership(buildUser(true, false), adminRole);
    UserTenant remainingAdmin = buildMembership(buildUser(true, false), adminRole);
    stubRemoveAdminLookups(buildExistingTenant(false), adminRole,
        List.of(leavingAdmin, remainingAdmin), List.of(remainingAdmin));

    TenantDetailResponseDTO detail = tenantService.removeTenantAdmin(
        EXISTING_TENANT_ID, leavingAdmin.getUserId());

    assertFalse(detail.getTenant().getIsActive());
    verify(userTenantRepository).delete(leavingAdmin);
  }

  @Test
  void should_reject_removing_the_last_admin_of_tenant() {
    Role adminRole = buildAdminRole();
    UserTenant onlyAdmin = buildMembership(buildUser(true, false), adminRole);
    when(tenantRepository.findById(EXISTING_TENANT_ID)).thenReturn(Optional.of(buildExistingTenant(true)));
    when(roleRepository.findByTenantIdAndCode(EXISTING_TENANT_ID, RoleConstant.TENANT_ADMIN))
        .thenReturn(Optional.of(adminRole));
    when(userTenantRepository.findAllByTenantIdAndRoleId(EXISTING_TENANT_ID, adminRole.getId()))
        .thenReturn(List.of(onlyAdmin));

    AppException exception = assertThrows(AppException.class,
        () -> tenantService.removeTenantAdmin(EXISTING_TENANT_ID, onlyAdmin.getUserId()));

    assertEquals(ErrorCode.TENANT_LAST_ADMIN_CANNOT_BE_REMOVED, exception.getErrorCode());
    verify(userTenantRepository, never()).delete(any(UserTenant.class));
    verify(tenantRepository, never()).flush();
  }

  @Test
  void should_reject_removing_user_who_is_not_admin_of_tenant() {
    Role adminRole = buildAdminRole();
    UserTenant firstAdmin = buildMembership(buildUser(true, false), adminRole);
    UserTenant secondAdmin = buildMembership(buildUser(true, false), adminRole);
    UUID staffUserId = UUID.randomUUID();
    when(tenantRepository.findById(EXISTING_TENANT_ID)).thenReturn(Optional.of(buildExistingTenant(true)));
    when(roleRepository.findByTenantIdAndCode(EXISTING_TENANT_ID, RoleConstant.TENANT_ADMIN))
        .thenReturn(Optional.of(adminRole));
    when(userTenantRepository.findAllByTenantIdAndRoleId(EXISTING_TENANT_ID, adminRole.getId()))
        .thenReturn(List.of(firstAdmin, secondAdmin));

    AppException exception = assertThrows(AppException.class,
        () -> tenantService.removeTenantAdmin(EXISTING_TENANT_ID, staffUserId));

    assertEquals(ErrorCode.TENANT_ADMIN_NOT_ASSIGNED, exception.getErrorCode());
    verify(userTenantRepository, never()).delete(any(UserTenant.class));
  }

  @Test
  void should_report_not_assigned_rather_than_last_admin_when_user_is_not_admin() {
    Role adminRole = buildAdminRole();
    UserTenant onlyAdmin = buildMembership(buildUser(true, false), adminRole);
    UUID outsiderUserId = UUID.randomUUID();
    when(tenantRepository.findById(EXISTING_TENANT_ID)).thenReturn(Optional.of(buildExistingTenant(true)));
    when(roleRepository.findByTenantIdAndCode(EXISTING_TENANT_ID, RoleConstant.TENANT_ADMIN))
        .thenReturn(Optional.of(adminRole));
    when(userTenantRepository.findAllByTenantIdAndRoleId(EXISTING_TENANT_ID, adminRole.getId()))
        .thenReturn(List.of(onlyAdmin));

    AppException exception = assertThrows(AppException.class,
        () -> tenantService.removeTenantAdmin(EXISTING_TENANT_ID, outsiderUserId));

    assertEquals(ErrorCode.TENANT_ADMIN_NOT_ASSIGNED, exception.getErrorCode());
  }

  @Test
  void should_reject_removing_admin_when_tenant_does_not_exist() {
    when(tenantRepository.findById(EXISTING_TENANT_ID)).thenReturn(Optional.empty());
    UUID anyUserId = UUID.randomUUID();

    AppException exception = assertThrows(AppException.class,
        () -> tenantService.removeTenantAdmin(EXISTING_TENANT_ID, anyUserId));

    assertEquals(ErrorCode.TENANT_NOT_FOUND, exception.getErrorCode());
    verifyNoInteractions(roleRepository, userTenantRepository);
  }

  @Test
  void should_fail_with_server_error_when_removing_from_tenant_without_admin_role() {
    when(tenantRepository.findById(EXISTING_TENANT_ID)).thenReturn(Optional.of(buildExistingTenant(true)));
    when(roleRepository.findByTenantIdAndCode(EXISTING_TENANT_ID, RoleConstant.TENANT_ADMIN))
        .thenReturn(Optional.empty());
    UUID anyUserId = UUID.randomUUID();

    AppException exception = assertThrows(AppException.class,
        () -> tenantService.removeTenantAdmin(EXISTING_TENANT_ID, anyUserId));

    assertEquals(ErrorCode.TENANT_ADMIN_ROLE_MISSING, exception.getErrorCode());
    verifyNoInteractions(userTenantRepository);
  }

  // ---------------------------------------------------------------------------
  // Helper dựng dữ liệu
  // ---------------------------------------------------------------------------

  /**
   * Stub cho ca gỡ thành công: lần đọc danh sách admin đầu tiên (trước khi xóa)
   * trả adminsBefore, lần thứ hai (getTenantDetail sau khi xóa) trả adminsAfter.
   */
  private void stubRemoveAdminLookups(Tenant tenant, Role adminRole,
      List<UserTenant> adminsBefore, List<UserTenant> adminsAfter) {
    when(tenantRepository.findById(EXISTING_TENANT_ID)).thenReturn(Optional.of(tenant));
    when(roleRepository.findByTenantIdAndCode(EXISTING_TENANT_ID, RoleConstant.TENANT_ADMIN))
        .thenReturn(Optional.of(adminRole));
    when(userTenantRepository.findAllByTenantIdAndRoleId(EXISTING_TENANT_ID, adminRole.getId()))
        .thenReturn(adminsBefore, adminsAfter);
  }

  private static Role buildAdminRole() {
    return Role.builder()
        .id(UUID.randomUUID())
        .tenantId(EXISTING_TENANT_ID)
        .code(RoleConstant.TENANT_ADMIN)
        .build();
  }

  private static AddTenantAdminRequestDTO buildAddAdminRequest(UUID userId) {
    return AddTenantAdminRequestDTO.builder().userId(userId).build();
  }

  /**
   * Stub 3 lần đọc dùng chung của addTenantAdmin: nhà xe, tài khoản (qua
   * validateAdminUsers, cũng là lần đọc user của getTenantDetail) và role chủ.
   */
  private void stubAddAdminLookups(Tenant tenant, User user, Role adminRole) {
    when(tenantRepository.findById(EXISTING_TENANT_ID)).thenReturn(Optional.of(tenant));
    when(userRepository.findAllById(List.of(user.getId()))).thenReturn(List.of(user));
    when(roleRepository.findByTenantIdAndCode(EXISTING_TENANT_ID, RoleConstant.TENANT_ADMIN))
        .thenReturn(Optional.of(adminRole));
  }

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

  private void stubEmptySearch() {
    when(tenantRepository.searchTenants(any(), any(), any(Pageable.class))).thenReturn(Page.empty());
  }

  private static UserTenant buildMembership(User user, Role role) {
    return UserTenant.builder()
        .tenantId(EXISTING_TENANT_ID)
        .userId(user.getId())
        .roleId(role.getId())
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
