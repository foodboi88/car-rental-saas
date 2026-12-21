package com.carrental.car_rental_backend.account.dto;


import java.util.UUID;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder

public class UserOptionResponseDTO {

    private UUID id;
    private String fullname;
    private String email;
    private String phone;
    private String avatarUrl;
    private String roleCode;
}
