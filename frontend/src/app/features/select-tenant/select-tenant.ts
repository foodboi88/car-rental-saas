import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';

import { toApiError } from '../../core/auth/api-error';
import { nextRouteFor, ROUTES } from '../../core/auth/auth-routing';
import { AuthService } from '../../core/auth/auth.service';
import { TenantSummary } from '../../core/models/auth.models';
import { Icon } from '../../shared/icon/icon';
import { ThemeToggle } from '../../shared/theme-toggle/theme-toggle';
import { RoleLabelPipe } from '../../shared/role-label.pipe';

@Component({
  selector: 'app-select-tenant',
  imports: [Icon, ThemeToggle, RoleLabelPipe],
  templateUrl: './select-tenant.html',
})
export class SelectTenant {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly user = this.auth.user;
  readonly tenants = this.auth.availableTenants;
  readonly pendingTenantId = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);
  /** Nhà xe vừa bị backend từ chối (khóa hoặc mất quyền): không cho bấm lại, chọn nhà xe khác. */
  readonly rejectedTenantIds = signal<ReadonlySet<string>>(new Set());

  choose(tenant: TenantSummary): void {
    if (!tenant.isActive || this.pendingTenantId() || this.rejectedTenantIds().has(tenant.tenantId)) return;

    this.errorMessage.set(null);
    this.pendingTenantId.set(tenant.tenantId);
    this.auth.selectTenant(tenant.tenantId).pipe(finalize(() => this.pendingTenantId.set(null))).subscribe({
      next: () => void this.router.navigateByUrl(nextRouteFor(this.auth.session())),
      error: (error: unknown) => {
        const apiError = toApiError(error);
        this.errorMessage.set(apiError.message);
        if (apiError.status === 403) {
          this.rejectedTenantIds.update((ids) => new Set([...ids, tenant.tenantId]));
        }
      },
    });
  }

  logout(): void {
    this.auth.logout().subscribe((loggedOut) => {
      if (loggedOut) void this.router.navigateByUrl(ROUTES.login);
    });
  }
}
