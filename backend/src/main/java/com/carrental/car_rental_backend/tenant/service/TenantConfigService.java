package com.carrental.car_rental_backend.tenant.service;

import com.carrental.car_rental_backend.tenant.dto.request.UpdateTenantConfigRequestDTO;
import com.carrental.car_rental_backend.tenant.dto.response.TenantConfigResponseDTO;

/** Cấu hình vận hành của nhà xe đang chọn (lấy từ TenantContext). */
public interface TenantConfigService {
  TenantConfigResponseDTO getTenantConfig();
  TenantConfigResponseDTO updateTenantConfig(UpdateTenantConfigRequestDTO request);
}
