package com.carrental.car_rental_backend.tenant.dto.response;

import java.math.BigDecimal;
import java.time.Instant;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TenantConfigResponseDTO {
  private Integer holdTimeoutMinutes;
  private BigDecimal lateHourlyPrice;
  private BigDecimal defaultCommissionRate;
  private Instant updatedAt;
  private Long version;
}
