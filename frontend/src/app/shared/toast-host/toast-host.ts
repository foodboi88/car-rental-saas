import { Component, inject } from '@angular/core';

import { NotificationService } from '../../core/notify/notification.service';
import { Icon } from '../icon/icon';

/** Vùng hiện toast ở góc dưới màn hình. Đặt một lần trong `App`. */
@Component({
  selector: 'app-toast-host',
  imports: [Icon],
  template: `
    <div class="toast-stack" aria-live="polite">
      @for (toast of notifications.toasts(); track toast.id) {
        <div [class]="'toast toast-' + toast.kind" [attr.role]="toast.kind === 'error' ? 'alert' : 'status'">
          <span class="toast-text">{{ toast.message }}</span>
          <button type="button" class="toast-close" aria-label="Đóng thông báo" (click)="notifications.dismiss(toast.id)">
            <app-icon name="close" />
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    .toast-stack {
      position: fixed;
      z-index: 50;
      left: max(16px, env(safe-area-inset-left));
      right: max(16px, env(safe-area-inset-right));
      bottom: max(16px, env(safe-area-inset-bottom));
      display: flex;
      flex-direction: column;
      gap: 8px;
      pointer-events: none;
    }
    .toast {
      pointer-events: auto;
      display: flex;
      align-items: center;
      gap: 8px;
      min-height: 44px;
      padding: 8px 8px 8px 14px;
      border-radius: var(--radius);
      background: var(--card);
      color: var(--text);
      border: 1px solid var(--line);
      box-shadow: var(--shadow);
      font-size: 0.9375rem;
    }
    .toast-error {
      border-color: var(--danger);
      color: var(--danger);
    }
    .toast-success {
      border-color: var(--ok);
      color: var(--ok);
    }
    .toast-text {
      flex: 1;
    }
    .toast-close {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 36px;
      height: 36px;
      border: 0;
      border-radius: 8px;
      background: transparent;
      color: inherit;
      cursor: pointer;
    }
    @media (min-width: 640px) {
      .toast-stack {
        left: auto;
        width: 380px;
      }
    }
  `,
})
export class ToastHost {
  protected readonly notifications = inject(NotificationService);
}
