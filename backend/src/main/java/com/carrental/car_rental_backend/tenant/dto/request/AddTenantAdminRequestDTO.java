package com.carrental.car_rental_backend.tenant.dto.request;

import java.util.UUID;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AddTenantAdminRequestDTO {
  @NotNull(message = "Vui lòng chọn tài khoản làm chủ nhà xe")
  private UUID userId;
}
