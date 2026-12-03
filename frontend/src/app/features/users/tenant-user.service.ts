import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';

import { ApiSuccess, PageResponse } from '../../core/models/api.models';
import { TenantUserDetail, TenantUserQuery, TenantUserSummary } from '../../core/models/tenant-user.models';

export const TENANT_USERS_API = '/api/v1/users';

interface UserListPage {
  content: TenantUserSummary[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

@Injectable({ providedIn: 'root' })
export class TenantUserService {
  private readonly http = inject(HttpClient);

  list({ page, size, keyword, isActive }: TenantUserQuery) {
    let params = new HttpParams().set('page', page).set('size', size);
    const search = keyword.trim();
    if (search) params = params.set('keyword', search);
    if (isActive !== null) params = params.set('isActive', isActive);

    return this.http.get<ApiSuccess<UserListPage>>(TENANT_USERS_API, { params }).pipe(
      map(({ data }): PageResponse<TenantUserSummary> => ({
        items: data.content,
        pageNumber: data.number,
        pageSize: data.size,
        totalElements: data.totalElements,
        totalPages: data.totalPages,
        isLast: data.last,
      })),
    );
  }

  get(id: string) {
    return this.http.get<ApiSuccess<TenantUserDetail>>(TENANT_USERS_API + '/' + encodeURIComponent(id)).pipe(
      map(({ data }) => data),
    );
  }
}
