import { DatePipe } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { toApiError } from '../../../core/auth/api-error';
import { nextRouteFor, ROUTES } from '../../../core/auth/auth-routing';
import { AuthService } from '../../../core/auth/auth.service';
import { Branch, branchQuotaHint } from '../../../core/models/branch.models';
import { BranchService } from '../branch.service';

type BranchAction = 'pause' | 'activate' | 'remove';

@Component({
  selector: 'app-branch-detail',
  imports: [DatePipe, RouterLink],
  templateUrl: './branch-detail.html',
  styleUrl: './branch-detail.css',
})
export class BranchDetail {
  private readonly branches = inject(BranchService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly branchId = inject(ActivatedRoute).snapshot.paramMap.get('branchId')!;
  readonly detail = signal<Branch | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly pending = signal<BranchAction | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly resettingBranch = signal(false);
  readonly currentBranchUnavailable = computed(() => {
    const user = this.auth.user();
    return user?.activeBranchId === this.branchId &&
      (this.detail()?.isActive === false || !user.assignedBranches?.some((item) => item.branchId === this.branchId));
  });
  /** Đang làm việc tại chính chi nhánh này: ngừng nó sẽ mất phiên ở lần làm mới sau nếu không đổi chi nhánh. */
  readonly isActiveBranch = computed(() => this.auth.user()?.activeBranchId === this.branchId);
  protected readonly canChangeBranch = this.auth.canChangeBranch;
  protected readonly selectBranchPath = ROUTES.selectBranch;

  constructor() {
    this.load();
  }

  load(): void {
    if (this.loading() || this.saving()) return;
    const startedAt = this.auth.authGeneration();
    this.loading.set(true);
    this.errorMessage.set(null);
    this.branches.get(this.branchId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (branch) => {
        this.auth.syncBranch(branch, startedAt);
        this.detail.set(branch);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.detail.set(null);
        this.errorMessage.set(toApiError(error).message);
        this.loading.set(false);
      },
    });
  }

  confirm(): void {
    const action = this.pending();
    const branch = this.detail();
    if (!action || !branch || this.saving() || this.loading()) return;
    const startedAt = this.auth.authGeneration();
    this.saving.set(true);
    this.errorMessage.set(null);
    this.notice.set(null);

    const request$ = action === 'remove'
      ? this.branches.remove(this.branchId)
      : this.branches.setActive(this.branchId, action === 'activate');

    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        // PATCH và DELETE không trả bản ghi. Cập nhật trạng thái đã xác nhận trước khi tải lại.
        this.auth.syncBranch({ ...branch, isActive: action === 'activate' }, startedAt);
        this.saving.set(false);
        this.pending.set(null);
        this.notice.set(action === 'activate' ? 'Đã kích hoạt chi nhánh.' : 'Chi nhánh đã ngừng hoạt động.');
        this.load();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.pending.set(null);
        const apiError = toApiError(error);
        this.errorMessage.set(action === 'activate' ? branchQuotaHint(apiError.code, apiError.message) : apiError.message);
      },
    });
  }

  resetBranch(): void {
    const tenantId = this.auth.user()?.tenantId;
    if (!tenantId || this.resettingBranch() || !this.currentBranchUnavailable()) return;
    this.resettingBranch.set(true);
    this.errorMessage.set(null);
    this.auth.selectTenant(tenantId).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.resettingBranch.set(false)),
    ).subscribe({
      next: () => void this.router.navigateByUrl(nextRouteFor(this.auth.session())),
      error: (error: unknown) => this.errorMessage.set(toApiError(error).message),
    });
  }
}
