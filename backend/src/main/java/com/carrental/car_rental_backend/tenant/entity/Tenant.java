package com.carrental.car_rental_backend.tenant.entity;

import java.time.Instant;
import java.util.UUID;

import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.type.SqlTypes;

import com.carrental.car_rental_backend.common.enums.plan_tier.PlanTierTenant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Entity
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Table(name = "tenants")
public class Tenant {
  @Id
  @GeneratedValue(strategy = GenerationType.UUID)
  private UUID id;

  @Column(name = "name", nullable = false)
  private String name;

  @Column(name = "domain", nullable = false, unique = true)
  private String domain;

  @Column(name = "plan_tier")
  private PlanTierTenant planTier;

  @Column(name = "logo_url")
  private String logoUrl;

  @Column(name = "contact_email")
  private String contactEmail;

  @Column(name = "contact_phone")
  private String contactPhone;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "settings")
  private String settings;

  @Builder.Default
  @Column(name = "is_active", nullable = false)
  private boolean isActive = true;

  @CreationTimestamp
  @Column(name = "created_at")
  private Instant createdAt;

  @UpdateTimestamp
  @Column(name = "updated_at")
  private Instant updatedAt;

  public void changeActiveStatus(boolean isActive) {
    this.isActive = isActive;
  }

  public void updateProfile(String name, String logoUrl, String contactEmail, String contactPhone) {
    this.name = name;
    this.logoUrl = logoUrl;
    this.contactEmail = contactEmail;
    this.contactPhone = contactPhone;
  }

  @PrePersist
  protected void onCreate() {
    if (this.createdAt == null) this.createdAt = Instant.now();
    if (this.updatedAt == null) this.updatedAt = Instant.now();
  }
  @PreUpdate
  protected void onUpdate() {
    this.updatedAt = Instant.now();
  }
}
