package com.carrental.car_rental_backend.tenant.dto.request;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UpdateTenantStatusRequestDTO {
  @NotNull(message = "Vui lòng chọn trạng thái của nhà xe")
  private Boolean isActive;
}
