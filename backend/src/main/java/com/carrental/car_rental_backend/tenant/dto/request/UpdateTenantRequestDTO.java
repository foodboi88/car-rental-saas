package com.carrental.car_rental_backend.tenant.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UpdateTenantRequestDTO {
  @NotBlank(message = "Vui lòng nhập tên nhà xe")
  @Size(max = 255, message = "Tên nhà xe không được vượt quá {max} ký tự")
  private String name;

  @Size(max = 500, message = "Đường dẫn logo không được vượt quá {max} ký tự")
  private String logoUrl;

  @Email(message = "Email liên hệ không đúng định dạng")
  @Size(max = 255, message = "Email liên hệ không được vượt quá {max} ký tự")
  private String contactEmail;

  @Size(max = 20, message = "Số điện thoại liên hệ không được vượt quá {max} ký tự")
  private String contactPhone;
}
