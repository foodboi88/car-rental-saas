import { DatePipe } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { toApiError } from '../../../core/auth/api-error';
import { ROUTES } from '../../../core/auth/auth-routing';
import { AuthService } from '../../../core/auth/auth.service';
import { Branch } from '../../../core/models/branch.models';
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
  private readonly destroyRef = inject(DestroyRef);

  readonly branchId = inject(ActivatedRoute).snapshot.paramMap.get('branchId')!;
  readonly detail = signal<Branch | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly pending = signal<BranchAction | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly isCurrent = computed(() => this.auth.user()?.activeBranchId === this.branchId);
  protected readonly selectTenantPath = ROUTES.selectTenant;

  constructor() {
    this.load();
  }

  load(): void {
    if (this.loading() || this.saving()) return;
    this.loading.set(true);
    this.errorMessage.set(null);
    this.branches.get(this.branchId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (branch) => {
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
    if (!action || !this.detail() || this.saving() || this.loading()) return;
    this.saving.set(true);
    this.errorMessage.set(null);
    this.notice.set(null);

    const request$ = action === 'remove'
      ? this.branches.remove(this.branchId)
      : this.branches.setActive(this.branchId, action === 'activate');

    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.saving.set(false);
        this.pending.set(null);
        this.notice.set(action === 'activate' ? 'Đã kích hoạt chi nhánh.' : 'Chi nhánh đã ngừng hoạt động.');
        this.load();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.pending.set(null);
        this.errorMessage.set(toApiError(error).message);
      },
    });
  }
}
