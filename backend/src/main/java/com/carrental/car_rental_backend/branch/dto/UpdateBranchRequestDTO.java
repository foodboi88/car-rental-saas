package com.carrental.car_rental_backend.branch.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter 
@Setter 
@NoArgsConstructor 
@AllArgsConstructor 

public class UpdateBranchRequestDTO {

    @NotBlank(message = "Tên chi nhánh không được để trống")
    @Size(max = 255, message = "Tên chi nhánh không quá 255 ký tự")
    private String name;

    @Size(max = 500, message = "Địa chỉ không quá 500 ký tự")
    private String address;
    
    @Pattern(regexp = "^(0|\\+84)[0-9]{8,10}$", message = "Số điện thoại chi nhánh không hợp lệ")
    private String phone;

    @Email(message = "Email chi nhánh không đúng định dạng")
    private String email;

    @NotNull(message = "Phiên bản dữ liệu không được để trống")
    private Long version;
}
