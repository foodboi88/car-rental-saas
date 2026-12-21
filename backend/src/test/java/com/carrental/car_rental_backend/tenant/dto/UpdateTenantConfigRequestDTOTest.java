package com.carrental.car_rental_backend.tenant.dto;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.List;

import org.junit.jupiter.api.Test;

import com.carrental.car_rental_backend.tenant.dto.request.UpdateTenantConfigRequestDTO;

import jakarta.validation.Validation;
import jakarta.validation.Validator;

class UpdateTenantConfigRequestDTOTest {

  private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

  private List<String> invalidFields(Integer minutes, String price, String rate) {
    UpdateTenantConfigRequestDTO request = new UpdateTenantConfigRequestDTO(
        minutes,
        price == null ? null : new BigDecimal(price),
        rate == null ? null : new BigDecimal(rate),
        0L);
    return validator.validate(request).stream()
        .map(violation -> violation.getPropertyPath().toString())
        .sorted()
        .toList();
  }

  @Test
  void should_accept_the_lowest_allowed_values() {
    assertThat(invalidFields(1, "0", "0")).isEmpty();
  }

  @Test
  void should_accept_the_highest_commission_rate_and_price() {
    assertThat(invalidFields(1, "9999999999.99", "100")).isEmpty();
  }

  @Test
  void should_reject_values_below_the_lower_bounds() {
    assertThat(invalidFields(0, "-0.01", "-0.01"))
        .containsExactly("defaultCommissionRate", "holdTimeoutMinutes", "lateHourlyPrice");
  }

  @Test
  void should_reject_values_that_do_not_fit_the_columns() {
    assertThat(invalidFields(1, "10000000000", "100.01"))
        .containsExactly("defaultCommissionRate", "lateHourlyPrice");
  }

  @Test
  void should_require_the_version() {
    UpdateTenantConfigRequestDTO request =
        new UpdateTenantConfigRequestDTO(1, BigDecimal.ZERO, BigDecimal.ZERO, null);

    assertThat(validator.validate(request))
        .extracting(violation -> violation.getPropertyPath().toString())
        .containsExactly("version");
  }

  @Test
  void should_require_every_field() {
    assertThat(invalidFields(null, null, null))
        .containsExactly("defaultCommissionRate", "holdTimeoutMinutes", "lateHourlyPrice");
  }
}
