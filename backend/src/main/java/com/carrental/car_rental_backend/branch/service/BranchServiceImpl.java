package com.carrental.car_rental_backend.branch.service;

import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.carrental.car_rental_backend.branch.dto.BranchResponseDTO;
import com.carrental.car_rental_backend.branch.dto.BranchWithVehicleCountProjection;
import com.carrental.car_rental_backend.branch.dto.CreateBranchRequestDTO;
import com.carrental.car_rental_backend.branch.dto.UpdateBranchRequestDTO;
import com.carrental.car_rental_backend.branch.entity.Branch;
import com.carrental.car_rental_backend.branch.repository.BranchRepository;
import com.carrental.car_rental_backend.common.enums.plan_tier.PlanTierTenant;
import com.carrental.car_rental_backend.common.exception.AppException;
import com.carrental.car_rental_backend.common.exception.ErrorCode;
import com.carrental.car_rental_backend.security.context.TenantContext;
import com.carrental.car_rental_backend.tenant.entity.Tenant;
import com.carrental.car_rental_backend.tenant.repository.TenantRepository;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Service
@RequiredArgsConstructor
@Slf4j
@Transactional(readOnly = true)

public class BranchServiceImpl implements BranchService {

    private final BranchRepository branchRepository;
    private final TenantRepository tenantRepository;

    @Override
    public Page<BranchResponseDTO> getBranches(String keyword, Boolean isActive, Pageable pageable){
        UUID tenantId = TenantContext.getTenantId();
        
        if(tenantId == null){
            throw new AppException(ErrorCode.INTERNAL_SERVER_ERROR);
        }
        
        if(keyword != null && !keyword.isBlank()){
            keyword =  keyword.trim();
        } else keyword = null;

        return 
            this.branchRepository.findBranchesWithFilters(tenantId, keyword, isActive, pageable).map(
                projection -> BranchResponseDTO.builder().
                id(projection.getId()).
                name(projection.getName()). 
                phone(projection.getPhone()). 
                address(projection.getAddress()). 
                email(projection.getEmail()).
                vehicleCount(projection.getVehicleCount()).
                isActive(projection.getIsActive()).
                createdAt(projection.getCreatedAt()).
                updatedAt(projection.getUpdatedAt()).
                version(projection.getVersion()).build());
    }

    @Override
    public BranchResponseDTO getBranchById(UUID branchId) {
        UUID tenantId = TenantContext.getTenantId();
        
        if(tenantId == null){
            throw new AppException(ErrorCode.INTERNAL_SERVER_ERROR);
        }
        Branch branch = this.branchRepository.findByIdAndTenantId(branchId, tenantId).orElseThrow(() -> 
            new AppException(ErrorCode.RESOURCE_NOT_FOUND, "Không tìm thấy chi nhánh")
        );

        long vehicleCount = this.branchRepository.countActiveVehicles(branchId, tenantId);
        
        BranchResponseDTO branchResponseDTO = BranchResponseDTO.builder(). 
                            id(branch.getId()).
                            name(branch.getName()). 
                            phone(branch.getPhone()). 
                            email(branch.getEmail()). 
                            address(branch.getAddress()). 
                            isActive(branch.isActive()). 
                            vehicleCount(vehicleCount). 
                            createdAt(branch.getCreatedAt()). 
                            updatedAt(branch.getUpdatedAt()).
                            version(branch.getVersion()).build();
        
        return branchResponseDTO;
    }

    private void validateBranchQuota(UUID tenantId){
        Tenant tenant = this.tenantRepository.findById(tenantId).orElseThrow(() ->
            new AppException(ErrorCode.RESOURCE_NOT_FOUND, "Không tìm thấy thông tin nhà xe")
        );

        if(!tenant.isActive()){
            throw new AppException(ErrorCode.FORBIDDEN, "Nhà xe hiện đang bị khóa hoặc tạm ngưng hoạt động");
        }

        PlanTierTenant rank = tenant.getPlanTier() != null ? tenant.getPlanTier() : PlanTierTenant.FREE;
        int maxBranches = switch(rank) {
            case FREE -> 1;
            case BASIC -> 3;
            case PRO -> 10;
            case ENTERPRISE -> Integer.MAX_VALUE;
        };

        long currentCount = this.branchRepository.countByTenantIdAndIsActiveTrue(tenantId);
        if(currentCount >= maxBranches){
            throw new AppException(ErrorCode.BAD_REQUEST);
        }
    }

    @Transactional(rollbackFor = Exception.class)
    @Override
    public BranchResponseDTO createBranch(CreateBranchRequestDTO request) {
        UUID tenantId = TenantContext.getTenantId();
        
        if(tenantId == null){
            throw new AppException(ErrorCode.INTERNAL_SERVER_ERROR);
        }
        this.validateBranchQuota(tenantId);
        String branchName = request.getName().trim();
        boolean checkExistName = this.branchRepository.existsByTenantIdAndNameIgnoreCase(tenantId, branchName);
        if(checkExistName){
            throw new AppException(ErrorCode.BAD_REQUEST, "Tên chi nhánh đã tồn tại trong nhà xe");
        }
        Branch branchResponse = Branch.builder().
            tenantId(tenantId). 
            name(branchName). 
            phone(request.getPhone()). 
            email(request.getEmail()). 
            address(request.getAddress()).build();

        Branch savedBranch = this.branchRepository.save(branchResponse);

        return BranchResponseDTO.builder()
            .id(savedBranch.getId())
            .name(savedBranch.getName())
            .phone(savedBranch.getPhone())
            .address(savedBranch.getAddress())
            .email(savedBranch.getEmail())
            .isActive(savedBranch.isActive())
            .vehicleCount (0L)
            .createdAt(savedBranch.getCreatedAt())
            .updatedAt(savedBranch.getUpdatedAt())
            .version(savedBranch.getVersion()).build();
    }

    @Transactional(rollbackFor = Exception.class)
    @Override
    public BranchResponseDTO updateBranch(UUID branchId, UpdateBranchRequestDTO request) {
        UUID tenantId = TenantContext.getTenantId();
        if(tenantId == null){
            throw new AppException(ErrorCode.INTERNAL_SERVER_ERROR);
        }
        Branch branch = this.branchRepository.findByIdAndTenantId(branchId, tenantId).orElseThrow(() -> 
            new AppException(ErrorCode.RESOURCE_NOT_FOUND, "Không tìm thấy chi nhánh")
        );
        if (!Objects.equals(branch.getVersion(), request.getVersion())){
            throw new AppException(ErrorCode.BAD_REQUEST, "Dữ liệu chi nhánh đã bị thay đổi bởi quản trị viên khác. Vui lòng tải lại trang!");
        }
        String trimedName = request.getName().trim();
        if (!trimedName.equalsIgnoreCase(branch.getName())){
            boolean existName = this.branchRepository.existsByTenantIdAndNameIgnoreCaseAndIdNot(tenantId, request.getName().trim(), branchId);
            if(existName){
                throw new AppException(ErrorCode.BAD_REQUEST, "Tên chi nhánh đã tồn tại trong nhà xe");
            }
        }
        
        branch.setName(request.getName().trim());
        branch.setPhone(request.getPhone());
        branch.setAddress(request.getAddress());
        branch.setEmail(request.getEmail());

        long vehicleCount = this.branchRepository.countActiveVehicles(branchId, tenantId);

        Branch savedBranch = this.branchRepository.saveAndFlush(branch);
        
        return BranchResponseDTO.builder(). 
            id(branchId).
            name(savedBranch.getName()). 
            phone(savedBranch.getPhone()).
            address(savedBranch.getAddress()). 
            email(savedBranch.getEmail()).
            isActive(savedBranch.isActive()).
            vehicleCount(vehicleCount). 
            createdAt(savedBranch.getCreatedAt()). 
            updatedAt(savedBranch.getUpdatedAt()).
            version(savedBranch.getVersion()).build();
    }

    @Transactional(rollbackFor = Exception.class)
    @Override
    public void updateBranchStatus(UUID branchId, Boolean isActive) {
        UUID tenantId = TenantContext.getTenantId();
        if(tenantId == null){
            throw new AppException(ErrorCode.INTERNAL_SERVER_ERROR);
        }
        Branch branch = this.branchRepository.findByIdAndTenantId(branchId, tenantId).orElseThrow(() -> 
            new AppException(ErrorCode.RESOURCE_NOT_FOUND, "Không tìm thấy chi nhánh")
        );
        if(!branch.isActive() && Boolean.TRUE.equals(isActive)){
            this.validateBranchQuota(tenantId);
        }
        if(branch.isActive() && Boolean.FALSE.equals(isActive)){
            // long activeBookingCount = this.branchRepository.countActiveBookings(branchId, tenantId);
            if (this.branchRepository.existsActiveBookings(branchId, tenantId)){
                throw new AppException(ErrorCode.BAD_REQUEST, "Không thể tạm ngưng chi nhánh đang có đơn thuê xe chưa hoàn tất");
            }
        }
        branch.setActive(isActive);
        this.branchRepository.save(branch);
    }

    @Transactional(rollbackFor = Exception.class)
    @Override
    public void deleteBranch(UUID branchId) {
        UUID tenantId = TenantContext.getTenantId();
        if(tenantId == null){
            throw new AppException(ErrorCode.INTERNAL_SERVER_ERROR);
        }
        Branch branch = this.branchRepository.findByIdAndTenantId(branchId, tenantId).orElseThrow(() ->
            new AppException(ErrorCode.BAD_REQUEST)
        );
        if(!branch.isActive()){
            throw new AppException(ErrorCode.BAD_REQUEST, "Chi nhánh này đã ngừng hoạt động trước đó");
        }
        // long activeVehicleCount = this.branchRepository.countActiveVehicles(branchId, tenantId);
        // long activeBookingCount = this.branchRepository.countActiveBookings(branchId, tenantId);
        if (this.branchRepository.existsActiveBookings(branchId, tenantId)){
            throw new AppException(ErrorCode.BAD_REQUEST, "Không thể xóa chi nhánh đang có đơn thuê xe chưa hoàn tất");
        }
        if (this.branchRepository.existsActiveVehicles(branchId, tenantId)){
            throw new AppException(ErrorCode.BAD_REQUEST, "Không thể xóa chi nhánh đang có xe hoạt động");
        }
        branch.setActive(false);
        this.branchRepository.save(branch);
    }

}
