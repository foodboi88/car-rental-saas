package com.carrental.car_rental_backend.security.jwt;

import java.io.IOException;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.util.AntPathMatcher;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.HandlerExceptionResolver;

import com.carrental.car_rental_backend.auth.service.CustomUserDetailsService;
import com.carrental.car_rental_backend.auth.service.SessionManagerService;
import com.carrental.car_rental_backend.common.constant.ClaimKey;
import com.carrental.car_rental_backend.common.constant.RoleConstant;
import com.carrental.car_rental_backend.common.constant.TokenType;
import com.carrental.car_rental_backend.common.exception.AppException;
import com.carrental.car_rental_backend.common.exception.ErrorCode;
import com.carrental.car_rental_backend.security.context.TenantContext;
import com.carrental.car_rental_backend.security.principal.UserPrincipal;

import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter{
  private final JwtProvider jwtProvider;
  private final CustomUserDetailsService customUserDetailsService;
  private final HandlerExceptionResolver handlerExceptionResolver;
  private final SessionManagerService sessionManagerService;
  private final AntPathMatcher pathMatcher = new AntPathMatcher();
  private static final List<String> PUBLIC_ENDPOINTS = List.of(
    "/api/v1/auth/login", 
    "/api/v1/auth/refresh-token", 
    "/v3/api-docs/**", 
    "/swagger-ui/**", 
    "/swagger-ui.html",
    "/api/v1/auth/logout"
  );
  private static final Set<String> USER_LEVEL_ENDPOINTS = Set.of(
    "/api/v1/auth/select-tenant",
    "/api/v1/auth/sessions"
  );
  
  @Override
  protected void doFilterInternal(
    HttpServletRequest request,
    HttpServletResponse response,
    FilterChain filterChain
  ) throws ServletException, IOException {
    try {
      try{
        String token = parseBearerToken(request);
      
        if (StringUtils.hasText(token) && this.jwtProvider.validateToken(token)){
          Claims claims = this.jwtProvider.parseClaims(token);

          String userIdStr = claims.getSubject();
          if (!StringUtils.hasText(userIdStr)) throw new AppException(ErrorCode.UNAUTHORIZED);
          UUID userUUID = this.parseUuidOrUnauthorized(userIdStr);
          TenantContext.setUserId(userUUID);

          String tokenType = claims.get(TokenType.CLAIM_TOKEN_TYPE, String.class);
          if (!TokenType.TOKEN_TYPE_ACCESS.equals(tokenType)) throw new AppException(ErrorCode.UNAUTHORIZED);

          String currentSessionId = claims.get(ClaimKey.CURRENT_SESSION_ID, String.class);
          if (!StringUtils.hasText(currentSessionId)) throw new AppException(ErrorCode.UNAUTHORIZED);
          UUID currentSessionUUID = this.parseUuidOrUnauthorized(currentSessionId);
          TenantContext.setCurrentSessionId(currentSessionUUID);
          
          String tenantIdStr = claims.get(ClaimKey.TENANT_ID, String.class);
          String activeBranchIdStr = claims.get(ClaimKey.ACTIVE_BRANCH_ID, String.class);
          String role = claims.get(ClaimKey.ROLE, String.class);

          UUID tenantUUID = null;
          UUID activeBranchUUID = null;
        
          // Biến check request thuộc nhóm các api ở cấp User, không quan tâm token chứa tenant/branch nào
          boolean isUserLevelRequest = 
            USER_LEVEL_ENDPOINTS.contains(request.getServletPath()) ||
            this.pathMatcher.match("/api/v1/auth/sessions/**", request.getServletPath())
          ;

          if (tenantIdStr != null && !isUserLevelRequest) {
            tenantUUID = this.parseUuidOrUnauthorized(tenantIdStr);
            TenantContext.setTenantId(tenantUUID);
          }
          if (activeBranchIdStr != null && !isUserLevelRequest) {
            activeBranchUUID = this.parseUuidOrUnauthorized(activeBranchIdStr);
            TenantContext.setBranchId(activeBranchUUID);
          }
          if (role != null) {
            TenantContext.setRole(role);
          }
          if (userIdStr != null && StringUtils.hasText(currentSessionId)) {
            boolean isValidSession = this.sessionManagerService.validateAndTouchSession(currentSessionUUID, userUUID);
            if (!isValidSession) throw new AppException(ErrorCode.SESSION_REVOKED, "Phiên đăng nhập trên thiết bị này đã hết hạn hoặc bị thu hồi bởi thiết bị khác. Vui lòng đăng nhập lại !");
          }
          if ( // Xử lý case người dùng đang dùng 2 tab để làm việc trên 1 tenant
            // Thì đổi tenant trên tab A mà không đổi trên tab B
            // Tab B dùng token của tenant mới để tương tác với dữ liệu tenant cũ !!!
            !isUserLevelRequest &&
            !RoleConstant.SUPER_ADMIN.equals(role) &&
            tenantUUID != null
          ) {
            String headerTenantId = request.getHeader("X-Tenant-Id");
            if (StringUtils.hasText(headerTenantId)) { // Case không có X-Tenant-Id trên swagger thì bỏ qua không check
              try {
                UUID headerTenantUUID = UUID.fromString(headerTenantId.trim());
                if (headerTenantUUID != null && !headerTenantUUID.equals(tenantUUID)) {
                  throw new AppException(ErrorCode.TENANT_CONTEXT_MISMATCH);
                }
              } catch (IllegalArgumentException error) {
                throw new AppException(ErrorCode.TENANT_CONTEXT_MISMATCH);
              }
            }
          }

          UsernamePasswordAuthenticationToken authentication = null;
          UserPrincipal userPrincipal = null;

          if (
            StringUtils.hasText(userIdStr) && 
            StringUtils.hasText(tenantIdStr) &&
            !isUserLevelRequest // fix lỗi request chọn tenant nhưng trong accessToken vẫn chứa id tenant cũ (có thể đã bị khóa) 
          ) {
            userPrincipal = this.customUserDetailsService.loadUserByIdAndTenantId(userUUID, tenantUUID);
          } else if (RoleConstant.SUPER_ADMIN.equals(role)){
            userPrincipal = this.customUserDetailsService.loadSuperAdminById(userUUID);
          } else {
            // Api login/logout
            // Nhóm các api liên quan tới session
            userPrincipal = this.customUserDetailsService.loadUserById(userUUID);
          }
          authentication = new UsernamePasswordAuthenticationToken(userPrincipal, null, userPrincipal.getAuthorities());
          authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
          SecurityContextHolder.getContext().setAuthentication(authentication);
        }
      } catch (Exception exception) {
        this.handlerExceptionResolver.resolveException(request, response, null, exception);
        SecurityContextHolder.clearContext();
        TenantContext.clear();
        return;
      }
      
      filterChain.doFilter(request, response);
    } finally {
      TenantContext.clear();
    }
  }

  @Override
  protected boolean shouldNotFilter(HttpServletRequest request) throws ServletException {
    String endpointOfRequest = request.getServletPath();
    return JwtAuthenticationFilter.PUBLIC_ENDPOINTS.stream().anyMatch(path -> this.pathMatcher.match(path, endpointOfRequest));
  }

  private String parseBearerToken(HttpServletRequest request) {
    String header = request.getHeader("Authorization");
    if (StringUtils.hasText(header) && header.startsWith("Bearer ")) {
      return header.substring(7);
    }
    return null;
  }

  private UUID parseUuidOrUnauthorized(String rawId) {
    if (!StringUtils.hasText(rawId)) throw new AppException(ErrorCode.UNAUTHORIZED);
    try {
      return UUID.fromString(rawId);
    } catch (IllegalArgumentException error) {
      throw new AppException(ErrorCode.UNAUTHORIZED);
    }
  }
}
