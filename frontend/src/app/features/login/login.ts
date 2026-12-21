import { Component, computed, inject, isDevMode, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';

import { toApiError } from '../../core/auth/api-error';
import { nextRouteFor } from '../../core/auth/auth-routing';
import { AuthService } from '../../core/auth/auth.service';
import { LogoutReason } from '../../core/models/auth.models';
import { Icon } from '../../shared/icon/icon';
import { ThemeToggle } from '../../shared/theme-toggle/theme-toggle';

/** Giá trị được Angular CLI cung cấp theo cấu hình build. */
declare const CAR_RENTAL_DEMO_PASSWORD: string | null;

interface DemoAccount {
  label: string;
  email: string;
}

/** Tài khoản mẫu của seed V2 và dữ liệu thử trong README. */
const DEMO_ACCOUNTS: DemoAccount[] = [
  { label: 'Super Admin', email: 'superadmin@carrental.vn' },
  { label: 'Chủ 2 nhà xe', email: 'admin@rentcarhanoi.vn' },
  { label: 'Nhân viên', email: 'staff@rentcarhanoi.vn' },
  { label: 'Cộng tác viên', email: 'sale@rentcarhanoi.vn' },
  { label: 'Nhân viên 2 nhà xe', email: 'hai.nha.xe@carrental.vn' },
  { label: 'Tài khoản bị khóa', email: 'khoa@rentcarhanoi.vn' },
  { label: 'Chưa có nhà xe', email: 'chua.co.nha.xe@carrental.vn' },
];

/** Thông báo trên màn đăng nhập theo lý do bị đưa về (tham số `reason`). */
export const LOGOUT_REASON_MESSAGES: Record<LogoutReason, string> = {
  expired: 'Phiên làm việc đã hết hạn. Vui lòng đăng nhập lại.',
  revoked: 'Phiên đăng nhập trên thiết bị này đã bị thu hồi hoặc hết hạn. Vui lòng đăng nhập lại.',
  locked: 'Tài khoản đã bị khóa. Hãy liên hệ quản trị viên.',
  'tenant-lost': 'Bạn không còn quyền ở nhà xe đang chọn. Vui lòng đăng nhập lại.',
  'branch-lost': 'Bạn không còn quyền ở chi nhánh đang chọn. Vui lòng đăng nhập lại.',
};

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, Icon, ThemeToggle],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  private readonly formBuilder = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly form = this.formBuilder.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  readonly submitting = signal(false);
  readonly showPassword = signal(false);
  readonly errorMessage = signal<string | null>(null);
  private readonly serverFieldErrors = signal<Record<string, string>>({});

  // Dev server đang chạy có thể chưa nạp cấu hình mới trong angular.json.
  protected readonly demoPassword = typeof CAR_RENTAL_DEMO_PASSWORD === 'string' ? CAR_RENTAL_DEMO_PASSWORD : '';
  readonly demoAccounts = isDevMode() ? DEMO_ACCOUNTS : [];
  readonly notice = computed(() => {
    const reason = this.route.snapshot.queryParamMap.get('reason') ?? this.auth.restoreFailure();
    return reason && reason in LOGOUT_REASON_MESSAGES ? LOGOUT_REASON_MESSAGES[reason as LogoutReason] : null;
  });

  fillAccount(account: DemoAccount): void {
    this.form.patchValue({ email: account.email, password: this.demoPassword });
    this.serverFieldErrors.set({});
    this.errorMessage.set(null);
  }

  emailError(): string | null {
    return this.fieldError('email', 'Vui lòng nhập email', 'Email không đúng định dạng');
  }

  passwordError(): string | null {
    return this.fieldError('password', 'Vui lòng nhập mật khẩu');
  }

  submit(): void {
    this.errorMessage.set(null);
    this.serverFieldErrors.set({});
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { email, password } = this.form.getRawValue();
    this.submitting.set(true);
    this.auth.login(email.trim(), password).pipe(finalize(() => this.submitting.set(false))).subscribe({
      next: () => void this.router.navigateByUrl(nextRouteFor(this.auth.session())),
      error: (error: unknown) => {
        const apiError = toApiError(error);
        this.serverFieldErrors.set(apiError.fields);
        // Lỗi theo ô đã hiện cạnh ô nhập, chỉ hiện thông báo chung khi không có lỗi theo ô.
        this.errorMessage.set(Object.keys(apiError.fields).length ? null : apiError.message);
      },
    });
  }

  private fieldError(name: 'email' | 'password', requiredMessage: string, invalidMessage?: string): string | null {
    const control = this.form.controls[name];
    if (control.touched && control.hasError('required')) return requiredMessage;
    if (control.touched && invalidMessage && control.invalid) return invalidMessage;
    return this.serverFieldErrors()[name] ?? null;
  }
}
