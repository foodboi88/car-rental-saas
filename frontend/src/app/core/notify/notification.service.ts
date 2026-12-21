import { Injectable, signal } from '@angular/core';

export type ToastKind = 'info' | 'error' | 'success';

export interface Toast {
  id: number;
  message: string;
  kind: ToastKind;
}

export const TOAST_DURATION_MS = 5000;

/**
 * Thông báo ngắn (toast) và cờ "tab lệch ngữ cảnh". Bộ chặn HTTP và các màn hình cùng dùng,
 * `ToastHost` và `AppShell` hiển thị.
 */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private nextId = 1;
  private readonly toastState = signal<Toast[]>([]);
  private readonly tabMismatchState = signal(false);

  readonly toasts = this.toastState.asReadonly();
  /** `true` khi tab này không còn khớp phiên đăng nhập (tab khác đã đổi nhà xe, chi nhánh hoặc tài khoản). */
  readonly tabMismatch = this.tabMismatchState.asReadonly();

  show(message: string, kind: ToastKind = 'info'): void {
    const id = this.nextId++;
    this.toastState.update((toasts) => [...toasts, { id, message, kind }]);
    setTimeout(() => this.dismiss(id), TOAST_DURATION_MS);
  }

  dismiss(id: number): void {
    this.toastState.update((toasts) => toasts.filter((toast) => toast.id !== id));
  }

  raiseTabMismatch(): void {
    this.tabMismatchState.set(true);
  }

  clearTabMismatch(): void {
    this.tabMismatchState.set(false);
  }
}
