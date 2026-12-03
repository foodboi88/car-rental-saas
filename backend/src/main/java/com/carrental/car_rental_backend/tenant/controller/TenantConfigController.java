package com.carrental.car_rental_backend.tenant.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.carrental.car_rental_backend.common.dto.ApiResponse;
import com.carrental.car_rental_backend.tenant.dto.request.UpdateTenantConfigRequestDTO;
import com.carrental.car_rental_backend.tenant.dto.response.TenantConfigResponseDTO;
import com.carrental.car_rental_backend.tenant.service.TenantConfigService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

/** Không nhận tenantId từ client: chủ nhà xe chỉ đọc và sửa được cấu hình nhà xe đang chọn. */
@RestController
@RequestMapping("/api/v1/tenant-config")
@PreAuthorize("hasRole('TENANT_ADMIN')")
@RequiredArgsConstructor
public class TenantConfigController {
  private final TenantConfigService tenantConfigService;

  @GetMapping
  public ResponseEntity<ApiResponse<TenantConfigResponseDTO>> getTenantConfig() {
    return ResponseEntity
        .ok(ApiResponse.success(this.tenantConfigService.getTenantConfig(), "Lấy cấu hình nhà xe thành công"));
  }

  @PutMapping
  public ResponseEntity<ApiResponse<TenantConfigResponseDTO>> updateTenantConfig(
      @Valid @RequestBody UpdateTenantConfigRequestDTO request) {
    return ResponseEntity
        .ok(ApiResponse.success(this.tenantConfigService.updateTenantConfig(request), "Cập nhật cấu hình nhà xe thành công"));
  }
}
