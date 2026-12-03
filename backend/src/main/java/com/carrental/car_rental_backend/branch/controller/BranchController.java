package com.carrental.car_rental_backend.branch.controller;

import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.RestController;

import com.carrental.car_rental_backend.branch.dto.BranchResponseDTO;
import com.carrental.car_rental_backend.branch.dto.CreateBranchRequestDTO;
import com.carrental.car_rental_backend.branch.dto.UpdateBranchRequestDTO;
import com.carrental.car_rental_backend.branch.dto.UpdateBranchStatusRequestDTO;
import com.carrental.car_rental_backend.branch.service.BranchService;
import com.carrental.car_rental_backend.common.dto.ApiResponse;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.PutMapping;


@RestController
@RequiredArgsConstructor
@PreAuthorize("hasAuthority('branch:manage')")
public class BranchController {

    private final BranchService branchService;

    @GetMapping("/api/v1/branches")
    public ResponseEntity<ApiResponse<Page<BranchResponseDTO>>> getListBranch(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Boolean isActive,
            @PageableDefault(size = 10, sort = "created_at", direction = Sort.Direction.DESC) Pageable pageable) {
        return ResponseEntity.ok(ApiResponse.success(this.branchService.getBranches(keyword, isActive, pageable)));
    }

    @GetMapping("/api/v1/branches/{id}")
    public ResponseEntity<ApiResponse<BranchResponseDTO>> getBranchById(@Valid @PathVariable UUID id) {
        BranchResponseDTO branchResponseDTO = this.branchService.getBranchById(id);
        return ResponseEntity.ok(ApiResponse.success(branchResponseDTO));
    }

    @PostMapping("/api/v1/branches")
    public ResponseEntity<ApiResponse<BranchResponseDTO>> createBranch(@Valid @RequestBody CreateBranchRequestDTO request) {
        BranchResponseDTO branchResponseDTO = this.branchService.createBranch(request);
        return ResponseEntity.ok().body(ApiResponse.success(branchResponseDTO, "Tạo mới chi nhánh thành công!"));
    }
    
    @PutMapping("/api/v1/branches/{id}")
    public ResponseEntity<ApiResponse<BranchResponseDTO>> updateBranch(
        @PathVariable UUID id,
        @Valid @RequestBody UpdateBranchRequestDTO request
    ) {
        BranchResponseDTO branchResponseDTO = this.branchService.updateBranch(id, request);
        return ResponseEntity.ok().body(ApiResponse.success(branchResponseDTO, "Chỉnh sửa thông tin chi nhánh thành công!"));
    }

    @PatchMapping("/api/v1/branches/{id}/status") 
    public ResponseEntity<ApiResponse<Void>> updateStatus(
        @PathVariable UUID id,
        @Valid @RequestBody UpdateBranchStatusRequestDTO request
    ){
        this.branchService.updateBranchStatus(id, request.getIsActive());
        return ResponseEntity.ok().body(ApiResponse.success(null,"Cập nhật trạng thái chi nhánh thành công!"));
    }
    
    @DeleteMapping("/api/v1/branches/{id}") 
    public ResponseEntity<ApiResponse<Void>> deleteBranch(@PathVariable UUID id){
        this.branchService.deleteBranch(id);
        return ResponseEntity.ok().body(ApiResponse.success(null,"Xóa chi nhánh thành công!"));
    }

}
