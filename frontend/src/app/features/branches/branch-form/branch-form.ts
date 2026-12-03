import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { toApiError } from '../../../core/auth/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { CreateBranchRequest, branchQuotaHint } from '../../../core/models/branch.models';
import { NotificationService } from '../../../core/notify/notification.service';
import { trimmedPattern } from '../../../core/validators';
import { BranchService } from '../branch.service';

type BranchField = keyof CreateBranchRequest;
const PHONE_PATTERN = /^(0|\+84)[0-9]{8,10}$/;

@Component({
  selector: 'app-branch-form',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './branch-form.html',
})
export class BranchForm {
  private readonly branches = inject(BranchService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private version: number | null = null;

  readonly branchId = inject(ActivatedRoute).snapshot.paramMap.get('branchId');
  readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(255)]],
    address: ['', Validators.maxLength(500)],
    phone: ['', trimmedPattern(PHONE_PATTERN)],
    email: ['', [Validators.email, Validators.maxLength(255)]],
  });

  readonly loading = signal(false);
  readonly loadFailed = signal(false);
  readonly saving = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly stale = signal(false);
  readonly confirmReload = signal(false);
  private readonly serverFields = signal<Record<string, string>>({});

  constructor() {
    if (this.branchId) this.load();
  }

  load(): void {
    if (!this.branchId || this.loading() || this.saving()) return;
    this.loading.set(true);
    this.confirmReload.set(false);
    this.errorMessage.set(null);

    this.branches.get(this.branchId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (branch) => {
        this.form.reset({
          name: branch.name,
          address: branch.address ?? '',
          phone: branch.phone ?? '',
          email: branch.email ?? '',
        });
        this.version = branch.version;
        this.serverFields.set({});
        this.loadFailed.set(false);
        this.stale.set(false);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loadFailed.set(this.version === null);
        this.errorMessage.set(toApiError(error).message);
        this.loading.set(false);
      },
    });
  }

  fieldError(field: BranchField): string | null {
    const control = this.form.controls[field];
    if (control.touched && control.invalid) {
      if (control.hasError('maxlength')) return `Tối đa ${control.getError('maxlength').requiredLength} ký tự.`;
      if (field === 'name') return 'Vui lòng nhập tên chi nhánh.';
      if (field === 'phone') return 'Số điện thoại chi nhánh không hợp lệ.';
      if (field === 'email') return 'Email chi nhánh không đúng định dạng.';
    }
    return this.serverFields()[field] ?? null;
  }

  clearFieldError(field: BranchField): void {
    this.serverFields.update((fields) => ({ ...fields, [field]: '' }));
  }

  submit(): void {
    if (this.loading() || this.saving() || this.loadFailed() || this.stale()) return;
    this.errorMessage.set(null);
    this.serverFields.set({});
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const body: CreateBranchRequest = {
      name: value.name.trim(),
      address: value.address.trim() || null,
      phone: value.phone.trim() || null,
      email: value.email.trim() || null,
    };

    const { branchId, version } = this;
    if (branchId && version === null) return;
    const startedAt = this.auth.authGeneration();
    const save$ = branchId && version !== null
      ? this.branches.update(branchId, { ...body, version })
      : this.branches.create(body);
    this.saving.set(true);
    save$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (branch) => {
        this.auth.syncBranch(branch, startedAt);
        this.notifications.show(this.branchId ? 'Đã lưu chi nhánh.' : 'Đã thêm chi nhánh.', 'success');
        void this.router.navigate(['/branches', branch.id]);
      },
      error: (error: unknown) => {
        const apiError = toApiError(error);
        this.serverFields.set(apiError.fields);
        if (!Object.keys(apiError.fields).length) this.errorMessage.set(this.branchId ? apiError.message : branchQuotaHint(apiError.code, apiError.message));
        const staleVersion = apiError.code === 'ERR_400' &&
          apiError.message.startsWith('Dữ liệu chi nhánh đã bị thay đổi');
        if (this.branchId && staleVersion) this.stale.set(true);
        this.saving.set(false);
      },
    });
  }
}
