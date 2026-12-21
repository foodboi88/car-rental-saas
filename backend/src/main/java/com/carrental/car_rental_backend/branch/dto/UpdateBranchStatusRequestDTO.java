package com.carrental.car_rental_backend.branch.dto;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor

public class UpdateBranchStatusRequestDTO {

    @NotNull(message = "Trạng thái hoạt động không được để trống")
    private Boolean isActive;
}
