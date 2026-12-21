package com.carrental.car_rental_backend.tenant.service;

import java.util.UUID;

import org.springframework.data.domain.Page;

import com.carrental.car_rental_backend.tenant.dto.request.AddTenantAdminRequestDTO;
import com.carrental.car_rental_backend.tenant.dto.request.CreateTenantRequestDTO;
import com.carrental.car_rental_backend.tenant.dto.request.UpdateTenantRequestDTO;
import com.carrental.car_rental_backend.tenant.dto.response.TenantDetailResponseDTO;
import com.carrental.car_rental_backend.tenant.dto.response.TenantResponseDTO;

public interface TenantService {
  public TenantResponseDTO createTenant(CreateTenantRequestDTO request);
  public Page<TenantResponseDTO> listTenants(int page, int size, String keyword, Boolean isActive);
  public TenantDetailResponseDTO getTenantDetail(UUID id);
  public TenantResponseDTO getTenantProfile();
  public TenantResponseDTO updateTenantStatus(UUID id, boolean isActive);
  public TenantResponseDTO updateTenant(UUID id, UpdateTenantRequestDTO request);
  public TenantDetailResponseDTO addTenantAdmin(UUID id, AddTenantAdminRequestDTO request);
  public TenantDetailResponseDTO removeTenantAdmin(UUID id, UUID userId);
}
