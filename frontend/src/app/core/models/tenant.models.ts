/** Kiểu dữ liệu khớp với DTO của module nhà xe (`/api/v1/tenants`, chỉ Super Admin). */

export const PLAN_TIERS = ['FREE', 'BASIC', 'PRO', 'ENTERPRISE'] as const;
export type PlanTier = (typeof PLAN_TIERS)[number];

/** `TenantResponseDTO`. */
export interface Tenant {
  id: string;
  name: string;
  domain: string;
  logoUrl: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  planTier: PlanTier;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

/** `TenantAdminSummaryDTO` (lưu ý `fullName` viết hoa chữ N, khác `fullname` của module tài khoản). */
export interface TenantAdmin {
  userId: string;
  fullName: string;
  email: string;
  isActive: boolean;
}

/** `TenantDetailResponseDTO`: trả về từ xem chi tiết, thêm chủ và gỡ chủ. */
export interface TenantDetail {
  tenant: Tenant;
  tenantAdmins: TenantAdmin[];
}

export interface TenantListQuery {
  keyword: string;
  /** `null` là không lọc theo trạng thái. */
  isActive: boolean | null;
  /** Bắt đầu từ 0. */
  page: number;
  size: number;
}

/** `CreateTenantRequestDTO`. Trường tùy chọn để trống thì không gửi. Gói luôn là `FREE`. */
export interface CreateTenantRequest {
  name: string;
  domain: string;
  adminUserIds: string[];
  logoUrl?: string;
  contactEmail?: string;
  contactPhone?: string;
}

/** `UpdateTenantRequestDTO`. Chuỗi rỗng ở trường tùy chọn nghĩa là xóa (backend lưu `null`). Không đổi được domain và gói. */
export interface UpdateTenantRequest {
  name: string;
  logoUrl: string;
  contactEmail: string;
  contactPhone: string;
}

/** Giới hạn độ dài theo DTO backend. */
export const TENANT_LIMITS = {
  text: 255,
  logoUrl: 500,
  phone: 20,
} as const;
