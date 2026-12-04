import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { ApiSuccess } from '../../core/models/api.models';
import { Tenant } from '../../core/models/tenant.models';

export const TENANT_PROFILE_API = '/api/v1/tenant-profile';

/** Hồ sơ của nhà xe đang chọn; backend lấy nhà xe từ token nên không gửi id. */
@Injectable({ providedIn: 'root' })
export class TenantProfileService {
  private readonly http = inject(HttpClient);

  get(): Observable<Tenant> {
    return this.http.get<ApiSuccess<Tenant>>(TENANT_PROFILE_API).pipe(map(({ data }) => data));
  }
}
