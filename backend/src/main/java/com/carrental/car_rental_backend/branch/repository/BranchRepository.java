package com.carrental.car_rental_backend.branch.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.carrental.car_rental_backend.branch.dto.BranchWithVehicleCountProjection;
import com.carrental.car_rental_backend.branch.entity.Branch;
public interface BranchRepository extends JpaRepository<Branch, UUID> {
  @Query(value = """
    SELECT branches.* FROM branches
    INNER JOIN user_branches ON branches.id = user_branches.branch_id
    WHERE
      branches.is_active = true and
      user_branches.user_id = :userId and 
      user_branches.tenant_id = :tenantId and
      user_branches.status = 1
  """, nativeQuery = true)
  List<Branch> findAllAssignedBranchesByUserIdTenantId(@Param("userId") UUID userId, @Param("tenantId") UUID tenantId);
  List<Branch> findByTenantId(UUID tenantId);
  List<Branch> findByTenantIdAndIsActiveTrue(UUID tenantId);
  Optional<Branch> findByIdAndTenantId(UUID branchId, UUID tenantId);

  long countByIdInAndTenantId(List<UUID> ids, UUID tenantId);

  //đếm chi nhánh hoạt động
  long countByTenantIdAndIsActiveTrue(UUID tenantId);

  //kiểm tra trùng tên khi tạo mới
  boolean existsByTenantIdAndNameIgnoreCase(UUID tenantId, String name);

  //kiểm tra trùng tên khi update
  boolean existsByTenantIdAndNameIgnoreCaseAndIdNot(UUID tenantId, String name, UUID id);

  @Query(value = """ 
      SELECT b.id, b.name, b.address, b.phone, b.email, b.latitude, b.longitude, b.is_active, b.created_at, b.updated_at, b.version,
      COUNT(v.id) AS vehicle_count FROM branches b
      LEFT JOIN vehicles v ON v.branch_id = b.id AND v.tenant_id = :tenantId AND v.status != 5
      WHERE b.tenant_id = :tenantId AND (:isActive IS NULL OR b.is_active = :isActive)
      AND (CAST(:keyword AS TEXT) IS NULL OR LOWER(b.name) LIKE LOWER(CONCAT('%', CAST(:keyword AS TEXT), '%')) 
      OR b.phone LIKE CONCAT('%', CAST(:keyword AS TEXT), '%')) GROUP BY b.id
      """, countQuery = """ 
      SELECT COUNT(*) FROM branches b WHERE b.tenant_id = :tenantId
      AND (:isActive IS NULL OR b.is_active = :isActive)
      AND (CAST(:keyword AS TEXT) IS NULL OR LOWER(b.name) LIKE LOWER(CONCAT('%', CAST(:keyword AS TEXT), '%'))
      OR b.phone LIKE CONCAT('%', CAST(:keyword AS TEXT), '%'))
      """, nativeQuery = true)
  Page<BranchWithVehicleCountProjection> findBranchesWithFilters(
      @Param("tenantId") UUID tenantId,
      @Param("keyword") String keyword,
      @Param("isActive") Boolean isActive,
      Pageable pageable);

  @Query(value = """
    SELECT COUNT(*)
    FROM vehicles v WHERE branch_id = :branchId AND tenant_id = :tenantId AND v.status != 5
    """, nativeQuery = true)
  long countActiveVehicles(@Param("branchId") UUID branchId, @Param("tenantId") UUID tenantId);
  
  @Query(value = """
      SELECT EXISTS (
          SELECT 1 FROM vehicles v WHERE branch_id = :branchId AND tenant_id = :tenantId AND v.status != 5
      )
      """, nativeQuery = true)
  boolean existsActiveVehicles(@Param("branchId") UUID branchId, @Param("tenantId") UUID tenantId);
 
  @Query(value = """
    SELECT COUNT(*)
    FROM bookings b WHERE branch_id = :branchId AND tenant_id = :tenantId AND b.status IN (1,2,3)
    """, nativeQuery = true)
  long countActiveBookings (@Param("branchId") UUID branchId, @Param("tenantId") UUID tenantId);
  
  @Query(value = """
      SELECT EXISTS (
          SELECT 1 FROM bookings b WHERE branch_id = :branchId AND tenant_id = :tenantId AND b.status IN (1,2,3)
      )
      """, nativeQuery = true)
  boolean existsActiveBookings(@Param("branchId") UUID branchId, @Param("tenantId") UUID tenantId);

}
