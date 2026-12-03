package com.carrental.car_rental_backend.account.repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.carrental.car_rental_backend.account.dto.UserOptionProjection;
import com.carrental.car_rental_backend.account.dto.UserSummaryResponseDTO;
import com.carrental.car_rental_backend.account.entity.User;

import jakarta.persistence.LockModeType;

public interface UserRepository extends JpaRepository<User, UUID>{

  @Query(value = """
      SELECT new com.carrental.car_rental_backend.account.dto.UserSummaryResponseDTO(
          u.id,
          u.fullname,
          u.phone,
          r.name,
          r.code,
          u.isActive,
          COUNT(ub.branchId),
          u.lastLoginAt,
          ut.joinedAt
      )
      FROM User u
      INNER JOIN UserTenant ut ON u.id = ut.userId
      LEFT JOIN Role r ON ut.roleId = r.id
      LEFT JOIN UserBranch ub ON ub.userId = u.id AND ub.tenantId = ut.tenantId
      WHERE ut.tenantId = :tenantId
      AND (:keyword IS NULL OR :keyword = ''
        OR LOWER(u.fullname) LIKE LOWER(CONCAT('%', :keyword, '%')) ESCAPE '!'
        OR LOWER(u.email)    LIKE LOWER(CONCAT('%', :keyword, '%')) ESCAPE '!'
        OR LOWER(u.phone)    LIKE LOWER(CONCAT('%', :keyword, '%')) ESCAPE '!') 
      AND (:roleId IS NULL OR ut.roleId = :roleId)
      AND (:isActive IS NULL OR u.isActive = :isActive)
      GROUP BY u.id, u.fullname, u.phone, r.name, r.code,
               u.isActive, u.lastLoginAt, ut.joinedAt, u.createdAt
      """, countQuery = """
      SELECT COUNT(u.id)
      FROM User u
      INNER JOIN UserTenant ut ON u.id = ut.userId
      WHERE ut.tenantId = :tenantId
      AND (:keyword IS NULL OR :keyword = ''
        OR LOWER(u.fullname) LIKE LOWER(CONCAT('%', :keyword, '%')) ESCAPE '!'
        OR LOWER(u.email)    LIKE LOWER(CONCAT('%', :keyword, '%')) ESCAPE '!'
        OR LOWER(u.phone)    LIKE LOWER(CONCAT('%', :keyword, '%')) ESCAPE '!')
      AND (:roleId IS NULL OR ut.roleId = :roleId)
      AND (:isActive IS NULL OR u.isActive = :isActive)
      """)
  Page<UserSummaryResponseDTO> getUserWithFilters(
      @Param("tenantId") UUID tenantId,
      @Param("keyword") String keyword,
      @Param("roleId") UUID roleId,
      @Param("isActive") Boolean isActive,
      Pageable pageable);


  @Query(value = """
        SELECT DISTINCT u.id, u.full_name AS fullname, u.email, u.phone, u.avatar_url, r.code AS role_code
        FROM  users u INNER JOIN user_tenants ut ON u.id = ut.user_id
        INNER JOIN roles r ON ut.role_id = r.id
        LEFT JOIN user_branches ub ON ub.user_id = u.id AND ub.tenant_id = :tenantId AND ub.status = 1
        WHERE ut.tenant_id = :tenantId AND u.is_active = true AND (:branchId IS NULL OR ub.branch_id = :branchId)
        AND (CAST(:keyword AS TEXT) IS NULL OR CAST(:keyword AS TEXT) = ''
        OR u.full_name ILIKE CONCAT( '%', CAST(:keyword AS TEXT), '%' ) ESCAPE '!'
        OR u.email ILIKE CONCAT('%', CAST(:keyword AS TEXT), '%') ESCAPE '!'
        OR u.phone ILIKE CONCAT('%', CAST(:keyword AS TEXT), '%') ESCAPE '!')
        ORDER BY u.full_name ASC LIMIT 20
      """, nativeQuery = true)
  List<UserOptionProjection> searchTenantUserOptions(
      @Param("tenantId") UUID tenantId, @Param("keyword") String keyword, @Param("branchId") UUID branchId);

  @Query(value = """
      SELECT u FROM User u
      WHERE u.isActive = true
        AND COALESCE(u.isSuperAdmin, false) = false
        AND (:keyword IS NULL OR :keyword = ''
             OR LOWER(u.fullname) LIKE LOWER(CONCAT('%', :keyword, '%')) ESCAPE '!'
             OR LOWER(u.email)    LIKE LOWER(CONCAT('%', :keyword, '%')) ESCAPE '!'
             OR LOWER(u.phone)    LIKE LOWER(CONCAT('%', :keyword, '%')) ESCAPE '!')
      """)

  Page<User> searchGlobalUsersForAdmin(
    @Param("keyword") String keyword, Pageable pageable
  );

  Optional<User> findByEmail(String email);
  Optional<User> findById(UUID id);

  Optional<User> findByEmailIgnoreCase(String email);
  Optional<User> findByIdAndIsActiveTrue(UUID id);
  boolean existsByEmail(String email);

  @Deprecated
  @Modifying(clearAutomatically = true)
  @Query(value = """
    UPDATE User u 
    SET u.currentSessionId = :sessionId,
      u.lastLoginAt = :lastLoginAt
    WHERE u.id = :userId AND
      u.isActive = true
  """)
  int updateNewSessionId(@Param("sessionId") UUID sessionId, @Param("lastLoginAt") Instant lastLoginAt, @Param("userId") UUID userId);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query(value = """
    SELECT u FROM User u
    WHERE u.id = :id
  """)
  Optional<User> findByIdForUpdate(@Param("id") UUID id);
}
