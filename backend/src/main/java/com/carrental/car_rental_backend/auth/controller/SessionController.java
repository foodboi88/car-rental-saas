package com.carrental.car_rental_backend.auth.controller;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.carrental.car_rental_backend.auth.dto.response.UserSessionResponseDTO;
import com.carrental.car_rental_backend.auth.service.SessionManagerService;
import com.carrental.car_rental_backend.common.dto.ApiResponse;
import com.carrental.car_rental_backend.security.context.TenantContext;

import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/v1/auth/sessions")
@RequiredArgsConstructor
public class SessionController {
  private final SessionManagerService sessionManagerService;

  @GetMapping
  public ResponseEntity<ApiResponse<List<UserSessionResponseDTO>>> getActiveSessions() {
    UUID userId = TenantContext.getUserId();
    UUID currentSessionId = TenantContext.getCurrentSessionId();
    List<UserSessionResponseDTO> listActiveUserSession = this.sessionManagerService.getActiveSessions(userId, currentSessionId);
    return ResponseEntity.ok(ApiResponse.success(listActiveUserSession));
  }

  @DeleteMapping("/{sessionId}")
  public ResponseEntity<ApiResponse<UUID>> deleteSpecificSession(
    @PathVariable UUID sessionId
  ) {
    UUID userId = TenantContext.getUserId();
    UUID currentSessionId = TenantContext.getCurrentSessionId();

    this.sessionManagerService.revokeDeviceSession(userId, currentSessionId, sessionId);
    return ResponseEntity.ok(ApiResponse.success(sessionId, "Đã thu hồi phiên đăng nhập của thiết bị thành công !"));
  }

  @PostMapping("/revoke-others")
  public ResponseEntity<ApiResponse<Map<String, Integer>>> revokeOtherSession() {
    UUID userId = TenantContext.getUserId();
    UUID currentSessionId = TenantContext.getCurrentSessionId();
    int revokeDeviceSession = this.sessionManagerService.revokeAllOtherSessions(userId, currentSessionId);
    return ResponseEntity.ok(ApiResponse.success(Map.of("revokedCount", revokeDeviceSession), "Đã thu hồi phiên đăng nhập của các thiết bị khác thành công !"));
  }
}
