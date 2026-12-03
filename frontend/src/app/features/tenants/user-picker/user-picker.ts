import { Component, DestroyRef, HostListener, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { EMPTY, Subject, Subscription, catchError, distinctUntilChanged, switchMap, timer } from 'rxjs';

import { toApiError } from '../../../core/auth/api-error';
import { PASSWORD_MAX, PASSWORD_MIN, SuperAdminUser, VN_PHONE_PATTERN } from '../../../core/models/user.models';
import { trimmedPattern } from '../../../core/validators';
import { Icon } from '../../../shared/icon/icon';
import { SuperAdminUserService } from '../super-admin-user.service';
import { trimmedEmail } from '../tenant-validators';

export const SEARCH_DEBOUNCE_MS = 300;
export const PICKER_PAGE_SIZE = 10;
/** Mã lỗi duy nhất của `POST /api/v1/super-admin/users` ngoài VALIDATION_ERROR: email đã có tài khoản. */
const EMAIL_TAKEN_CODE = 'ERR_400';

/**
 * Chọn một tài khoản có sẵn hoặc tạo tài khoản mới để gán làm chủ nhà xe.
 * Tài khoản tạo ở đây được lưu ngay, độc lập với việc lưu nhà xe sau đó.
 */
@Component({
  selector: 'app-user-picker',
  imports: [ReactiveFormsModule, Icon],
  templateUrl: './user-picker.html',
  styleUrl: './user-picker.css',
})
export class UserPicker {
  private readonly users = inject(SuperAdminUserService);
  private readonly formBuilder = inject(NonNullableFormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  /** Người đã được chọn hoặc đang là chủ: không hiện trong kết quả. */
  readonly excludeUserIds = input<readonly string[]>([]);
  readonly picked = output<SuperAdminUser>();

  readonly keyword = signal('');
  private readonly results = signal<SuperAdminUser[]>([]);
  readonly visibleResults = computed(() => {
    const excluded = new Set(this.excludeUserIds());
    return this.results().filter((user) => !excluded.has(user.id));
  });
  readonly loading = signal(false);
  readonly searched = signal(false);
  readonly isLast = signal(true);
  readonly searchError = signal<string | null>(null);
  private pageNumber = 0;
  private searchKeyword = '';
  private loadMoreRequest: Subscription | null = null;
  private readonly keyword$ = new Subject<string>();

  readonly creating = signal(false);
  readonly saving = signal(false);
  readonly createError = signal<string | null>(null);
  private readonly createFieldErrors = signal<Record<string, string>>({});
  /** Thông báo sau khi tạo tài khoản: tài khoản đã lưu dù nhà xe chưa lưu. */
  readonly createdNotice = signal<string | null>(null);

  readonly createForm = this.formBuilder.group({
    email: ['', [Validators.required, trimmedEmail]],
    fullname: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(255)]],
    phone: ['', [trimmedPattern(VN_PHONE_PATTERN)]],
    password: ['', [Validators.required, Validators.minLength(PASSWORD_MIN), Validators.maxLength(PASSWORD_MAX)]],
  });

  constructor() {
    this.keyword$
      .pipe(
        distinctUntilChanged(),
        // Hủy cả trang đang tải và kết quả cũ ngay khi từ khóa đổi.
        switchMap((keyword) => {
          this.loadMoreRequest?.unsubscribe();
          this.searchKeyword = keyword;
          this.results.set([]);
          this.searched.set(false);
          this.isLast.set(true);
          this.loading.set(true);
          this.searchError.set(null);
          return timer(SEARCH_DEBOUNCE_MS).pipe(
            switchMap(() => this.users.search(keyword, 0, PICKER_PAGE_SIZE)),
            // Lỗi một lần tìm không được làm dừng các lần tìm sau.
            catchError((error: unknown) => {
              this.loading.set(false);
              this.searchError.set(toApiError(error).message);
              return EMPTY;
            }),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((page) => {
        this.results.set(page.items);
        this.pageNumber = page.pageNumber;
        this.isLast.set(page.isLast);
        this.loading.set(false);
        this.searched.set(true);
      });
    this.keyword$.next('');
  }

  /** Ô chọn nằm trong form nhà xe: Enter ở đây không được gửi form nhà xe. */
  @HostListener('keydown.enter', ['$event'])
  onEnter(event: Event): void {
    if (event.target instanceof HTMLInputElement) event.preventDefault();
  }

  onKeyword(value: string): void {
    this.keyword.set(value);
    this.keyword$.next(value.trim());
  }

  /** Trang sau. Lọc `excludeUserIds` có thể làm một trang ít dòng hơn, nên luôn cho tải thêm khi backend còn trang. */
  loadMore(): void {
    if (this.isLast() || this.loading()) return;
    this.loading.set(true);
    this.searchError.set(null);
    this.loadMoreRequest = this.users.search(this.searchKeyword, this.pageNumber + 1, PICKER_PAGE_SIZE).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (page) => {
        this.results.update((current) => [...current, ...page.items]);
        this.pageNumber = page.pageNumber;
        this.isLast.set(page.isLast);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.searchError.set(toApiError(error).message);
      },
    });
  }

  choose(user: SuperAdminUser): void {
    this.createdNotice.set(null);
    this.picked.emit(user);
  }

  toggleCreate(): void {
    this.creating.update((open) => !open);
    this.createError.set(null);
    this.createFieldErrors.set({});
  }

  createFieldError(name: 'email' | 'fullname' | 'phone' | 'password'): string | null {
    const control = this.createForm.controls[name];
    if (control.touched && control.invalid) {
      if (control.hasError('required')) return 'Không được để trống';
      if (control.hasError('email')) return 'Email không đúng định dạng';
      if (control.hasError('pattern')) return name === 'phone' ? 'Số điện thoại gồm 10 số, bắt đầu bằng 0 hoặc +84' : 'Không được để trống';
      if (control.hasError('minlength')) return `Tối thiểu ${PASSWORD_MIN} ký tự`;
      if (control.hasError('maxlength')) return `Tối đa ${control.getError('maxlength').requiredLength} ký tự`;
    }
    return this.createFieldErrors()[name] ?? null;
  }

  createAccount(): void {
    this.createError.set(null);
    this.createFieldErrors.set({});
    if (this.createForm.invalid) {
      this.createForm.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    this.users.create(this.createForm.getRawValue()).subscribe({
      next: (user) => {
        this.saving.set(false);
        this.creating.set(false);
        this.createForm.reset();
        this.createdNotice.set(`Đã tạo tài khoản ${user.email}. Tài khoản đã được lưu, kể cả khi bạn chưa lưu nhà xe.`);
        this.picked.emit(user);
      },
      error: (error: unknown) => {
        const apiError = toApiError(error);
        this.saving.set(false);
        if (apiError.code === EMAIL_TAKEN_CODE) {
          this.createFieldErrors.set({ email: apiError.message });
          return;
        }
        this.createFieldErrors.set(apiError.fields);
        this.createError.set(Object.keys(apiError.fields).length ? null : apiError.message);
      },
    });
  }
}
