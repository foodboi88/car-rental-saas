import { DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { ApiError, toApiError } from '../../../core/auth/api-error';
import { GENERIC_BAD_REQUEST, TenantUserDetail } from '../../../core/models/tenant-user.models';
import { NotificationService } from '../../../core/notify/notification.service';
import { Icon } from '../../../shared/icon/icon';
import { TenantUserService } from '../tenant-user.service';
import { RoleLabelPipe } from '../../../shared/role-label.pipe';

@Component({
  selector: 'app-user-detail',
  imports: [DatePipe, RouterLink, Icon, RoleLabelPipe],
  templateUrl: './user-detail.html',
  styleUrl: './user-detail.css',
})
export class UserDetail {
  private readonly users = inject(TenantUserService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly userId = inject(ActivatedRoute).snapshot.paramMap.get('userId')!;

  readonly detail = signal<TenantUserDetail | null>(null);
  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly notFound = signal(false);
  /** Đang chờ người dùng xác nhận khóa hoặc mở khóa. */
  readonly confirmingStatus = signal(false);
  readonly changingStatus = signal(false);
  readonly statusError = signal<string | null>(null);

  constructor() {
    this.load();
  }

  askStatusChange(): void {
    this.statusError.set(null);
    this.confirmingStatus.set(true);
  }

  cancelStatusChange(): void {
    this.confirmingStatus.set(false);
  }

  confirmStatusChange(): void {
    const user = this.detail();
    if (!user || this.changingStatus()) return;
    const isActive = !user.isActive;
    this.changingStatus.set(true);

    this.users.setStatus(user.id, isActive).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.detail.set({ ...user, isActive });
        this.finishStatusChange();
        this.notifications.show(isActive ? 'Đã mở khóa tài khoản.' : 'Đã khóa tài khoản.', 'success');
      },
      error: (error: unknown) => {
        this.statusError.set(statusErrorMessage(toApiError(error)));
        this.finishStatusChange();
      },
    });
  }

  private finishStatusChange(): void {
    this.changingStatus.set(false);
    this.confirmingStatus.set(false);
  }

  load(): void {
    if (this.loading()) return;
    this.loading.set(true);
    this.errorMessage.set(null);
    this.notFound.set(false);

    this.users.get(this.userId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (user) => {
        this.detail.set(user);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        const apiError = toApiError(error);
        this.notFound.set(apiError.status === 404);
        this.errorMessage.set(apiError.message);
        this.loading.set(false);
      },
    });
  }
}

function statusErrorMessage(error: ApiError): string {
  if (error.message === GENERIC_BAD_REQUEST) {
    return 'Không đổi được trạng thái. Người này có thể đang thuộc nhiều nhà xe nên không khóa được ở đây.';
  }
  return error.message;
}
