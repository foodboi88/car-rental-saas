import { DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { toApiError } from '../../../core/auth/api-error';
import { TenantUserDetail } from '../../../core/models/tenant-user.models';
import { TenantUserService } from '../tenant-user.service';

@Component({
  selector: 'app-user-detail',
  imports: [DatePipe, RouterLink],
  templateUrl: './user-detail.html',
  styleUrl: './user-detail.css',
})
export class UserDetail {
  private readonly users = inject(TenantUserService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly userId = inject(ActivatedRoute).snapshot.paramMap.get('userId')!;

  readonly detail = signal<TenantUserDetail | null>(null);
  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly notFound = signal(false);

  constructor() {
    this.load();
  }

  load(): void {
    if (this.loading()) return;
    this.loading.set(true);
    this.errorMessage.set(null);
    this.notFound.set(false);

    this.users.get(this.userId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (user) => {
        this.detail.set(user);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        const apiError = toApiError(error);
        this.notFound.set(apiError.status === 404);
        this.errorMessage.set(apiError.message);
        this.loading.set(false);
      },
    });
  }
}
