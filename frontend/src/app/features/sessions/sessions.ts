import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';

import { toApiError } from '../../core/auth/api-error';
import { SessionService } from '../../core/auth/session.service';
import { UserSession } from '../../core/models/auth.models';
import { NotificationService } from '../../core/notify/notification.service';
import { Icon } from '../../shared/icon/icon';
import { BrowserIcon } from './browser-icon';
import { deviceInfo } from './device-info';

/** Số thẻ giả hiện trong lúc tải (tài khoản có tối đa 5 phiên). */
const SKELETON_ROWS = [1, 2, 3];

/** Trang "Thiết bị đăng nhập": xem các phiên đang hoạt động và thu hồi thiết bị khác. */
@Component({
  selector: 'app-sessions',
  imports: [BrowserIcon, DatePipe, Icon],
  templateUrl: './sessions.html',
  styleUrl: './sessions.css',
})
export class Sessions {
  private readonly sessionService = inject(SessionService);
  private readonly notifications = inject(NotificationService);

  protected readonly skeletonRows = SKELETON_ROWS;
  protected readonly deviceInfo = deviceInfo;

  readonly sessions = signal<UserSession[] | null>(null);
  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  /** Thiết bị đang chờ xác nhận thu hồi. */
  readonly confirmingId = signal<string | null>(null);
  readonly confirmingOthers = signal(false);
  readonly busy = signal(false);

  readonly otherCount = computed(() => (this.sessions() ?? []).filter((session) => !session.isCurrent).length);

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.errorMessage.set(null);
    this.sessionService.list().subscribe({
      next: (sessions) => {
        // Thiết bị này lên đầu, còn lại theo lần hoạt động gần nhất.
        const sorted = [...sessions].sort(
          (a, b) => Number(b.isCurrent) - Number(a.isCurrent) || b.lastActiveAt.localeCompare(a.lastActiveAt),
        );
        this.sessions.set(sorted);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.errorMessage.set(toApiError(error).message);
      },
    });
  }

  askRevoke(session: UserSession): void {
    this.confirmingOthers.set(false);
    this.confirmingId.set(session.id);
  }

  cancel(): void {
    this.confirmingId.set(null);
    this.confirmingOthers.set(false);
  }

  revoke(session: UserSession): void {
    this.busy.set(true);
    this.sessionService.revoke(session.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.confirmingId.set(null);
        this.notifications.show(`Đã thu hồi ${session.deviceName || 'thiết bị'}.`, 'success');
        this.load();
      },
      error: (error: unknown) => {
        this.busy.set(false);
        this.confirmingId.set(null);
        this.notifications.show(toApiError(error).message, 'error');
      },
    });
  }

  askRevokeOthers(): void {
    this.confirmingId.set(null);
    this.confirmingOthers.set(true);
  }

  revokeOthers(): void {
    this.busy.set(true);
    this.sessionService.revokeOthers().subscribe({
      next: (count) => {
        this.busy.set(false);
        this.confirmingOthers.set(false);
        this.notifications.show(`Đã đăng xuất ${count} thiết bị khác.`, 'success');
        this.load();
      },
      error: (error: unknown) => {
        this.busy.set(false);
        this.confirmingOthers.set(false);
        this.notifications.show(toApiError(error).message, 'error');
      },
    });
  }
}
