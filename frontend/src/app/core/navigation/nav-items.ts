import { SUPER_ADMIN_ROLE, UserInfo } from '../models/auth.models';
import { BRANCH_MANAGE_PERMISSION } from '../models/branch.models';
import { ACCOUNT_MANAGE_PERMISSION, TENANT_ADMIN_ROLE } from '../models/tenant-user.models';
import { IconName } from '../../shared/icon/icon-paths';

export interface NavItem {
  label: string;
  icon: IconName;
  /** Chưa có `path` nghĩa là module chưa làm: hiện mờ kèm nhãn "Sắp có". */
  path?: string;
  /** Mã quyền cần có (lấy từ `permissions` của phiên). Không ghi thì ai cũng thấy. */
  permission?: string;
  superAdminOnly?: boolean;
  /** Chỉ chủ nhà xe thấy. */
  tenantOwnerOnly?: boolean;
  /** Mục của chính tài khoản (không theo quyền nhà xe): Super Admin và người dùng nhà xe đều thấy. */
  everyone?: boolean;
}

/** Thêm module mới: thêm một dòng ở đây và một route con trong `app.routes.ts`. */
export const NAV_ITEMS: readonly NavItem[] = [
  { label: 'Tổng quan', icon: 'home', path: '/home' },
  { label: 'Nhà xe', icon: 'building', path: '/tenants', superAdminOnly: true },
  { label: 'Chi nhánh', icon: 'branch', path: '/branches', permission: BRANCH_MANAGE_PERMISSION },
  { label: 'Người dùng', icon: 'users', path: '/users', permission: ACCOUNT_MANAGE_PERMISSION },
  { label: 'Hồ sơ nhà xe', icon: 'building', path: '/tenant-profile', tenantOwnerOnly: true },
  { label: 'Cấu hình', icon: 'settings', path: '/tenant-config', tenantOwnerOnly: true },
  { label: 'Xe', icon: 'car', permission: 'vehicle:read' },
  { label: 'Khách hàng', icon: 'user', permission: 'booking:read' },
  { label: 'Đơn thuê', icon: 'calendar', permission: 'booking:read' },
  { label: 'Báo cáo', icon: 'chart', permission: 'report:view_revenue' },
  { label: 'Thiết bị đăng nhập', icon: 'device', path: '/sessions', everyone: true },
];

/** Super Admin chỉ thấy mục dành riêng cho họ; người dùng nhà xe thấy mục khớp với quyền được cấp. */
export function visibleNavItems(user: UserInfo | null): NavItem[] {
  if (!user) return [];

  const isSuperAdmin = user.roleCode === SUPER_ADMIN_ROLE;
  const granted = new Set(user.permissions ?? []);
  return NAV_ITEMS.filter((item) => {
    if (item.everyone) return true;
    if (item.superAdminOnly) return isSuperAdmin;
    if (item.tenantOwnerOnly) return user.roleCode === TENANT_ADMIN_ROLE;
    if (!item.permission) return true;
    return !isSuperAdmin && granted.has(item.permission);
  });
}
