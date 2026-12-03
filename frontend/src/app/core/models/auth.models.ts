/** Kiểu dữ liệu khớp với DTO của backend (`/api/v1/auth`). */

// Giữ đường import cũ cho tới khi các module chuyển sang `api.models.ts` (plan T19).
export type { ApiFailure, ApiSuccess } from './api.models';

export interface BranchSummary {
  branchId: string;
  branchName: string;
  address: string | null;
}

export interface TenantSummary {
  tenantId: string;
  tenantName: string;
  domain: string;
  role: string;
  isActive: boolean;
}

export interface UserInfo {
  id: string;
  email: string;
  fullname: string;
  phone: string | null;
  tenantId: string | null;
  tenantName: string | null;
  roleCode: string | null;
  /** Backend trả null với Super Admin và với token chưa chọn nhà xe. */
  permissions: string[] | null;
  activeBranchId: string | null;
  assignedBranches: BranchSummary[] | null;
}

/** `data` của login, refresh-token, select-tenant, switch-branch. */
export interface AuthPayload {
  accessToken: string;
  /** Thời hạn access token, tính bằng giây. */
  expiresIn: number;
  user: UserInfo;
  /** Có thể `null`, ví dụ sau `select-tenant`. */
  availableTenants: TenantSummary[] | null;
}

/** Phần phiên mà giao diện được phép đọc. Access token cố ý không nằm ở đây. */
export interface AuthSession {
  user: UserInfo;
  availableTenants: TenantSummary[];
  /** Thời điểm access token hết hạn (ms từ epoch). */
  expiresAt: number;
}

/**
 * Người dùng, nhà xe, chi nhánh mà **tab này** đang làm việc. Cookie refresh dùng chung giữa các tab,
 * nên kết quả refresh có thể mang ngữ cảnh của tab khác; so với giá trị này để phát hiện lệch.
 */
export interface TabContext {
  userId: string;
  tenantId: string | null;
  branchId: string | null;
}

/** Kết quả của `AuthService.refresh()`. */
export interface RefreshResult {
  payload: AuthPayload;
  /** `true` khi người dùng, nhà xe hoặc chi nhánh trong token mới khác ngữ cảnh của tab. Khi đó phiên của tab không đổi. */
  contextChanged: boolean;
  /** `true` khi tab đã tự đổi phiên (đăng nhập, chọn nhà xe/chi nhánh) trong lúc chờ: kết quả bị bỏ, không gửi lại request cũ. */
  discarded: boolean;
}

/** Một thiết bị đang đăng nhập (`UserSessionResponseDTO`). */
export interface UserSession {
  id: string;
  deviceName: string | null;
  ipAddress: string | null;
  lastActiveAt: string;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export const SUPER_ADMIN_ROLE = 'SUPER_ADMIN';

/** Mã lỗi auth mà frontend phải xử lý (Hình 6 của tài liệu luồng auth, khớp `ErrorCode.java`). */
export const AUTH_ERROR_CODES = {
  tokenExpired: 'AUTH_TOKEN_EXPIRED',
  sessionRevoked: 'AUTH_SESSION_REVOKED',
  accountLocked: 'AUTH_ACCOUNT_LOCKED',
  unauthorized: 'AUTH_UNAUTHORIZED',
  tenantAccessDenied: 'TENANT_ACCESS_DENIED',
  branchAccessDenied: 'BRANCH_ACCESS_DENIED',
  forbidden: 'AUTH_FORBIDDEN',
  tenantContextMismatch: 'TENANT_CONTEXT_MISMATCH',
} as const;

/** Mã lỗi cục bộ khi frontend tự chặn request vì tab đang lệch ngữ cảnh. */
export const TAB_CONTEXT_MISMATCH = 'TAB_CONTEXT_MISMATCH';

/** Lý do đưa người dùng về màn đăng nhập (tham số `reason` trên URL). */
export type LogoutReason = 'expired' | 'revoked' | 'locked' | 'tenant-lost' | 'branch-lost';
