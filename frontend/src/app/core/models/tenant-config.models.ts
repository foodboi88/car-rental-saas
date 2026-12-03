/** Mã lỗi khi lưu bằng phiên bản cũ. */
export const TENANT_CONFIG_STALE_CODE = 'TENANT_CONFIG_STALE';

/** Giới hạn khớp với `UpdateTenantConfigRequestDTO` và cột trong DB. */
export const TENANT_CONFIG_LIMITS = {
  holdTimeoutMax: 2_147_483_647,
  lateHourlyPriceMax: 9_999_999_999.99,
  commissionRateMax: 100,
} as const;

export interface UpdateTenantConfigRequest {
  holdTimeoutMinutes: number;
  lateHourlyPrice: number;
  defaultCommissionRate: number;
  /** Phiên bản đã đọc, dùng cho khóa lạc quan. */
  version: number;
}

export interface TenantConfig extends UpdateTenantConfigRequest {
  updatedAt: string | null;
}
