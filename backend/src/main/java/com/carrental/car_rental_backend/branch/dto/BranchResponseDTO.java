package com.carrental.car_rental_backend.branch.dto;

import java.time.Instant;
import java.util.UUID;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Builder
@Getter 
@Setter 
@NoArgsConstructor 
@AllArgsConstructor
 
public class BranchResponseDTO {

    private UUID id;
    private String name;
    private String phone;
    private String address;
    private String email;
    private Boolean isActive;
    private Long vehicleCount;
    private Instant createdAt;
    private Instant updatedAt;
    private Long version;
    
}
