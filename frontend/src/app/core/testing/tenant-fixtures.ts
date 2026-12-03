import { PageResponse } from '../models/api.models';
import { Tenant, TenantAdmin, TenantDetail } from '../models/tenant.models';
import { SuperAdminUser } from '../models/user.models';

export function tenant(overrides: Partial<Tenant> = {}): Tenant {
  return {
    id: 'tenant-1',
    name: 'Bình An Car',
    domain: 'binhan-car.vn',
    planTier: 'FREE',
    logoUrl: null,
    contactEmail: 'lienhe@binhan.vn',
    contactPhone: null,
    isActive: true,
    createdAt: '2026-12-03T03:00:00Z',
    updatedAt: '2026-12-03T03:00:00Z',
    ...overrides,
  };
}

export function tenantPage(items: Tenant[], overrides: Partial<PageResponse<Tenant>> = {}): PageResponse<Tenant> {
  return {
    items,
    pageNumber: 0,
    pageSize: 10,
    totalElements: items.length,
    totalPages: items.length ? 1 : 0,
    isLast: true,
    ...overrides,
  };
}

export function tenantAdmin(overrides: Partial<TenantAdmin> = {}): TenantAdmin {
  return {
    userId: 'user-1',
    email: 'chu1@binhan.vn',
    fullName: 'Nguyễn Văn Bình',
    isActive: true,
    ...overrides,
  };
}

export function tenantDetail(overrides: Partial<Tenant> = {}, admins: TenantAdmin[] = [tenantAdmin()]): TenantDetail {
  return { tenant: tenant(overrides), tenantAdmins: admins };
}

export function superAdminUser(overrides: Partial<SuperAdminUser> = {}): SuperAdminUser {
  return {
    id: 'user-9',
    email: 'chu.moi@binhan.vn',
    fullname: 'Trần Thị Chủ Mới',
    phone: '0912345678',
    avatarUrl: null,
    createdAt: '2026-12-03T03:00:00Z',
    ...overrides,
  };
}

/** `Page` gốc của Spring, đúng cấu trúc `GET /api/v1/super-admin/users` trả về. */
export function springUserPage(content: SuperAdminUser[], overrides: { number?: number; totalPages?: number; last?: boolean } = {}) {
  return {
    content,
    number: overrides.number ?? 0,
    size: 10,
    totalElements: content.length,
    totalPages: overrides.totalPages ?? 1,
    last: overrides.last ?? true,
  };
}

/** Bọc `data` đúng cấu trúc `ApiResponse` của backend. */
export function apiOk<T>(data: T, message = 'ok') {
  return { success: true, data, message, timestamp: '2026-12-03T00:00:00Z' };
}
