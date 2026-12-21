import { DatePipe, Location } from '@angular/common';
import { Component, ElementRef, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Observable, map } from 'rxjs';

import { toApiError } from '../../../core/auth/api-error';
import { TenantAdmin, TenantDetail as TenantDetailData } from '../../../core/models/tenant.models';
import { SuperAdminUser } from '../../../core/models/user.models';
import { Icon } from '../../../shared/icon/icon';
import { TenantService } from '../tenant.service';
import { UserPicker } from '../user-picker/user-picker';

const NOT_FOUND_CODE = 'TENANT_NOT_FOUND';
/** Lỗi thêm/gỡ chủ cho thấy dữ liệu trên màn đã cũ (người khác vừa thay đổi): báo rồi tải lại chi tiết. */
const STALE_ADMIN_CODES = new Set([
  'TENANT_ADMIN_ALREADY_ASSIGNED',
  'TENANT_ADMIN_NOT_ASSIGNED',
  'TENANT_LAST_ADMIN_CANNOT_BE_REMOVED',
]);

/** Hành động cần người dùng xác nhận trước khi gọi backend. */
type PendingAction =
  | { kind: 'lock' }
  | { kind: 'unlock' }
  | { kind: 'add-admin'; user: SuperAdminUser }
  | { kind: 'remove-admin'; admin: TenantAdmin };

@Component({
  selector: 'app-tenant-detail',
  imports: [DatePipe, RouterLink, Icon, UserPicker],
  templateUrl: './tenant-detail.html',
  styleUrl: './tenant-detail.css',
})
export class TenantDetail {
  private readonly tenants = inject(TenantService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly tenantId = inject(ActivatedRoute).snapshot.paramMap.get('tenantId')!;

  readonly detail = signal<TenantDetailData | null>(null);
  readonly tenant = computed(() => this.detail()?.tenant ?? null);
  readonly admins = computed(() => this.detail()?.tenantAdmins ?? []);
  readonly adminIds = computed(() => this.admins().map((admin) => admin.userId));
  /** Backend chặn gỡ chủ cuối cùng; giao diện tắt nút từ trước. */
  readonly canRemoveAdmin = computed(() => this.admins().length > 1);

  readonly loading = signal(true);
  readonly notFound = signal(false);
  readonly busy = signal(false);
  readonly pending = signal<PendingAction | null>(null);
  readonly showPicker = signal(false);
  readonly errorMessage = signal<string | null>(null);
  /** Thông báo từ màn trước (vừa tạo, vừa sửa) hoặc từ thao tác vừa làm xong. */
  readonly notice = signal<string | null>((inject(Location).getState() as { notice?: string } | null)?.notice ?? null);

  constructor() {
    this.load();
  }

  ask(action: PendingAction): void {
    this.pending.set(action);
    this.notice.set(null);
    this.errorMessage.set(null);
    // Hộp xác nhận nằm đầu trang, còn nút bấm có thể ở cuối: cuộn tới để không bị khuất.
    setTimeout(() => this.host.nativeElement.querySelector('.confirm')?.scrollIntoView?.({ block: 'nearest' }));
  }

  cancel(): void {
    this.pending.set(null);
  }

  togglePicker(): void {
    this.showPicker.update((open) => !open);
  }

  /** Chọn xong một tài khoản thì hỏi xác nhận trước khi gán làm chủ. */
  onPicked(user: SuperAdminUser): void {
    this.ask({ kind: 'add-admin', user });
  }

  confirm(): void {
    const action = this.pending();
    if (!action || this.busy()) return;

    this.busy.set(true);
    this.errorMessage.set(null);
    this.requestFor(action).subscribe({
      next: (detail) => {
        this.busy.set(false);
        this.pending.set(null);
        this.detail.set(detail);
        if (action.kind === 'add-admin') this.showPicker.set(false);
        this.notice.set(noticeFor(action));
      },
      error: (error: unknown) => {
        const apiError = toApiError(error);
        this.busy.set(false);
        this.pending.set(null);
        this.errorMessage.set(apiError.message);
        if (STALE_ADMIN_CODES.has(apiError.code)) this.load();
      },
    });
  }

  private requestFor(action: PendingAction): Observable<TenantDetailData> {
    switch (action.kind) {
      case 'lock':
      case 'unlock':
        // Đổi trạng thái chỉ trả hồ sơ nhà xe; giữ nguyên danh sách chủ đang có.
        return this.tenants
          .setActive(this.tenantId, action.kind === 'unlock')
          .pipe(map((tenant) => ({ tenant, tenantAdmins: this.admins() })));
      case 'add-admin':
        return this.tenants.addAdmin(this.tenantId, action.user.id);
      case 'remove-admin':
        return this.tenants.removeAdmin(this.tenantId, action.admin.userId);
    }
  }

  retry(): void {
    this.errorMessage.set(null);
    this.loading.set(true);
    this.load();
  }

  private load(): void {
    this.tenants.get(this.tenantId).subscribe({
      next: (detail) => {
        this.detail.set(detail);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        const apiError = toApiError(error);
        this.loading.set(false);
        if (apiError.code === NOT_FOUND_CODE) {
          this.notFound.set(true);
          return;
        }
        this.errorMessage.set(apiError.message);
      },
    });
  }
}

function noticeFor(action: PendingAction): string {
  switch (action.kind) {
    case 'lock':
      return 'Đã khóa nhà xe.';
    case 'unlock':
      return 'Đã mở khóa nhà xe.';
    case 'add-admin':
      return `Đã gán ${action.user.fullname} (${action.user.email}) làm chủ nhà xe.`;
    case 'remove-admin':
      return `Đã gỡ ${action.admin.fullName} khỏi danh sách chủ nhà xe.`;
  }
}
