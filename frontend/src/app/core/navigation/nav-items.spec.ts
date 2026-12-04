import { userInfo } from '../testing/auth-fixtures';
import { visibleNavItems } from './nav-items';

const labels = (user: Parameters<typeof visibleNavItems>[0]) => visibleNavItems(user).map((item) => item.label);

describe('visibleNavItems', () => {
  it('should_return_nothing_when_there_is_no_user', () => {
    expect(visibleNavItems(null)).toEqual([]);
  });

  it('should_show_overview_tenant_management_and_devices_to_super_admin', () => {
    expect(labels(userInfo({ roleCode: 'SUPER_ADMIN', permissions: null }))).toEqual([
      'Tổng quan',
      'Nhà xe',
      'Thiết bị đăng nhập',
    ]);
  });

  it('should_link_devices_to_the_sessions_page_for_everyone', () => {
    const item = visibleNavItems(userInfo({ permissions: null })).find((entry) => entry.label === 'Thiết bị đăng nhập');

    expect(item?.path).toBe('/sessions');
  });

  it('should_link_tenant_management_to_the_tenants_page', () => {
    const user = userInfo({ roleCode: 'SUPER_ADMIN', permissions: null });
    const item = visibleNavItems(user).find((entry) => entry.label === 'Nhà xe');

    expect(item?.path).toBe('/tenants');
  });

  it('should_show_tenant_config_to_the_tenant_owner_only', () => {
    expect(labels(userInfo({ roleCode: 'TENANT_ADMIN' }))).toEqual(expect.arrayContaining(['Hồ sơ nhà xe', 'Cấu hình']));
    expect(labels(userInfo({ roleCode: 'STAFF' }))).not.toContain('Cấu hình');
    expect(labels(userInfo({ roleCode: 'STAFF' }))).not.toContain('Hồ sơ nhà xe');
  });

  it('should_hide_tenant_management_from_tenant_users', () => {
    expect(labels(userInfo({ permissions: ['booking:read'] }))).not.toContain('Nhà xe');
  });

  it('should_show_only_items_matching_granted_permissions', () => {
    const user = userInfo({ permissions: ['vehicle:read', 'booking:read'] });

    expect(labels(user)).toEqual(['Tổng quan', 'Xe', 'Khách hàng', 'Đơn thuê', 'Thiết bị đăng nhập']);
  });

  it('should_show_admin_items_when_admin_permissions_are_granted', () => {
    const user = userInfo({ permissions: ['branch:manage', 'account:manage', 'report:view_revenue'] });

    expect(labels(user)).toEqual(['Tổng quan', 'Chi nhánh', 'Người dùng', 'Báo cáo', 'Thiết bị đăng nhập']);
    expect(visibleNavItems(user).find((item) => item.permission === 'branch:manage')?.path).toBe('/branches');
    expect(visibleNavItems(user).find((item) => item.permission === 'account:manage')?.path).toBe('/users');
  });

  it('should_show_only_overview_and_devices_when_permissions_are_null_for_a_tenant_user', () => {
    expect(labels(userInfo({ permissions: null }))).toEqual(['Tổng quan', 'Thiết bị đăng nhập']);
  });
});
