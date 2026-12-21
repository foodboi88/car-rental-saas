package com.carrental.car_rental_backend.tenant.controller;

import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.carrental.car_rental_backend.common.dto.ApiResponse;
import com.carrental.car_rental_backend.common.dto.PageResponse;
import com.carrental.car_rental_backend.tenant.dto.request.AddTenantAdminRequestDTO;
import com.carrental.car_rental_backend.tenant.dto.request.CreateTenantRequestDTO;
import com.carrental.car_rental_backend.tenant.dto.request.UpdateTenantRequestDTO;
import com.carrental.car_rental_backend.tenant.dto.request.UpdateTenantStatusRequestDTO;
import com.carrental.car_rental_backend.tenant.dto.response.TenantDetailResponseDTO;
import com.carrental.car_rental_backend.tenant.dto.response.TenantResponseDTO;
import com.carrental.car_rental_backend.tenant.service.TenantService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/v1/tenants")
@RequiredArgsConstructor
public class TenantController {
  private final TenantService tenantService;

  @PostMapping
  @PreAuthorize("hasRole('SUPER_ADMIN')")
  public ResponseEntity<ApiResponse<TenantResponseDTO>> createTenant(
      @Valid @RequestBody CreateTenantRequestDTO request) {
    TenantResponseDTO response = this.tenantService.createTenant(request);
    return ResponseEntity
        .status(HttpStatus.CREATED)
        .body(ApiResponse.success(response, "Tạo nhà xe thành công"));
  }

  @GetMapping
  @PreAuthorize("hasRole('SUPER_ADMIN')")
  public ResponseEntity<ApiResponse<PageResponse<TenantResponseDTO>>> listTenants(
      @RequestParam(name = "page", defaultValue = "0") int page,
      @RequestParam(name = "size", defaultValue = "20") int size,
      @RequestParam(name = "keyword", required = false) String keyword,
      @RequestParam(name = "isActive", required = false) Boolean isActive) {
    Page<TenantResponseDTO> tenantPage = this.tenantService.listTenants(page, size, keyword, isActive);
    PageResponse<TenantResponseDTO> response = PageResponse.from(tenantPage);
    return ResponseEntity
        .ok(ApiResponse.success(response, "Lấy danh sách nhà xe thành công"));
  }

  @GetMapping("/{id}")
  @PreAuthorize("hasRole('SUPER_ADMIN')")
  public ResponseEntity<ApiResponse<TenantDetailResponseDTO>> getTenantDetail(
      @PathVariable(name = "id") UUID id) {
    TenantDetailResponseDTO response = this.tenantService.getTenantDetail(id);
    return ResponseEntity
        .ok(ApiResponse.success(response, "Lấy chi tiết nhà xe thành công"));
  }

  @PatchMapping("/{id}/status")
  @PreAuthorize("hasRole('SUPER_ADMIN')")
  public ResponseEntity<ApiResponse<TenantResponseDTO>> updateTenantStatus(
      @PathVariable(name = "id") UUID id, @Valid @RequestBody UpdateTenantStatusRequestDTO request) {
    TenantResponseDTO response = this.tenantService.updateTenantStatus(id, request.getIsActive());
    return ResponseEntity.ok(ApiResponse.success(response, "Cập nhật trạng thái nhà xe thành công"));
  }

  @PutMapping("/{id}")
  @PreAuthorize("hasRole('SUPER_ADMIN')")
  public ResponseEntity<ApiResponse<TenantResponseDTO>> updateTenant(
      @PathVariable(name = "id") UUID id, @Valid @RequestBody UpdateTenantRequestDTO request) {
    TenantResponseDTO response = this.tenantService.updateTenant(id, request);
    return ResponseEntity.ok(ApiResponse.success(response, "Cập nhật hồ sơ nhà xe thành công"));
  }

  @PostMapping("/{id}/admins")
  @PreAuthorize("hasRole('SUPER_ADMIN')")
  public ResponseEntity<ApiResponse<TenantDetailResponseDTO>> addTenantAdmin(
      @PathVariable(name = "id") UUID id, @Valid @RequestBody AddTenantAdminRequestDTO request) {
    TenantDetailResponseDTO response = this.tenantService.addTenantAdmin(id, request);
    return ResponseEntity.ok(ApiResponse.success(response, "Thêm chủ nhà xe thành công"));
  }

  @DeleteMapping("/{id}/admins/{userId}")
  @PreAuthorize("hasRole('SUPER_ADMIN')")
  public ResponseEntity<ApiResponse<TenantDetailResponseDTO>> removeTenantAdmin(
      @PathVariable(name = "id") UUID id, @PathVariable(name = "userId") UUID userId) {
    TenantDetailResponseDTO response = this.tenantService.removeTenantAdmin(id, userId);
    return ResponseEntity.ok(ApiResponse.success(response, "Gỡ chủ nhà xe thành công"));
  }
}
