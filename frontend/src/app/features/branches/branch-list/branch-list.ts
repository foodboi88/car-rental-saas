import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';

import { Icon } from '../../../shared/icon/icon';
import { toApiError } from '../../../core/auth/api-error';
import { PageResponse } from '../../../core/models/api.models';
import { Branch } from '../../../core/models/branch.models';
import { BranchService } from '../branch.service';

const PAGE_SIZE = 10;
type StatusFilter = 'all' | 'active' | 'inactive';
const ACTIVE_BY_FILTER: Record<StatusFilter, boolean | null> = { all: null, active: true, inactive: false };

@Component({
  selector: 'app-branch-list',
  imports: [FormsModule, RouterLink, Icon],
  templateUrl: './branch-list.html',
  styleUrl: './branch-list.css',
})
export class BranchList {
  private readonly branches = inject(BranchService);
  private request: Subscription | null = null;

  readonly keyword = signal('');
  readonly submittedKeyword = signal('');
  readonly status = signal<StatusFilter>('all');
  readonly page = signal(0);
  readonly result = signal<PageResponse<Branch> | null>(null);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly filtered = computed(() => this.submittedKeyword() !== '' || this.status() !== 'all');
  protected readonly skeletonCards = [1, 2, 3];

  constructor() {
    inject(DestroyRef).onDestroy(() => this.request?.unsubscribe());
    this.load();
  }

  search(): void {
    this.submittedKeyword.set(this.keyword().trim());
    this.page.set(0);
    this.load();
  }

  goTo(page: number): void {
    this.page.set(page);
    this.load();
  }

  load(): void {
    this.request?.unsubscribe();
    this.loading.set(true);
    this.errorMessage.set(null);
    this.request = this.branches.list({
      page: this.page(),
      size: PAGE_SIZE,
      keyword: this.submittedKeyword(),
      isActive: ACTIVE_BY_FILTER[this.status()],
    }).subscribe({
      next: (result) => {
        this.result.set(result);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.errorMessage.set(toApiError(error).message);
        this.loading.set(false);
      },
    });
  }
}
