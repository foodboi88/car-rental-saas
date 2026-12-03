package com.carrental.car_rental_backend.account.dto;

import java.time.Instant;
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

public class SuperAdminUserLookupResponseDTO {

    private UUID id;
    private String email;
    private String fullname;
    private String phone;
    private String avatarUrl;
    private Instant createdAt;

}
