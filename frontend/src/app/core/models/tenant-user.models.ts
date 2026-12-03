import { BranchSummary } from './auth.models';

export const ACCOUNT_MANAGE_PERMISSION = 'account:manage';
export const TENANT_ADMIN_ROLE = 'TENANT_ADMIN';
/** Câu chung backend trả cho `ERR_400` không kèm lý do. */
export const GENERIC_BAD_REQUEST = 'Dữ liệu yêu cầu không hợp lệ';

export interface TenantUserSummary {
  id: string;
  fullname: string;
  phone: string | null;
  roleName: string | null;
  roleCode: string | null;
  isActive: boolean;
  assignedBranchCount: number;
}

export interface TenantUserDetail {
  id: string;
  fullname: string;
  email: string;
  phone: string | null;
  isActive: boolean;
  role: { id: string; name: string; code: string };
  assignedBranches: BranchSummary[];
  joinedAt: string | null;
  lastLoginAt: string | null;
  /** Backend đặt tên `avatarURL` trong phản hồi nhưng nhận `avatarUrl` khi lưu. */
  avatarURL?: string | null;
  /** Dùng cho khóa lạc quan khi sửa. */
  version: number;
}

/** Vai trò gán được cho nhân viên (`GET /api/v1/roles`, không gồm chủ nhà xe). */
export interface AssignableRole {
  id: string;
  code: string;
  name: string;
}

/** `CreateUserRequestDTO`: lưu ý `fullName` viết hoa chữ N, khác khi sửa. */
export interface CreateStaffRequest {
  email: string;
  password: string;
  fullName: string;
  phone: string | null;
  roleId: string;
  branchIds: string[];
}

/** `UpdateUserRequestDTO`: thay toàn bộ phân công chi nhánh bằng `branchIds`. */
export interface UpdateStaffRequest {
  fullname: string;
  phone: string | null;
  avatarUrl: string | null;
  roleId: string;
  branchIds: string[];
  isActive: boolean;
  version: number;
}

export interface TenantUserQuery {
  page: number;
  size: number;
  keyword: string;
  isActive: boolean | null;
}
