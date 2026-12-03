package com.carrental.car_rental_backend.account.controller;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.RestController;

import com.carrental.car_rental_backend.account.dto.SuperAdminCreateUserRequestDTO;
import com.carrental.car_rental_backend.account.dto.SuperAdminUserLookupResponseDTO;
import com.carrental.car_rental_backend.account.service.UserService;
import com.carrental.car_rental_backend.common.dto.ApiResponse;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;



@RestController
@RequiredArgsConstructor
@PreAuthorize("hasRole('SUPER_ADMIN')")

public class SuperAdminUserController {

    private final UserService userService;

    @PostMapping("/api/v1/super-admin/users")
    public ResponseEntity<ApiResponse<SuperAdminUserLookupResponseDTO>> spAdCreateUser(
            @Valid @RequestBody SuperAdminCreateUserRequestDTO request) {
        return ResponseEntity.ok(
                ApiResponse.success(this.userService.spAdCreateUser(request), "Tạo tài khoản người dùng thành công"));
    }
    
    @GetMapping("/api/v1/super-admin/users")
    public ResponseEntity<ApiResponse<Page<SuperAdminUserLookupResponseDTO>>> searchUsersForSuperAdmin(
        @RequestParam(required = false) String keyword,
        @PageableDefault(size = 10, sort = "createdAt", direction = Sort.Direction.DESC) 
        Pageable pageable
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            this.userService.searchUsersForSuperAdmin(keyword, pageable)
        ));
    }
    
}
