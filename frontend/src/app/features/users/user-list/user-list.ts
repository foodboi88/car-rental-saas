import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';

import { toApiError } from '../../../core/auth/api-error';
import { PageResponse } from '../../../core/models/api.models';
import { TenantUserSummary } from '../../../core/models/tenant-user.models';
import { TenantUserService } from '../tenant-user.service';

type StatusFilter = 'all' | 'active' | 'locked';
const STATUS_FILTER: Record<StatusFilter, boolean | null> = { all: null, active: true, locked: false };
const PAGE_SIZE = 10;

@Component({
  selector: 'app-user-list',
  imports: [FormsModule, RouterLink],
  templateUrl: './user-list.html',
  styleUrl: './user-list.css',
})
export class UserList {
  private readonly users = inject(TenantUserService);
  private request: Subscription | null = null;
  private requestedPage = 0;

  readonly keyword = signal('');
  readonly submittedKeyword = signal('');
  readonly status = signal<StatusFilter>('all');
  readonly loading = signal(true);
  readonly result = signal<PageResponse<TenantUserSummary> | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly filtered = computed(() => this.submittedKeyword() !== '' || this.status() !== 'all');
  protected readonly skeletonRows = [1, 2, 3];

  constructor() {
    inject(DestroyRef).onDestroy(() => this.request?.unsubscribe());
    this.load(0);
  }

  search(): void {
    this.submittedKeyword.set(this.keyword().trim());
    this.load(0);
  }

  load(page: number): void {
    this.request?.unsubscribe();
    this.requestedPage = page;
    this.loading.set(true);
    this.errorMessage.set(null);

    this.request = this.users.list({
      page,
      size: PAGE_SIZE,
      keyword: this.submittedKeyword(),
      isActive: STATUS_FILTER[this.status()],
    }).subscribe({
      next: (result) => {
        this.loading.set(false);
        this.result.set(result);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.errorMessage.set(toApiError(error).message);
      },
    });
  }

  retry(): void {
    this.load(this.requestedPage);
  }
}
