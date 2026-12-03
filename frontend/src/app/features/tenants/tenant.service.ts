import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { ApiSuccess, PageResponse } from '../../core/models/api.models';
import {
  CreateTenantRequest,
  Tenant,
  TenantDetail,
  TenantListQuery,
  UpdateTenantRequest,
} from '../../core/models/tenant.models';

export const TENANTS_API = '/api/v1/tenants';

/** Gọi 7 API quản lý nhà xe (`TenantController`). Mọi hàm trả về `data` đã bóc khỏi `ApiResponse`. */
@Injectable({ providedIn: 'root' })
export class TenantService {
  private readonly http = inject(HttpClient);

  list(query: TenantListQuery): Observable<PageResponse<Tenant>> {
    let params = new HttpParams().set('page', query.page).set('size', query.size);
    const keyword = query.keyword.trim();
    if (keyword) params = params.set('keyword', keyword);
    if (query.isActive !== null) params = params.set('isActive', query.isActive);
    return this.http.get<ApiSuccess<PageResponse<Tenant>>>(TENANTS_API, { params }).pipe(map((response) => response.data));
  }

  get(tenantId: string): Observable<TenantDetail> {
    return this.http.get<ApiSuccess<TenantDetail>>(`${TENANTS_API}/${tenantId}`).pipe(map((response) => response.data));
  }

  create(request: CreateTenantRequest): Observable<Tenant> {
    return this.http.post<ApiSuccess<Tenant>>(TENANTS_API, request).pipe(map((response) => response.data));
  }

  /** Chỉ sửa hồ sơ: tên, logo, email và số điện thoại liên hệ. */
  update(tenantId: string, request: UpdateTenantRequest): Observable<Tenant> {
    return this.http.put<ApiSuccess<Tenant>>(`${TENANTS_API}/${tenantId}`, request).pipe(map((response) => response.data));
  }

  setActive(tenantId: string, isActive: boolean): Observable<Tenant> {
    return this.http
      .patch<ApiSuccess<Tenant>>(`${TENANTS_API}/${tenantId}/status`, { isActive })
      .pipe(map((response) => response.data));
  }

  /** Người đang là nhân viên của nhà xe sẽ được đổi vai trò thành chủ. */
  addAdmin(tenantId: string, userId: string): Observable<TenantDetail> {
    return this.http
      .post<ApiSuccess<TenantDetail>>(`${TENANTS_API}/${tenantId}/admins`, { userId })
      .pipe(map((response) => response.data));
  }

  removeAdmin(tenantId: string, userId: string): Observable<TenantDetail> {
    return this.http
      .delete<ApiSuccess<TenantDetail>>(`${TENANTS_API}/${tenantId}/admins/${userId}`)
      .pipe(map((response) => response.data));
  }
}
