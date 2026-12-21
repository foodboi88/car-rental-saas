import { DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { toApiError } from '../../core/auth/api-error';
import { Tenant } from '../../core/models/tenant.models';
import { TenantProfileService } from './tenant-profile.service';

@Component({
  selector: 'app-tenant-profile',
  imports: [DatePipe],
  templateUrl: './tenant-profile.html',
})
export class TenantProfilePage {
  private readonly profiles = inject(TenantProfileService);
  private readonly destroyRef = inject(DestroyRef);

  readonly tenant = signal<Tenant | null>(null);
  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);

  constructor() {
    this.load();
  }

  load(): void {
    if (this.loading()) return;
    this.loading.set(true);
    this.errorMessage.set(null);

    this.profiles.get().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (tenant) => {
        this.tenant.set(tenant);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.errorMessage.set(toApiError(error).message);
        this.loading.set(false);
      },
    });
  }
}
