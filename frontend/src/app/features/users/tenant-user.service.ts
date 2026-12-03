import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';

import { ApiSuccess, PageResponse } from '../../core/models/api.models';
import {
  TenantUserDetail,
  TenantUserQuery,
  TenantUserSummary,
  AssignableRole,
  CreateStaffRequest,
  UpdateStaffRequest,
} from '../../core/models/tenant-user.models';

export const TENANT_USERS_API = '/api/v1/users';
export const TENANT_ROLES_API = '/api/v1/roles';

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

  /** Vai trò của nhà xe hiện tại mà chủ nhà xe được gán. */
  roles() {
    return this.http.get<ApiSuccess<AssignableRole[]>>(TENANT_ROLES_API).pipe(map(({ data }) => data));
  }

  /** Tạo tài khoản mới và gắn vào nhà xe. Email đã có tài khoản thì backend từ chối. */
  create(body: CreateStaffRequest) {
    return this.http.post<ApiSuccess<TenantUserDetail>>(TENANT_USERS_API, body).pipe(map(({ data }) => data));
  }

  update(id: string, body: UpdateStaffRequest) {
    return this.http
      .put<ApiSuccess<TenantUserDetail>>(TENANT_USERS_API + '/' + encodeURIComponent(id), body)
      .pipe(map(({ data }) => data));
  }

  /** Khóa hoặc mở khóa tài khoản nhân viên. */
  setStatus(id: string, isActive: boolean) {
    return this.http.patch<ApiSuccess<null>>(TENANT_USERS_API + '/' + encodeURIComponent(id) + '/status', { isActive });
  }

  get(id: string) {
    return this.http.get<ApiSuccess<TenantUserDetail>>(TENANT_USERS_API + '/' + encodeURIComponent(id)).pipe(
      map(({ data }) => data),
    );
  }
}
