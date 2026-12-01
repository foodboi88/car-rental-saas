package com.carrental.car_rental_backend.account.dto;

import java.util.UUID;

public interface UserOptionProjection {

    UUID getId();

    String getFullname();

    String getEmail();

    String getPhone();

    String getAvatarUrl();

    String getRoleCode();
}
