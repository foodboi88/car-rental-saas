import { DatePipe } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';

import { toApiError } from '../../../core/auth/api-error';
import { PageResponse } from '../../../core/models/api.models';
import { Tenant } from '../../../core/models/tenant.models';
import { Icon } from '../../../shared/icon/icon';
import { TenantService } from '../tenant.service';

const PAGE_SIZE = 10;
/** Số dòng giả hiện trong lúc tải lần đầu. */
const SKELETON_ROWS = [1, 2, 3, 4];

type StatusFilter = 'all' | 'active' | 'locked';

const FILTER_TO_ACTIVE: Record<StatusFilter, boolean | null> = { all: null, active: true, locked: false };

@Component({
  selector: 'app-tenant-list',
  imports: [DatePipe, FormsModule, Icon, RouterLink],
  templateUrl: './tenant-list.html',
  styleUrl: './tenant-list.css',
})
export class TenantList {
  private readonly tenants = inject(TenantService);
  private request: Subscription | null = null;

  protected readonly skeletonRows = SKELETON_ROWS;

  readonly keyword = signal('');
  /** Từ khóa của lần tìm gần nhất; đổi trang dùng giá trị này, không dùng chữ đang gõ dở. */
  private readonly submittedKeyword = signal('');
  readonly status = signal<StatusFilter>('all');
  readonly page = signal(0);
  readonly result = signal<PageResponse<Tenant> | null>(null);
  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);

  /** Tìm kiếm hoặc lọc có hiệu lực, để phân biệt "chưa có nhà xe nào" với "không tìm thấy". */
  readonly filtered = computed(() => this.submittedKeyword() !== '' || this.status() !== 'all');
  readonly hasPrevious = computed(() => this.page() > 0);
  readonly hasNext = computed(() => this.result()?.isLast === false);

  constructor() {
    this.load();
    inject(DestroyRef).onDestroy(() => this.request?.unsubscribe());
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
    // Chỉ giữ kết quả của lần gọi mới nhất, tránh trả lời cũ về muộn ghi đè.
    this.request?.unsubscribe();
    this.loading.set(true);
    this.errorMessage.set(null);
    this.request = this.tenants
      .list({ keyword: this.submittedKeyword(), isActive: FILTER_TO_ACTIVE[this.status()], page: this.page(), size: PAGE_SIZE })
      .subscribe({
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
