package com.carrental.car_rental_backend.branch.service;

import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import com.carrental.car_rental_backend.branch.dto.BranchResponseDTO;
import com.carrental.car_rental_backend.branch.dto.CreateBranchRequestDTO;
import com.carrental.car_rental_backend.branch.dto.UpdateBranchRequestDTO;

public interface BranchService {

    Page<BranchResponseDTO> getBranches(String keyword, Boolean isActive, Pageable pageable);

    BranchResponseDTO getBranchById(UUID branchId);

    BranchResponseDTO createBranch(CreateBranchRequestDTO request);

    BranchResponseDTO updateBranch(UUID branchId, UpdateBranchRequestDTO request);

    void updateBranchStatus(UUID branchId, Boolean isActive);

    void deleteBranch(UUID branchId);
}
