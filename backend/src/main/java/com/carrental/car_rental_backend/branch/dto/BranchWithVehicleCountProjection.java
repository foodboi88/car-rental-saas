package com.carrental.car_rental_backend.branch.dto;

import java.time.Instant;
import java.util.UUID;

public interface BranchWithVehicleCountProjection {

    UUID getId();

    String getName();

    String getAddress();

    String getPhone();

    String getEmail();

    Boolean getIsActive();

    Instant getCreatedAt();

    Instant getUpdatedAt();

    Long getVehicleCount();
    
    Long getVersion();
}
