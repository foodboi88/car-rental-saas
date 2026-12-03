import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';

import { toApiError } from '../../core/auth/api-error';
import { nextRouteFor, ROUTES } from '../../core/auth/auth-routing';
import { AuthService } from '../../core/auth/auth.service';
import { BranchSummary } from '../../core/models/auth.models';
import { Icon } from '../../shared/icon/icon';
import { ThemeToggle } from '../../shared/theme-toggle/theme-toggle';

@Component({
  selector: 'app-select-branch',
  imports: [Icon, ThemeToggle],
  templateUrl: './select-branch.html',
})
export class SelectBranch {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly user = this.auth.user;
  readonly branches = computed(() => this.user()?.assignedBranches ?? []);
  readonly canChangeTenant = computed(() => this.auth.availableTenants().length > 1);
  readonly pendingBranchId = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);
  /** Chi nhánh vừa bị backend từ chối (khóa hoặc mất quyền): không cho bấm lại, chọn chi nhánh khác. */
  readonly rejectedBranchIds = signal<ReadonlySet<string>>(new Set());

  choose(branch: BranchSummary): void {
    if (this.pendingBranchId() || this.rejectedBranchIds().has(branch.branchId)) return;

    this.errorMessage.set(null);
    this.pendingBranchId.set(branch.branchId);
    this.auth.switchBranch(branch.branchId).pipe(finalize(() => this.pendingBranchId.set(null))).subscribe({
      next: () => void this.router.navigateByUrl(nextRouteFor(this.auth.session())),
      error: (error: unknown) => {
        const apiError = toApiError(error);
        this.errorMessage.set(apiError.message);
        if (apiError.status === 403) {
          this.rejectedBranchIds.update((ids) => new Set([...ids, branch.branchId]));
        }
      },
    });
  }

  changeTenant(): void {
    void this.router.navigateByUrl(ROUTES.selectTenant);
  }

  logout(): void {
    this.auth.logout().subscribe((loggedOut) => {
      if (loggedOut) void this.router.navigateByUrl(ROUTES.login);
    });
  }
}
