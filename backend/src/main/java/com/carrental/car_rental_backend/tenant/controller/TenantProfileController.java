package com.carrental.car_rental_backend.tenant.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.carrental.car_rental_backend.common.dto.ApiResponse;
import com.carrental.car_rental_backend.tenant.dto.response.TenantResponseDTO;
import com.carrental.car_rental_backend.tenant.service.TenantService;

import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/v1/tenant-profile")
@PreAuthorize("hasRole('TENANT_ADMIN')")
@RequiredArgsConstructor
public class TenantProfileController {
  private final TenantService tenantService;

  @GetMapping
  public ResponseEntity<ApiResponse<TenantResponseDTO>> getTenantProfile() {
    return ResponseEntity
        .ok(ApiResponse.success(this.tenantService.getTenantProfile(), "Lấy hồ sơ nhà xe thành công"));
  }
}
