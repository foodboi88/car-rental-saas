import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';

import { ApiError, toApiError } from '../../../core/auth/api-error';
import { AssignableRole, TenantUserDetail } from '../../../core/models/tenant-user.models';
import { PASSWORD_MAX, PASSWORD_MIN, VN_PHONE_PATTERN } from '../../../core/models/user.models';
import { NotificationService } from '../../../core/notify/notification.service';
import { trimmedPattern } from '../../../core/validators';
import { BranchService } from '../../branches/branch.service';
import { trimmedEmail } from '../../tenants/tenant-validators';
import { TenantUserService } from '../tenant-user.service';

/** Đủ cho mọi gói có hạn mức; nhà xe gói không giới hạn có hơn số này thì cần phân trang. */
const BRANCH_OPTION_LIMIT = 100;
/** Backend chưa có mã riêng cho các ca này, chỉ trả thông báo chung. */
const GENERIC_BAD_REQUEST = 'Dữ liệu yêu cầu không hợp lệ';

type FieldName = 'email' | 'password' | 'fullName' | 'phone' | 'roleId';

interface BranchOption {
  id: string;
  name: string;
}

/** Thêm nhân viên mới vào nhà xe, hoặc sửa nhân viên có sẵn khi đường dẫn có `:userId`. */
@Component({
  selector: 'app-user-form',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './user-form.html',
  styleUrl: './user-form.css',
})
export class UserForm {
  private readonly users = inject(TenantUserService);
  private readonly branchService = inject(BranchService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly userId = inject(ActivatedRoute).snapshot.paramMap.get('userId');
  readonly isEdit = this.userId !== null;
  readonly title = this.isEdit ? 'Sửa nhân viên' : 'Thêm nhân viên';

  readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, trimmedEmail]],
    password: ['', [Validators.required, Validators.minLength(PASSWORD_MIN), Validators.maxLength(PASSWORD_MAX)]],
    fullName: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(255)]],
    phone: ['', trimmedPattern(VN_PHONE_PATTERN)],
    roleId: ['', Validators.required],
    isActive: [true],
  });

  readonly roles = signal<AssignableRole[]>([]);
  readonly branches = signal<BranchOption[]>([]);
  readonly branchesUnavailable = signal(false);
  readonly selectedBranchIds = signal<ReadonlySet<string>>(new Set());
  readonly selectedCount = computed(() => this.selectedBranchIds().size);

  readonly loading = signal(true);
  readonly loadFailed = signal(false);
  readonly saving = signal(false);
  readonly errorMessage = signal<string | null>(null);
  private readonly serverErrors = signal<Record<string, string>>({});
  private current: TenantUserDetail | null = null;

  constructor() {
    if (this.isEdit) {
      // Khi sửa không đổi email và mật khẩu.
      this.form.controls.email.disable();
      this.form.controls.password.disable();
    }
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadFailed.set(false);
    this.errorMessage.set(null);
    forkJoin({
      roles: this.users.roles(),
      // Không xem được chi nhánh thì vẫn lưu được, giữ nguyên phân công đang có.
      branches: this.branchService.list({ page: 0, size: BRANCH_OPTION_LIMIT, keyword: '', isActive: true }).pipe(
        map((page) => page.items.map(({ id, name }) => ({ id, name }))),
        catchError(() => of(null)),
      ),
      user: this.userId ? this.users.get(this.userId) : of(null),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ roles, branches, user }) => {
          this.roles.set(roles);
          this.branchesUnavailable.set(branches === null);
          this.fill(user, branches ?? []);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.errorMessage.set(toApiError(error).message);
          this.loadFailed.set(true);
          this.loading.set(false);
        },
      });
  }

  toggleBranch(id: string): void {
    this.selectedBranchIds.update((ids) => {
      const next = new Set(ids);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  error(name: FieldName): string | null {
    const control: AbstractControl = this.form.controls[name];
    if (control.touched && control.invalid) return messageFor(name, control);
    return this.serverErrors()[name] ?? null;
  }

  submit(): void {
    this.errorMessage.set(null);
    this.serverErrors.set({});
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const shared = {
      phone: value.phone.trim() || null,
      roleId: value.roleId,
      branchIds: [...this.selectedBranchIds()],
    };
    const request$ = this.current
      ? this.users.update(this.current.id, {
          ...shared,
          fullname: value.fullName.trim(),
          // Gửi lại ảnh đang có, nếu không backend sẽ xóa.
          avatarUrl: this.current.avatarURL ?? null,
          isActive: value.isActive,
          version: this.current.version,
        })
      : this.users.create({
          ...shared,
          // Backend lưu email chữ thường và đăng nhập phân biệt hoa thường.
          email: value.email.trim().toLowerCase(),
          password: value.password,
          fullName: value.fullName.trim(),
        });

    this.saving.set(true);
    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (user) => {
        this.notifications.show(this.isEdit ? 'Đã lưu nhân viên.' : `Đã thêm nhân viên. Đăng nhập bằng ${user.email}.`, 'success');
        void this.router.navigate(['/users', user.id]);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.showSaveError(toApiError(error));
      },
    });
  }

  private fill(user: TenantUserDetail | null, active: BranchOption[]): void {
    this.current = user;
    if (!user) {
      this.branches.set(active);
      return;
    }

    // Chi nhánh đang được phân công mà không nằm trong danh sách hoạt động vẫn phải hiện, để lưu không làm mất.
    const missing = user.assignedBranches
      .filter((branch) => !active.some((option) => option.id === branch.branchId))
      .map((branch) => ({ id: branch.branchId, name: branch.branchName }));
    this.branches.set([...active, ...missing]);
    this.selectedBranchIds.set(new Set(user.assignedBranches.map((branch) => branch.branchId)));
    this.form.patchValue({
      email: user.email,
      fullName: user.fullname,
      phone: user.phone ?? '',
      roleId: user.role.id,
      isActive: user.isActive,
    });
  }

  private showSaveError(error: ApiError): void {
    // `fullname` là tên trường khi sửa, giao diện dùng `fullName`.
    const { fullname, ...fields } = error.fields;
    if (fullname) fields['fullName'] = fullname;
    if (error.code === 'ERR_400' && /email/i.test(error.message)) fields['email'] = error.message;
    this.serverErrors.set(fields);
    if (Object.keys(fields).length) return;

    if (this.isEdit && error.status === 500) {
      this.errorMessage.set('Không lưu được. Dữ liệu có thể đã được người khác thay đổi, hãy tải lại rồi sửa lại.');
    } else if (this.isEdit && error.message === GENERIC_BAD_REQUEST) {
      this.errorMessage.set('Không lưu được. Người này có thể đang thuộc nhiều nhà xe nên không sửa được ở đây.');
    } else {
      this.errorMessage.set(error.message);
    }
  }
}

function messageFor(name: FieldName, control: AbstractControl): string {
  if (control.hasError('required')) return name === 'roleId' ? 'Chọn vai trò' : 'Không được để trống';
  if (control.hasError('email')) return 'Email không đúng định dạng';
  if (control.hasError('minlength')) return `Tối thiểu ${PASSWORD_MIN} ký tự`;
  if (control.hasError('maxlength')) return `Tối đa ${control.getError('maxlength').requiredLength} ký tự`;
  if (control.hasError('pattern')) return name === 'phone' ? 'Số điện thoại gồm 10 số, bắt đầu bằng 0 hoặc +84' : 'Không được để trống';
  return 'Giá trị không hợp lệ';
}
