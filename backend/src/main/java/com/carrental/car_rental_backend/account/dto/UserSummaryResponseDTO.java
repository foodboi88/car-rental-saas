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
@AllArgsConstructor 
@NoArgsConstructor
@Builder
public class UserSummaryResponseDTO {

    private UUID id;
    private String fullname;
    private String phone;
    private String roleName;
    private String roleCode;
    private Boolean isActive;
    private Integer assignedBranchCount;
    private Instant lastLoginAt;
    private Instant joinedAt;


    public UserSummaryResponseDTO(
        UUID id, 
        String fullname, 
        String phone, 
        String roleName, 
        String roleCode, 
        Boolean isActive, 
        Long assignedBranchCount, 
        Instant lastLoginAt, 
        Instant joinedAt
    ){
        this.id = id;
        this.fullname = fullname;
        this.phone = phone;
        this.roleName = roleName;
        this.roleCode = roleCode;
        this.isActive = isActive;
        this.assignedBranchCount = assignedBranchCount != null ? assignedBranchCount.intValue() : 0;
        this.lastLoginAt = lastLoginAt;
        this.joinedAt = joinedAt;
    }

}

