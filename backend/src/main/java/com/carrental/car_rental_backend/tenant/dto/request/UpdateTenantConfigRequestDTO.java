package com.carrental.car_rental_backend.tenant.dto.request;

import java.math.BigDecimal;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UpdateTenantConfigRequestDTO {
  @NotNull(message = "Vui lòng nhập thời gian giữ chỗ")
  @Min(value = 1, message = "Thời gian giữ chỗ phải lớn hơn 0 phút")
  private Integer holdTimeoutMinutes;

  @NotNull(message = "Vui lòng nhập phí trả trễ theo giờ")
  @DecimalMin(value = "0", message = "Phí trả trễ không được âm")
  @Digits(integer = 10, fraction = 2, message = "Phí trả trễ tối đa {integer} chữ số và {fraction} số lẻ")
  private BigDecimal lateHourlyPrice;

  @NotNull(message = "Vui lòng nhập tỷ lệ hoa hồng")
  @DecimalMin(value = "0", message = "Tỷ lệ hoa hồng không được âm")
  @DecimalMax(value = "100", message = "Tỷ lệ hoa hồng không được vượt quá 100")
  @Digits(integer = 3, fraction = 2, message = "Tỷ lệ hoa hồng tối đa {fraction} số lẻ")
  private BigDecimal defaultCommissionRate;

  /** Version client đã đọc, để không ghi đè thay đổi của người khác. */
  @NotNull(message = "Thiếu phiên bản của cấu hình")
  private Long version;
}
