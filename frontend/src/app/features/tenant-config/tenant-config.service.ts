import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { ApiSuccess } from '../../core/models/api.models';
import { TenantConfig, UpdateTenantConfigRequest } from '../../core/models/tenant-config.models';

export const TENANT_CONFIG_API = '/api/v1/tenant-config';

/** Cấu hình của nhà xe đang chọn; backend lấy nhà xe từ token nên không gửi id. */
@Injectable({ providedIn: 'root' })
export class TenantConfigService {
  private readonly http = inject(HttpClient);

  get(): Observable<TenantConfig> {
    return this.http.get<ApiSuccess<TenantConfig>>(TENANT_CONFIG_API).pipe(map(({ data }) => data));
  }

  update(body: UpdateTenantConfigRequest): Observable<TenantConfig> {
    return this.http.put<ApiSuccess<TenantConfig>>(TENANT_CONFIG_API, body).pipe(map(({ data }) => data));
  }
}
