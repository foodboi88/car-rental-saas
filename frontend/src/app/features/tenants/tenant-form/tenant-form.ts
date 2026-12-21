import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { toApiError } from '../../../core/auth/api-error';
import { CreateTenantRequest, PlanTier, TENANT_LIMITS, Tenant } from '../../../core/models/tenant.models';
import { SuperAdminUser } from '../../../core/models/user.models';
import { Icon } from '../../../shared/icon/icon';
import { TenantService } from '../tenant.service';
import { domainValidator, trimmedEmail } from '../tenant-validators';
import { UserPicker } from '../user-picker/user-picker';

const DOMAIN_TAKEN_CODE = 'TENANT_DOMAIN_ALREADY_EXISTS';
/** Gói mặc định khi tạo; backend luôn tạo nhà xe gói FREE. */
const DEFAULT_PLAN: PlanTier = 'FREE';

/** Tạo nhà xe (kèm chủ) hoặc sửa hồ sơ nhà xe có sẵn, tùy đường dẫn có `:tenantId` hay không. */
@Component({
  selector: 'app-tenant-form',
  imports: [ReactiveFormsModule, RouterLink, Icon, UserPicker],
  templateUrl: './tenant-form.html',
  styleUrl: './tenant-form.css',
})
export class TenantForm {
  private readonly formBuilder = inject(NonNullableFormBuilder);
  private readonly tenants = inject(TenantService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly tenantId = inject(ActivatedRoute).snapshot.paramMap.get('tenantId');
  readonly isEdit = this.tenantId !== null;
  readonly title = this.isEdit ? 'Sửa hồ sơ nhà xe' : 'Thêm nhà xe';

  readonly form = this.formBuilder.group({
    name: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(TENANT_LIMITS.text)]],
    domain: ['', [Validators.required, Validators.maxLength(TENANT_LIMITS.text), domainValidator]],
    contactEmail: ['', [trimmedEmail, Validators.maxLength(TENANT_LIMITS.text)]],
    contactPhone: ['', [Validators.maxLength(TENANT_LIMITS.phone)]],
    logoUrl: ['', [Validators.maxLength(TENANT_LIMITS.logoUrl)]],
  });

  /** Chỉ dùng khi sửa: domain và gói hiện để xem, không gửi đi. */
  readonly planTier = signal<PlanTier>(DEFAULT_PLAN);

  /** Chủ nhà xe đã chọn (chỉ khi tạo). Lưu nhà xe lỗi thì vẫn giữ danh sách này. */
  readonly selectedAdmins = signal<SuperAdminUser[]>([]);
  readonly selectedAdminIds = computed(() => this.selectedAdmins().map((user) => user.id));
  readonly adminsTouched = signal(false);

  readonly loading = signal(this.isEdit);
  readonly loadFailed = signal(false);
  readonly submitting = signal(false);
  readonly errorMessage = signal<string | null>(null);
  private readonly serverErrors = signal<Record<string, string>>({});

  readonly adminsError = computed(() => {
    if (this.serverErrors()['adminUserIds']) return this.serverErrors()['adminUserIds'];
    return this.adminsTouched() && !this.selectedAdmins().length ? 'Chọn ít nhất một chủ nhà xe' : null;
  });

  constructor() {
    if (!this.isEdit) return;

    // Domain không đổi được sau khi tạo.
    this.form.controls.domain.disable();
    this.tenants.get(this.tenantId!).subscribe({
      next: ({ tenant }) => {
        this.fillFrom(tenant);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.errorMessage.set(toApiError(error).message);
        this.loadFailed.set(true);
        this.loading.set(false);
      },
    });
  }

  addAdmin(user: SuperAdminUser): void {
    if (this.selectedAdminIds().includes(user.id)) return;
    this.selectedAdmins.update((admins) => [...admins, user]);
    this.clearServerError('adminUserIds');
  }

  removeAdmin(userId: string): void {
    this.selectedAdmins.update((admins) => admins.filter((admin) => admin.id !== userId));
  }

  /** Lỗi của một ô: ưu tiên lỗi nhập sai tại chỗ, sau đó là lỗi backend trả theo tên trường. */
  error(path: string, control: AbstractControl): string | null {
    if (control.touched && control.invalid) return messageFor(control);
    return this.serverErrors()[path] ?? null;
  }

  submit(): void {
    this.errorMessage.set(null);
    this.serverErrors.set({});
    this.adminsTouched.set(true);
    if (this.form.invalid || (!this.isEdit && !this.selectedAdmins().length)) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    const request$ = this.isEdit
      ? this.tenants.update(this.tenantId!, this.updateBody())
      : this.tenants.create(this.createBody());
    // Rời màn (bấm Hủy) trong lúc lưu thì không kéo người dùng quay lại khi phản hồi về.
    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (tenant) => {
        const notice = this.isEdit ? 'Đã lưu thay đổi.' : `Đã tạo nhà xe ${tenant.name}.`;
        void this.router.navigate(['/tenants', tenant.id], { state: { notice } });
      },
      error: (error: unknown) => {
        const apiError = toApiError(error);
        this.submitting.set(false);
        const fields = apiError.code === DOMAIN_TAKEN_CODE ? { domain: apiError.message } : apiError.fields;
        this.serverErrors.set(fields);
        // Lỗi theo ô hiện cạnh ô nhập; chỉ hiện thông báo chung khi không có lỗi theo ô.
        this.errorMessage.set(Object.keys(fields).length ? null : apiError.message);
      },
    });
  }

  private fillFrom(tenant: Tenant): void {
    this.planTier.set(tenant.planTier);
    this.form.patchValue({
      name: tenant.name,
      domain: tenant.domain,
      contactEmail: tenant.contactEmail ?? '',
      contactPhone: tenant.contactPhone ?? '',
      logoUrl: tenant.logoUrl ?? '',
    });
  }

  /** Khi tạo, trường tùy chọn để trống thì không gửi. */
  private createBody(): CreateTenantRequest {
    const value = this.form.getRawValue();
    const optional = {
      contactEmail: value.contactEmail.trim(),
      contactPhone: value.contactPhone.trim(),
      logoUrl: value.logoUrl.trim(),
    };
    return {
      name: value.name.trim(),
      domain: value.domain.trim().toLowerCase(),
      adminUserIds: this.selectedAdminIds(),
      ...Object.fromEntries(Object.entries(optional).filter(([, field]) => field !== '')),
    };
  }

  /** Khi sửa, gửi cả ô để trống: chuỗi rỗng nghĩa là xóa giá trị cũ. */
  private updateBody() {
    const value = this.form.getRawValue();
    return {
      name: value.name.trim(),
      contactEmail: value.contactEmail.trim(),
      contactPhone: value.contactPhone.trim(),
      logoUrl: value.logoUrl.trim(),
    };
  }

  private clearServerError(path: string): void {
    this.serverErrors.update((errors) => Object.fromEntries(Object.entries(errors).filter(([key]) => key !== path)));
  }
}

function messageFor(control: AbstractControl): string {
  if (control.hasError('required') || control.hasError('pattern')) return 'Không được để trống';
  if (control.hasError('email')) return 'Email không đúng định dạng';
  if (control.hasError('domain')) return 'Domain chỉ gồm chữ thường, số, dấu chấm và gạch ngang';
  if (control.hasError('maxlength')) return `Tối đa ${control.getError('maxlength').requiredLength} ký tự`;
  return 'Giá trị không hợp lệ';
}
