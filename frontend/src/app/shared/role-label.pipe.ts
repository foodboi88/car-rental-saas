import { Pipe, PipeTransform } from '@angular/core';

/** Tên vai trò hiển thị trên giao diện. Mã không có ở đây thì dùng tên backend trả về, rồi tới chính mã đó. */
const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  TENANT_ADMIN: 'Chủ nhà xe',
  STAFF: 'Nhân viên',
  SALE: 'Sale',
};

@Pipe({ name: 'roleLabel' })
export class RoleLabelPipe implements PipeTransform {
  transform(code: string | null | undefined, fallback?: string | null): string {
    return (code && ROLE_LABELS[code]) || fallback || code || '';
  }
}
