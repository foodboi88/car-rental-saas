package com.carrental.car_rental_backend.auth.service.impl;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import com.carrental.car_rental_backend.account.entity.Role;
import com.carrental.car_rental_backend.account.entity.User;
import com.carrental.car_rental_backend.account.entity.UserBranch;
import com.carrental.car_rental_backend.account.entity.UserTenant;
import com.carrental.car_rental_backend.account.repository.PermissionRepository;
import com.carrental.car_rental_backend.account.repository.RoleRepository;
import com.carrental.car_rental_backend.account.repository.UserBranchRepository;
import com.carrental.car_rental_backend.account.repository.UserRepository;
import com.carrental.car_rental_backend.account.repository.UserTenantRepository;
import com.carrental.car_rental_backend.auth.dto.request.LoginRequestDTO;
import com.carrental.car_rental_backend.auth.dto.request.SelectTenantRequestDTO;
import com.carrental.car_rental_backend.auth.dto.request.SwitchBranchRequestDTO;
import com.carrental.car_rental_backend.auth.dto.response.AuthServiceResult;
import com.carrental.car_rental_backend.auth.dto.response.BranchSummaryDTO;
import com.carrental.car_rental_backend.auth.dto.response.TenantSummaryDTO;
import com.carrental.car_rental_backend.auth.dto.response.UserInfoResponseDTO;
import com.carrental.car_rental_backend.auth.service.AuthService;
import com.carrental.car_rental_backend.auth.service.SessionManagerService;
import com.carrental.car_rental_backend.branch.entity.Branch;
import com.carrental.car_rental_backend.branch.repository.BranchRepository;
import com.carrental.car_rental_backend.common.constant.ClaimKey;
import com.carrental.car_rental_backend.common.constant.RoleConstant;
import com.carrental.car_rental_backend.common.constant.TokenType;
import com.carrental.car_rental_backend.common.enums.user_branch_status.UserBranchStatus;
import com.carrental.car_rental_backend.common.exception.AppException;
import com.carrental.car_rental_backend.common.exception.ErrorCode;
import com.carrental.car_rental_backend.security.context.TenantContext;
import com.carrental.car_rental_backend.security.jwt.JwtProvider;
import com.carrental.car_rental_backend.tenant.entity.Tenant;
import com.carrental.car_rental_backend.tenant.repository.TenantRepository;

import io.jsonwebtoken.Claims;

import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class AuthServiceImpl implements AuthService{
  private final UserRepository userRepository;
  private final UserTenantRepository userTenantRepository;
  private final RoleRepository roleRepository;
  private final TenantRepository tenantRepository;
  private final JwtProvider jwtProvider;
  private final PasswordEncoder passwordEncoder;
  private final BranchRepository branchRepository;
  private final PermissionRepository permissionRepository;
  private final UserBranchRepository userBranchRepository;
  private final SessionManagerService sessionManagerService;
  private final TransactionTemplate transactionTemplate;

  @Override
  public AuthServiceResult login(LoginRequestDTO request, String deviceName, String ipAddress) {
    Optional<User> user = this.userRepository.findByEmail(request.getEmail());
    if (user.isEmpty() || !this.passwordEncoder.matches(request.getPassword(), user.get().getPasswordHash())) throw new AppException(ErrorCode.UNAUTHORIZED, "Sai tài khoản hoặc mật khẩu !");
    User userInfo = user.get();
    if (!Boolean.TRUE.equals(userInfo.getIsActive())) throw new AppException(ErrorCode.UNAUTHORIZED, "Tài khoản của bạn đã bị khóa !");

    // UUID currentSessionId = UUID.randomUUID();
    // int totalUpdatedRow = this.userRepository.updateNewSessionId(currentSessionId, Instant.now(), userInfo.getId());
    // if (totalUpdatedRow <= 0) throw new AppException(ErrorCode.FORBIDDEN, "Tài khoản của bạn đã bị khóa hoặc không còn tồn tại trong hệ thống !");

    AuthServiceResult authServiceResult = this.transactionTemplate.execute(status -> {
      Optional<User> lockedUser = userRepository.findByIdForUpdate(userInfo.getId());
      if (lockedUser.isEmpty()) throw new AppException(ErrorCode.UNAUTHORIZED);
      User lockedUserInfo = lockedUser.get();
      if (!Boolean.TRUE.equals(lockedUserInfo.getIsActive())) throw new AppException(ErrorCode.UNAUTHORIZED, "Tài khoản của bạn đã bị khóa !");
      lockedUserInfo.setLastLoginAt(Instant.now());
      UUID newSessionUUID = this.sessionManagerService.createSessionWithLru(userInfo.getId(), deviceName, ipAddress);
      

      if(Boolean.TRUE.equals(userInfo.getIsSuperAdmin())){
        String accessToken = this.jwtProvider.generateAccessToken(userInfo.getId(), userInfo.getEmail(), RoleConstant.SUPER_ADMIN, null, null, newSessionUUID);
        String refreshToken = this.jwtProvider.generateRefreshToken(userInfo.getId(), newSessionUUID, null, null);
        return AuthServiceResult.builder()
          .accessToken(accessToken)
          .refreshToken(refreshToken)
          .availableTenants(null)
          .expiresIn(this.jwtProvider.getAccessTokenExpirationInSeconds())
          .user(
            UserInfoResponseDTO.builder()
              .assignedBranches(null)
              .email(userInfo.getEmail())
              .fullname(userInfo.getFullname())
              .id(userInfo.getId())
              .permissions(null)
              .phone(userInfo.getPhone())
              .roleCode(RoleConstant.SUPER_ADMIN)
              .tenantId(null)
              .tenantName(null)
              .build()
          )
          .build();
      }
  
      List<UserTenant> listUserTenant = this.userTenantRepository.findByUserId(userInfo.getId());
      Map<UUID, UUID> tenantIdToRoleIdMapper = new HashMap<>();
      listUserTenant.stream().forEach(userTenant -> {
        tenantIdToRoleIdMapper.put(userTenant.getTenantId(), userTenant.getRoleId());
      });
      List<UUID> listTenantUUIDOfUser = listUserTenant.stream().map(userTenant -> userTenant.getTenantId()).toList();
      List<Tenant> listTenantOfUser = this.tenantRepository.findAllById(listTenantUUIDOfUser);
      List<Tenant> listOfActiveTenant = listTenantOfUser.stream().filter(tenant -> tenant.isActive()).toList();
  
      if(listOfActiveTenant.size() == 1){ // Trường hợp user chỉ được phân công 1 nhà xe -> Trả list branch -> Vào màn chọn branch luôn
        Tenant tenantInfo = listOfActiveTenant.get(0);
        Optional<Role> role = this.roleRepository.findById(tenantIdToRoleIdMapper.get(tenantInfo.getId()));
        if (role.isEmpty()) throw new AppException(ErrorCode.UNAUTHORIZED, "Tài khoản của bạn chưa được phân công vào Nhà xe nào !");
        Role roleInfo = role.get();
        String accessToken = this.jwtProvider.generateAccessToken(userInfo.getId(), userInfo.getEmail(), roleInfo.getCode(), tenantInfo.getId(), null, newSessionUUID);
        String refreshToken = this.jwtProvider.generateRefreshToken(userInfo.getId(), newSessionUUID, tenantInfo.getId(), null);
        TenantSummaryDTO tenantSummaryDTO = TenantSummaryDTO.builder()
          .domain(tenantInfo.getDomain())
          .isActive(tenantInfo.isActive())
          .role(roleInfo.getCode()) // Role của user này ở tenant này
          .tenantId(tenantInfo.getId())
          .tenantName(tenantInfo.getName())
          .build();
        List<TenantSummaryDTO> listTenant = List.of(tenantSummaryDTO);
        List<BranchSummaryDTO> listBranchSummaryDTO = this.getBranchSummaryDTOListFromUserIdAndTenantId(userInfo.getId(), tenantInfo.getId(), roleInfo.getCode());
        List<String> listPermission = this.permissionRepository.findAllPermissionCodeByRoleId(roleInfo.getId());
  
        return AuthServiceResult.builder()
          .accessToken(accessToken)
          .refreshToken(refreshToken)
          .availableTenants(listTenant)
          .expiresIn(this.jwtProvider.getAccessTokenExpirationInSeconds())
          .user(
            UserInfoResponseDTO.builder()
              .assignedBranches(listBranchSummaryDTO)
              .email(userInfo.getEmail())
              .fullname(userInfo.getFullname())
              .id(userInfo.getId())
              .permissions(listPermission)
              .phone(userInfo.getPhone())
              .roleCode(roleInfo.getCode())
              .tenantId(tenantInfo.getId())
              .tenantName(tenantInfo.getName())
              .build()
          )
          .build();
  
      }else if(listOfActiveTenant.size() > 1){ // Trường hợp user thuọc nhiều nhà xe -> Trả list tenant cho user chọn
        String accessToken = this.jwtProvider.generateAccessToken(userInfo.getId(), userInfo.getEmail(), null, null, null, newSessionUUID);
        String refreshToken = this.jwtProvider.generateRefreshToken(userInfo.getId(), newSessionUUID, null, null);
        List<TenantSummaryDTO> tenantSummaryDTOList = this.getTenantSummaryDTOListFromUserId(userInfo);
        return AuthServiceResult.builder()
          .accessToken(accessToken)
          .refreshToken(refreshToken)
          .availableTenants(tenantSummaryDTOList) // Danh sách tenant cho user chọn
          .expiresIn(this.jwtProvider.getAccessTokenExpirationInSeconds())
          .user(
            UserInfoResponseDTO.builder()
              .assignedBranches(null) // Danh sách branch thì phải chọn tenant đã mới có
              .email(userInfo.getEmail())
              .fullname(userInfo.getFullname())
              .id(userInfo.getId())
              .permissions(null)
              .phone(userInfo.getPhone())
              .roleCode(null)
              .tenantId(null)
              .tenantName(null)
              .build()
          )
          .build();
      }else{
        throw new AppException(ErrorCode.UNAUTHORIZED, "Bạn chưa được phân công vào Tenant nào !");
      }
    });
    return authServiceResult;
  }

  @Override
  @Transactional(readOnly = true)
  public AuthServiceResult selectTenant(UUID currentUserId, SelectTenantRequestDTO request) {
    Optional<User> user = this.userRepository.findById(currentUserId);
    if (user.isEmpty()) throw new AppException(ErrorCode.BAD_REQUEST, "Không tìm thấy thông tin User !");
    if(!user.get().getIsActive()) throw new AppException(ErrorCode.UNAUTHORIZED, "Tài khoản của bạn đã bị khóa !");
    User userInfo = user.get();

    Optional<Tenant> tenant = this.tenantRepository.findById(request.getTenantId());
    if (tenant.isEmpty()) throw new AppException(ErrorCode.BAD_REQUEST, "Không tìm thấy nhà xe trong hệ thống !");

    if (!tenant.get().isActive()) {
      throw new AppException(ErrorCode.FORBIDDEN, "Nhà xe này hiện đang tạm ngưng hoạt động hoặc bị khóa!");
    }
  
    Optional<Role> role = this.roleRepository.findRoleByUserIdAndTenantId(currentUserId, request.getTenantId());
    if (role.isEmpty()) throw new AppException(ErrorCode.UNAUTHORIZED, "Người dùng chưa được phân quyền ở nhà xe này");
    Role roleInfo = role.get();

    UUID currentSessionId = TenantContext.getCurrentSessionId();

    String accessToken = this.jwtProvider.generateAccessToken(currentUserId, userInfo.getEmail(), roleInfo.getCode(), request.getTenantId(), null, currentSessionId);
    String refreshToken = this.jwtProvider.generateRefreshToken(currentUserId, currentSessionId, request.getTenantId(), null);

    List<BranchSummaryDTO> listBranchSummaryDTO = this.getBranchSummaryDTOListFromUserIdAndTenantId(userInfo.getId(), request.getTenantId(), roleInfo.getCode());

    List<String> listPermission = this.permissionRepository.findAllPermissionCodeByRoleId(roleInfo.getId());
    return AuthServiceResult.builder()
        .accessToken(accessToken)
        .refreshToken(refreshToken)
        .availableTenants(null) // Đã chọn tenant rồi thì không cần trả list tenant nữa. Lần sau thì call api list tenant
        .expiresIn(this.jwtProvider.getAccessTokenExpirationInSeconds())
        .user(
          UserInfoResponseDTO.builder()
            .assignedBranches(listBranchSummaryDTO) // Danh sách branch theo tenant đã chọn
            .email(userInfo.getEmail())
            .fullname(userInfo.getFullname())
            .id(userInfo.getId())
            .permissions(listPermission) // Query lấy ds permission theo roleId
            .phone(userInfo.getPhone())
            .roleCode(roleInfo.getCode())
            .tenantId(request.getTenantId())
            .tenantName(tenant.get().getName())
            .build()
        )
        .build();
  }

  @Override
  @Transactional(readOnly = true)
  public AuthServiceResult switchBranch(UUID currentUserId, SwitchBranchRequestDTO request) {
    Optional<User> user = this.userRepository.findById(currentUserId);
    if (user.isEmpty()) throw new AppException(ErrorCode.BAD_REQUEST, "Không tìm thấy thông tin User !");
    if(!user.get().getIsActive()) throw new AppException(ErrorCode.UNAUTHORIZED, "Tài khoản của bạn đã bị khóa !");
    User userInfo = user.get();

    UUID tenantUUID = TenantContext.getTenantId();
    if (tenantUUID == null) {
      throw new AppException(ErrorCode.BAD_REQUEST, "Bạn cần chọn Nhà xe trước khi chọn Chi nhánh làm việc!");
    }
    Optional<Tenant> tenant = this.tenantRepository.findById(tenantUUID);
    if (tenant.isEmpty()) throw new AppException(ErrorCode.BAD_REQUEST, "Không tìm thấy thông tin Nhà xe !");
    Tenant tenantInfo = tenant.get();

    if (!tenantInfo.isActive()) throw new AppException(ErrorCode.FORBIDDEN, "Nhà xe của bạn đang chọn đã bị khóa");

    Optional<Role> role = this.roleRepository.findRoleByUserIdAndTenantId(currentUserId, tenantUUID);
    if (role.isEmpty()) throw new AppException(ErrorCode.UNAUTHORIZED, "Người dùng chưa được phân quyền ở nhà xe này");
    Role roleInfo = role.get();

    Optional<Branch> branch = this.branchRepository.findByIdAndTenantId(request.getActiveBranchId(), tenantUUID);
    if (branch.isEmpty()) throw new AppException(ErrorCode.BAD_REQUEST, "Không tìm thấy chi nhánh này trong hệ thống hoặc không thuộc nhà xe của bạn !");
    Branch branchInfo = branch.get();
    if (!branchInfo.isActive()) throw new AppException(ErrorCode.BAD_REQUEST, "Chi nhánh này hiện đang tạm ngưng hoạt động!");

    Optional<UserBranch> userBranch = this.userBranchRepository.findByTenantIdAndUserIdAndBranchId(tenantUUID, currentUserId, request.getActiveBranchId());
    if (
      userBranch.isEmpty() &&
      !RoleConstant.TENANT_ADMIN.equals(role.get().getCode()) // Chủ doanh nghiệp thì mặc định vào được tất cả các branch nên branches = null
    ) throw new AppException(ErrorCode.FORBIDDEN, "Tài khoản của bạn không được phân công vào chi nhánh này !");
    if (
      !RoleConstant.TENANT_ADMIN.equals(role.get().getCode()) &&
      !UserBranchStatus.ACTIVE.equals(userBranch.get().getStatus())
    ) throw new AppException(ErrorCode.FORBIDDEN, "Tài khoản của bạn đã bị thu hồi quyền nhân viên ở chi nhánh này");

    UUID currentSessionId = TenantContext.getCurrentSessionId();

    String accessToken = this.jwtProvider.generateAccessToken(currentUserId, userInfo.getEmail(), roleInfo.getCode(), tenantUUID, request.getActiveBranchId(), currentSessionId);
    String refreshToken = this.jwtProvider.generateRefreshToken(currentUserId, currentSessionId, tenantUUID, request.getActiveBranchId());

    List<String> listPermission = this.permissionRepository.findAllPermissionCodeByRoleId(roleInfo.getId());

    List<BranchSummaryDTO> listBranchSummaryDTO = this.getBranchSummaryDTOListFromUserIdAndTenantId(currentUserId, tenantUUID, roleInfo.getCode());
    return AuthServiceResult.builder()
        .accessToken(accessToken)
        .refreshToken(refreshToken)
        .availableTenants(null) // Đã chọn tenant rồi thì không cần trả list tenant nữa. Lần sau thì call api list tenant
        .expiresIn(this.jwtProvider.getAccessTokenExpirationInSeconds())
        .user(
          UserInfoResponseDTO.builder()
            .activeBranchId(request.getActiveBranchId())
            .assignedBranches(listBranchSummaryDTO)
            .email(userInfo.getEmail())
            .fullname(userInfo.getFullname())
            .id(userInfo.getId())
            .permissions(listPermission) // Query lấy ds permission theo roleId
            .phone(userInfo.getPhone())
            .roleCode(roleInfo.getCode())
            .tenantId(tenantUUID)
            .tenantName(tenantInfo.getName())
            .build()
        )
        .build();
  }

  @Override
  @Transactional
  public AuthServiceResult refreshToken(String inputRefreshToken) {
    if (!StringUtils.hasText(inputRefreshToken)) {
      throw new AppException(ErrorCode.UNAUTHORIZED, "Không tìm thấy Refresh Token, vui lòng đăng nhập lại !");
    }
    if (!this.jwtProvider.validateToken(inputRefreshToken)) throw new AppException(ErrorCode.UNAUTHORIZED, "Refesh Token không hợp lệ !");

    Claims claims = this.jwtProvider.parseClaims(inputRefreshToken);

    String tokenType = claims.get(TokenType.CLAIM_TOKEN_TYPE, String.class);
    if (!TokenType.TOKEN_TYPE_REFRESH.equals(tokenType)) throw new AppException(ErrorCode.UNAUTHORIZED);

    UUID userUUID = this.parseUuidOrUnauthorized(claims.getSubject());
    String tenantId = claims.get(ClaimKey.TENANT_ID, String.class);
    String activeBranchId = claims.get(ClaimKey.ACTIVE_BRANCH_ID, String.class);
  
    Optional<User> user = this.userRepository.findById(userUUID);
    if (user.isEmpty()) throw new AppException(ErrorCode.UNAUTHORIZED, "Không tìm thấy thông tin User !");
    if (!Boolean.TRUE.equals(user.get().getIsActive())) throw new AppException(ErrorCode.UNAUTHORIZED, "Tài khoản của bạn đã bị khóa !");
    String currentSessionId = claims.get(ClaimKey.CURRENT_SESSION_ID, String.class);
    if (currentSessionId == null) throw new AppException(ErrorCode.UNAUTHORIZED);
    UUID currentSessionUUID = this.parseUuidOrUnauthorized(currentSessionId);
    this.sessionManagerService.touchAndExtendSession(currentSessionUUID, userUUID);

    User userInfo = user.get();

    if (Boolean.TRUE.equals(userInfo.getIsSuperAdmin())) {
      String refreshToken = this.jwtProvider.generateRefreshToken(
        userUUID, 
        currentSessionUUID, 
        null, 
        null
      );
      String accessToken = this.jwtProvider.generateAccessToken(
        userUUID, 
        userInfo.getEmail(), 
        RoleConstant.SUPER_ADMIN,
        null, 
        null,
        currentSessionUUID
      );
  
      return AuthServiceResult.builder()
          .accessToken(accessToken)
          .refreshToken(refreshToken)
          .availableTenants(null)
          .expiresIn(this.jwtProvider.getAccessTokenExpirationInSeconds())
          .user(
            UserInfoResponseDTO.builder()
              .activeBranchId(null)
              .assignedBranches(null)
              .email(userInfo.getEmail())
              .fullname(userInfo.getFullname())
              .id(userInfo.getId())
              .permissions(null)
              .phone(userInfo.getPhone())
              .roleCode(RoleConstant.SUPER_ADMIN)
              .tenantId(null)
              .tenantName(null)
              .build()
          )
          .build();
    } else if (!StringUtils.hasText(tenantId) && !StringUtils.hasText(activeBranchId)) { // Đang ở màn chọn tenant sau khi login
      String refreshToken = this.jwtProvider.generateRefreshToken(
        userUUID, 
        currentSessionUUID, 
        null, 
        null
      );
      String accessToken = this.jwtProvider.generateAccessToken(
        userUUID, 
        userInfo.getEmail(), 
        null,
        null, 
        null,
        currentSessionUUID
      );
      List<TenantSummaryDTO> tenantSummaryDTOList = this.getTenantSummaryDTOListFromUserId(userInfo);
  
      return AuthServiceResult.builder()
          .accessToken(accessToken)
          .refreshToken(refreshToken)
          .availableTenants(tenantSummaryDTOList)
          .expiresIn(this.jwtProvider.getAccessTokenExpirationInSeconds())
          .user(
            UserInfoResponseDTO.builder()
              .activeBranchId(null)
              .assignedBranches(null)
              .email(userInfo.getEmail())
              .fullname(userInfo.getFullname())
              .id(userInfo.getId())
              .permissions(null)
              .phone(userInfo.getPhone())
              .roleCode(null)
              .tenantId(null)
              .tenantName(null)
              .build()
          )
          .build();
    } else if (StringUtils.hasText(tenantId) && !StringUtils.hasText(activeBranchId)) { // Đang ở màn chọn branch sau khi chọn tenant
      UUID tenantUUID = StringUtils.hasText(tenantId) ? this.parseUuidOrUnauthorized(tenantId) : null;
  
      Optional<Tenant> tenant = this.tenantRepository.findById(tenantUUID);
      if (tenant.isEmpty()) throw new AppException(ErrorCode.BAD_REQUEST, "Không tìm thấy thông tin Nhà xe !");
      Tenant tenantInfo = tenant.get();
  
      if (!tenantInfo.isActive()) throw new AppException(ErrorCode.FORBIDDEN, "Nhà xe của bạn đang chọn đã bị khóa");
  
      Optional<Role> role = this.roleRepository.findRoleByUserIdAndTenantId(userUUID, tenantUUID);
      if (role.isEmpty()) throw new AppException(ErrorCode.UNAUTHORIZED, "Người dùng chưa được phân quyền ở nhà xe này");
      Role roleInfo = role.get();
      List<String> listPermission = this.permissionRepository.findAllPermissionCodeByRoleId(roleInfo.getId());
  
      String refreshToken = this.jwtProvider.generateRefreshToken(
        userUUID, 
        currentSessionUUID, 
        tenantUUID, 
        null
      );
      String accessToken = this.jwtProvider.generateAccessToken(
        userUUID, 
        userInfo.getEmail(), 
        roleInfo.getCode(),
        tenantUUID, 
        null,
        currentSessionUUID
      );
      List<BranchSummaryDTO> listBranchSummaryDTO = this.getBranchSummaryDTOListFromUserIdAndTenantId(userUUID, tenantUUID, roleInfo.getCode());
  
      return AuthServiceResult.builder()
          .accessToken(accessToken)
          .refreshToken(refreshToken)
          .availableTenants(null)
          .expiresIn(this.jwtProvider.getAccessTokenExpirationInSeconds())
          .user(
            UserInfoResponseDTO.builder()
              .activeBranchId(null)
              .assignedBranches(listBranchSummaryDTO)
              .email(userInfo.getEmail())
              .fullname(userInfo.getFullname())
              .id(userInfo.getId())
              .permissions(listPermission)
              .phone(userInfo.getPhone())
              .roleCode(roleInfo.getCode())
              .tenantId(tenantUUID)
              .tenantName(tenantInfo.getName())
              .build()
          )
          .build();
    } else if (StringUtils.hasText(tenantId) && StringUtils.hasText(activeBranchId)) { // Đã chọn cả tenant và branch và đang ở trong giao diện chính
      UUID tenantUUID = StringUtils.hasText(tenantId) ? this.parseUuidOrUnauthorized(tenantId) : null;
      UUID activeBranchUUID = StringUtils.hasText(activeBranchId) ? this.parseUuidOrUnauthorized(activeBranchId) : null;
  
      Optional<Tenant> tenant = this.tenantRepository.findById(tenantUUID);
      if (tenant.isEmpty()) throw new AppException(ErrorCode.BAD_REQUEST, "Không tìm thấy thông tin Nhà xe !");
      Tenant tenantInfo = tenant.get();
  
      if (!tenantInfo.isActive()) throw new AppException(ErrorCode.FORBIDDEN, "Nhà xe của bạn đang chọn đã bị khóa");
  
      Optional<Role> role = this.roleRepository.findRoleByUserIdAndTenantId(userUUID, tenantUUID);
      if (role.isEmpty()) throw new AppException(ErrorCode.UNAUTHORIZED, "Người dùng chưa được phân quyền ở nhà xe này");
      Role roleInfo = role.get();
      List<String> listPermission = this.permissionRepository.findAllPermissionCodeByRoleId(roleInfo.getId());

      Optional<Branch> branch = this.branchRepository.findByIdAndTenantId(activeBranchUUID, tenantUUID);
      if (
        branch.isEmpty() ||
        !branch.get().isActive()
      ) {
        throw new AppException(ErrorCode.FORBIDDEN, "Chi nhánh của bạn không còn tồn tại hoặc đã bị ngưng hoạt động");
      }

      Optional<UserBranch> userBranch = this.userBranchRepository.findByTenantIdAndUserIdAndBranchId(tenantUUID, userUUID, activeBranchUUID);
      if (
        userBranch.isEmpty() &&
        !RoleConstant.TENANT_ADMIN.equals(role.get().getCode()) // Chủ doanh nghiệp thì mặc định vào được tất cả các branch nên branches = null
      ) throw new AppException(ErrorCode.FORBIDDEN, "Tài khoản của bạn không được phân công vào chi nhánh này !");
      if (
        !RoleConstant.TENANT_ADMIN.equals(role.get().getCode()) &&
        !UserBranchStatus.ACTIVE.equals(userBranch.get().getStatus())
      ) throw new AppException(ErrorCode.FORBIDDEN, "Tài khoản của bạn đã bị thu hồi quyền nhân viên ở chi nhánh này");
  
      String refreshToken = this.jwtProvider.generateRefreshToken(
        userUUID, 
        currentSessionUUID, 
        tenantUUID, 
        activeBranchUUID
      );
      String accessToken = this.jwtProvider.generateAccessToken(
        userUUID, 
        userInfo.getEmail(), 
        Boolean.TRUE.equals(userInfo.getIsSuperAdmin()) ? RoleConstant.SUPER_ADMIN : roleInfo.getCode(),
        tenantUUID, 
        activeBranchUUID,
        currentSessionUUID
      );
      List<BranchSummaryDTO> listBranchSummaryDTO = this.getBranchSummaryDTOListFromUserIdAndTenantId(userUUID, tenantUUID, roleInfo.getCode());
  
      return AuthServiceResult.builder()
          .accessToken(accessToken)
          .refreshToken(refreshToken)
          .availableTenants(null)
          .expiresIn(this.jwtProvider.getAccessTokenExpirationInSeconds())
          .user(
            UserInfoResponseDTO.builder()
              .activeBranchId(activeBranchUUID)
              .assignedBranches(listBranchSummaryDTO)
              .email(userInfo.getEmail())
              .fullname(userInfo.getFullname())
              .id(userInfo.getId())
              .permissions(listPermission)
              .phone(userInfo.getPhone())
              .roleCode(roleInfo.getCode())
              .tenantId(tenantUUID)
              .tenantName(tenantInfo.getName())
              .build()
          )
          .build();
    }
    else {
      throw new AppException(ErrorCode.UNAUTHORIZED, "Refresh token không hợp lệ. Vui lòng kiểm tra lại !");
    }
  }

  @Override
  public UserInfoResponseDTO getMe() {
    // TODO Auto-generated method stub
    throw new UnsupportedOperationException("Unimplemented method 'getMe'");
  }

  private List<TenantSummaryDTO> getTenantSummaryDTOListFromUserId (User userInfo) {
    List<UserTenant> listUserTenant = this.userTenantRepository.findByUserId(userInfo.getId());
    List<UUID> listRoleIdOfUser = listUserTenant.stream().map(item -> item.getRoleId()).toList();
    List<Role> listRole = this.roleRepository.findAllById(listRoleIdOfUser);
    Map<UUID, String> roleIdToRoleCodeMapper = new HashMap<>(); // Mapper từ id ra code của role
    listRole.stream().forEach(item -> {
      roleIdToRoleCodeMapper.put(item.getId(), item.getCode());
    }); 
    Map<UUID, String> tenantIdToRoleCodeMapper = new HashMap<>(); // Mapper từ tenant id ra role của user trong tenant đó
    listUserTenant.stream().forEach(item -> {
      tenantIdToRoleCodeMapper.put(item.getTenantId(), roleIdToRoleCodeMapper.get(item.getRoleId()));
    });
    List<Tenant> listTenant = this.tenantRepository.findAllAssignedTenantsByUserId(userInfo.getId());
    return listTenant.stream()
      .filter(item -> item.isActive() == true) // Chỉ lấy các nhà xe đang hoạt động
      .map(item -> TenantSummaryDTO.builder()
        .domain(item.getDomain())
        .isActive(item.isActive())
        .role(tenantIdToRoleCodeMapper.get(item.getId())) // Xử lý qua 2 mapper để tránh phải query trong for loop
        .tenantId(item.getId())
        .tenantName(item.getName())
        .build()
      ).toList();
  }

  private List<BranchSummaryDTO> getBranchSummaryDTOListFromUserIdAndTenantId (UUID userUUID, UUID tenantUUID, String roleCode) {
    List<Branch> listBranch = new ArrayList<>();
    if (RoleConstant.TENANT_ADMIN.equals(roleCode)) {
      listBranch = this.branchRepository.findByTenantIdAndIsActiveTrue(tenantUUID);
    } else {
      listBranch = this.branchRepository.findAllAssignedBranchesByUserIdTenantId(userUUID, tenantUUID);
    }

    return listBranch.stream()
      .filter(item -> item.isActive() == true) // Chỉ lấy các nhà xe đang hoạt động
      .map(
        item -> BranchSummaryDTO.builder()
        .branchId(item.getId())
        .branchName(item.getName())
        .address(item.getAddress())
        .build()
      ).toList();
  }

  @Override
  public void logout(String authorizationHeader, String refreshTokenCookie) {
    String accessToken = this.parseBearerToken(authorizationHeader);

    // Lấy dữ liệu userId và sessionId từ accessToken hoặc refreshToken
    this.extractSessionFromToken(accessToken, TokenType.TOKEN_TYPE_ACCESS).or(() ->
      extractSessionFromToken(refreshTokenCookie, TokenType.TOKEN_TYPE_REFRESH)
    ).ifPresent(extractTokenResult -> 
      this.sessionManagerService.revokeSession(extractTokenResult.userId(), extractTokenResult.sessionId())
    );

    TenantContext.clear();
    SecurityContextHolder.clearContext();
  }

  private UUID parseUuidOrUnauthorized(String rawId) {
    if (!StringUtils.hasText(rawId)) throw new AppException(ErrorCode.UNAUTHORIZED);
    try {
      return UUID.fromString(rawId);
    } catch (IllegalArgumentException error) {
      throw new AppException(ErrorCode.UNAUTHORIZED);
    }
  }

  private record SessionIdentity(UUID userId, UUID sessionId) {}

  private Optional<SessionIdentity> extractSessionFromToken(String rawToken, String expectedTokenType) {
    if (!StringUtils.hasText(rawToken)) return Optional.empty();
    try {
      boolean isValidToken = this.jwtProvider.validateToken(rawToken);
      if (!isValidToken) return Optional.empty();
      Claims claimsInfo = this.jwtProvider.parseClaims(rawToken);
      if (!expectedTokenType.equals(claimsInfo.get(TokenType.CLAIM_TOKEN_TYPE, String.class))) {
        throw new AppException(ErrorCode.UNAUTHORIZED);
      }
      if (!StringUtils.hasText(claimsInfo.getSubject())) throw new AppException(ErrorCode.UNAUTHORIZED);
      if (!StringUtils.hasText(claimsInfo.get(ClaimKey.CURRENT_SESSION_ID, String.class))) throw new AppException(ErrorCode.UNAUTHORIZED);
      return Optional.of(new SessionIdentity(
        UUID.fromString(claimsInfo.getSubject()),
        UUID.fromString(claimsInfo.get(ClaimKey.CURRENT_SESSION_ID, String.class))
      ));
    } catch (Exception e) {
      return Optional.empty();
    }
  }

  private String parseBearerToken(String authorizationHeader) {
    if (StringUtils.hasText(authorizationHeader) && authorizationHeader.startsWith("Bearer ")) {
      return authorizationHeader.substring(7);
    }
    return null;
  }
}
