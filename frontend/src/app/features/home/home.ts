import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

import { toApiError } from '../../core/auth/api-error';
import { AuthErrorHandler } from '../../core/auth/auth-error-handler';
import { resolveAuthErrorAction } from '../../core/auth/auth-error-policy';
import { nextRouteFor } from '../../core/auth/auth-routing';
import { AuthService } from '../../core/auth/auth.service';
import { groupPermissions } from '../../core/models/permission-catalog';
import { NotificationService } from '../../core/notify/notification.service';
import { Icon } from '../../shared/icon/icon';
import { RoleLabelPipe } from '../../shared/role-label.pipe';

const CLOCK_TICK_MS = 1000;

@Component({
  selector: 'app-home',
  imports: [Icon, RoleLabelPipe],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);
  private readonly authErrors = inject(AuthErrorHandler);

  readonly user = this.auth.user;
  readonly isSuperAdmin = this.auth.isSuperAdmin;

  readonly refreshing = signal(false);
  readonly errorMessage = signal<string | null>(null);
  private readonly now = signal(Date.now());

  readonly activeBranch = computed(() => {
    const user = this.user();
    return user?.assignedBranches?.find((branch) => branch.branchId === user.activeBranchId) ?? null;
  });
  readonly permissions = computed(() => this.user()?.permissions ?? []);
  readonly permissionGroups = computed(() => groupPermissions(this.permissions()));

  /** Thời gian còn lại của access token, dạng mm:ss. */
  readonly tokenCountdown = computed(() => {
    const expiresAt = this.auth.session()?.expiresAt ?? 0;
    const remainingSeconds = Math.max(0, Math.floor((expiresAt - this.now()) / 1000));
    const minutes = String(Math.floor(remainingSeconds / 60)).padStart(2, '0');
    const seconds = String(remainingSeconds % 60).padStart(2, '0');
    return `${minutes}:${seconds}`;
  });

  constructor() {
    const timer = setInterval(() => this.now.set(Date.now()), CLOCK_TICK_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  refreshToken(): void {
    const startedAt = this.auth.authGeneration();
    this.errorMessage.set(null);
    this.refreshing.set(true);
    this.auth.refresh().subscribe({
      next: (result) => {
        // Super Admin vẫn ở lại trang chủ (đường dẫn không đổi), nên phải tự tắt trạng thái chờ.
        this.refreshing.set(false);
        if (result.contextChanged) {
          this.notifications.raiseTabMismatch();
          return;
        }
        if (!result.discarded) void this.router.navigateByUrl(nextRouteFor(this.auth.session()));
      },
      error: (error: unknown) => {
        this.refreshing.set(false);
        if (startedAt !== this.auth.authGeneration()) return;
        const status = error instanceof HttpErrorResponse ? error.status : -1;
        const action = resolveAuthErrorAction(status, toApiError(error).code, 'refresh');
        if (action.kind === 'pass-through') {
          this.errorMessage.set(toApiError(error).message);
          return;
        }
        this.authErrors.handle(action, error);
      },
    });
  }
}
