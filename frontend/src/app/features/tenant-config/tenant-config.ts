import { DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';

import { toApiError } from '../../core/auth/api-error';
import { TENANT_CONFIG_LIMITS, TENANT_CONFIG_STALE_CODE, TenantConfig } from '../../core/models/tenant-config.models';
import { NotificationService } from '../../core/notify/notification.service';
import { TenantConfigService } from './tenant-config.service';

type ConfigField = 'holdTimeoutMinutes' | 'lateHourlyPrice' | 'defaultCommissionRate';

const WHOLE_NUMBER = /^-?\d+$/;
const TWO_DECIMALS = /^-?\d+(\.\d{1,2})?$/;

function numberFormat(pattern: RegExp) {
  return (control: AbstractControl<number | null>): ValidationErrors | null =>
    control.value === null || pattern.test(String(control.value)) ? null : { format: true };
}

@Component({
  selector: 'app-tenant-config',
  imports: [DatePipe, ReactiveFormsModule],
  templateUrl: './tenant-config.html',
})
export class TenantConfigPage {
  private readonly configs = inject(TenantConfigService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formBuilder = inject(FormBuilder);

  readonly form = this.formBuilder.group({
    holdTimeoutMinutes: this.formBuilder.control<number | null>(null, [
      Validators.required, Validators.min(1), Validators.max(TENANT_CONFIG_LIMITS.holdTimeoutMax), numberFormat(WHOLE_NUMBER),
    ]),
    lateHourlyPrice: this.formBuilder.control<number | null>(null, [
      Validators.required, Validators.min(0), Validators.max(TENANT_CONFIG_LIMITS.lateHourlyPriceMax), numberFormat(TWO_DECIMALS),
    ]),
    defaultCommissionRate: this.formBuilder.control<number | null>(null, [
      Validators.required, Validators.min(0), Validators.max(TENANT_CONFIG_LIMITS.commissionRateMax), numberFormat(TWO_DECIMALS),
    ]),
  });

  readonly current = signal<TenantConfig | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly stale = signal(false);
  readonly errorMessage = signal<string | null>(null);
  private readonly serverFields = signal<Record<string, string>>({});

  constructor() {
    this.load();
  }

  load(): void {
    if (this.loading() || this.saving()) return;
    this.loading.set(true);
    this.errorMessage.set(null);

    this.configs.get().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (config) => {
        this.apply(config);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.errorMessage.set(toApiError(error).message);
        this.loading.set(false);
      },
    });
  }

  fieldError(field: ConfigField): string | null {
    const control = this.form.controls[field];
    if (control.touched && control.invalid) {
      if (control.hasError('required')) return 'Vui lòng nhập giá trị.';
      if (control.hasError('min')) return `Tối thiểu ${control.getError('min').min}.`;
      if (control.hasError('max')) return `Tối đa ${control.getError('max').max}.`;
      return field === 'holdTimeoutMinutes' ? 'Nhập số nguyên.' : 'Tối đa 2 chữ số thập phân.';
    }
    return this.serverFields()[field] ?? null;
  }

  submit(): void {
    const config = this.current();
    if (!config || this.saving() || this.loading() || this.stale()) return;
    this.errorMessage.set(null);
    this.serverFields.set({});
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    this.saving.set(true);
    this.configs
      .update({
        holdTimeoutMinutes: value.holdTimeoutMinutes!,
        lateHourlyPrice: value.lateHourlyPrice!,
        defaultCommissionRate: value.defaultCommissionRate!,
        version: config.version,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (saved) => {
          this.apply(saved);
          this.saving.set(false);
          this.notifications.show('Đã lưu cấu hình.', 'success');
        },
        error: (error: unknown) => {
          const apiError = toApiError(error);
          this.stale.set(apiError.code === TENANT_CONFIG_STALE_CODE);
          this.serverFields.set(apiError.fields);
          this.errorMessage.set(Object.keys(apiError.fields).length ? null : apiError.message);
          this.saving.set(false);
        },
      });
  }

  private apply(config: TenantConfig): void {
    this.current.set(config);
    this.form.reset({
      holdTimeoutMinutes: config.holdTimeoutMinutes,
      lateHourlyPrice: config.lateHourlyPrice,
      defaultCommissionRate: config.defaultCommissionRate,
    });
    this.serverFields.set({});
    this.stale.set(false);
  }
}
