package com.carrental.car_rental_backend.tenant.dto.response;

import java.util.UUID;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TenantAdminSummaryDTO {
  private UUID userId;
  private String fullName;
  private String email;
  private Boolean isActive;
}
