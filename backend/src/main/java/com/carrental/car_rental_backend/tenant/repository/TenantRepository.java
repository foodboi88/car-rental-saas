package com.carrental.car_rental_backend.tenant.repository;

import java.util.List;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.carrental.car_rental_backend.tenant.entity.Tenant;

public interface TenantRepository extends JpaRepository<Tenant, UUID> {
  @Query(value = """
        SELECT tenants.* FROM tenants
        INNER JOIN user_tenants ON tenants.id = user_tenants.tenant_id
        WHERE user_tenants.user_id = :userId
      """, nativeQuery = true)
  List<Tenant> findAllAssignedTenantsByUserId(@Param("userId") UUID userId);

  boolean existsByDomain(String domain);

  @Query(value = """
          SELECT t FROM Tenant t
          WHERE (:keywordPattern IS NULL OR LOWER(t.name) LIKE :keywordPattern OR LOWER(t.domain) LIKE :keywordPattern)
          AND (:isActive IS NULL OR t.isActive = :isActive)
      """)
  Page<Tenant> searchTenants(@Param("keywordPattern") String keywordPattern, @Param("isActive") Boolean isActive,
      Pageable pageable);
}
