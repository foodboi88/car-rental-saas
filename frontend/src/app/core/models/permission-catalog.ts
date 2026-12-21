/**
 * Tên và mô tả quyền theo dữ liệu seed V2 (bảng `permissions`). Backend chỉ trả mã quyền trong phiên và
 * chưa có API danh mục quyền, nên thêm quyền mới ở backend thì bổ sung một dòng ở đây.
 */
const PERMISSION_CATALOG: { group: string; code: string; name: string; description: string }[] = [
  { group: 'Đơn thuê', code: 'booking:read', name: 'Xem đơn đặt xe', description: 'Xem danh sách và chi tiết đơn đặt xe trong phạm vi cho phép' },
  { group: 'Đơn thuê', code: 'booking:create', name: 'Tạo đơn đặt xe', description: 'Tạo mới đơn đặt xe giữ chỗ tạm' },
  { group: 'Đơn thuê', code: 'booking:confirm_deposit', name: 'Xác nhận đặt cọc', description: 'Xác nhận đã nhận tiền cọc, chuyển đơn sang đã chốt' },
  { group: 'Đơn thuê', code: 'booking:handover', name: 'Bàn giao xe', description: 'Làm thủ tục bàn giao xe và chụp ảnh hiện trạng' },
  { group: 'Đơn thuê', code: 'booking:return', name: 'Nhận lại xe', description: 'Làm thủ tục nhận lại xe và quyết toán phạt trễ giờ' },
  { group: 'Đơn thuê', code: 'booking:cancel', name: 'Hủy đơn đặt xe', description: 'Hủy đơn đặt xe' },
  { group: 'Xe', code: 'vehicle:read', name: 'Xem thông tin xe', description: 'Xem danh sách và thông tin chi tiết xe' },
  { group: 'Xe', code: 'vehicle:manage', name: 'Quản lý đội xe', description: 'Thêm, sửa, ngưng khai thác xe' },
  { group: 'Chi nhánh', code: 'branch:manage', name: 'Quản lý chi nhánh', description: 'Thêm, sửa cấu hình chi nhánh và bãi xe' },
  { group: 'Nhân sự', code: 'account:manage', name: 'Quản lý nhân sự', description: 'Tạo tài khoản và phân quyền nhân viên' },
  { group: 'Báo cáo', code: 'report:view_revenue', name: 'Xem báo cáo doanh thu', description: 'Xem thống kê doanh thu và chỉ số kinh doanh' },
];

export interface PermissionGroup {
  group: string;
  items: { code: string; name: string; description: string }[];
}

const OTHER_GROUP = 'Khác';

/** Nhóm các quyền của phiên theo chức năng, giữ thứ tự của danh mục; mã lạ vào nhóm "Khác". */
export function groupPermissions(codes: readonly string[]): PermissionGroup[] {
  const granted = new Set(codes);
  const known = PERMISSION_CATALOG.filter((entry) => granted.has(entry.code));
  const unknown = codes
    .filter((code) => !PERMISSION_CATALOG.some((entry) => entry.code === code))
    .map((code) => ({ group: OTHER_GROUP, code, name: code, description: 'Chưa có mô tả' }));

  const groups: PermissionGroup[] = [];
  for (const { group, ...item } of [...known, ...unknown]) {
    const existing = groups.find((entry) => entry.group === group);
    if (existing) existing.items.push(item);
    else groups.push({ group, items: [item] });
  }
  return groups;
}
