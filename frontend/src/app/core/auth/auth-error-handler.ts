import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';

import { NotificationService } from '../notify/notification.service';
import { toApiError } from './api-error';
import { AuthErrorAction } from './auth-error-policy';
import { ROUTES } from './auth-routing';
import { AuthService } from './auth.service';

/** Thực hiện hành động mà `resolveAuthErrorAction` chọn. Dùng chung cho bộ chặn HTTP và các nút làm mới phiên. */
@Injectable({ providedIn: 'root' })
export class AuthErrorHandler {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);

  handle(action: AuthErrorAction, error: unknown): void {
    switch (action.kind) {
      case 'logout':
        this.auth.clearSession();
        void this.router.navigate([ROUTES.login], { queryParams: { reason: action.reason } });
        return;
      case 'select-tenant':
        this.notifications.show(toApiError(error).message, 'error');
        void this.router.navigateByUrl(ROUTES.selectTenant);
        return;
      case 'select-branch':
        this.notifications.show(toApiError(error).message, 'error');
        void this.router.navigateByUrl(ROUTES.selectBranch);
        return;
      case 'forbidden-toast':
        this.notifications.show(toApiError(error).message, 'error');
        return;
      case 'tab-mismatch':
        this.notifications.raiseTabMismatch();
        return;
      case 'refresh-and-retry':
      case 'pass-through':
        return;
    }
  }
}
