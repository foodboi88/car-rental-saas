import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { ApiSuccess } from '../models/api.models';
import { UserSession } from '../models/auth.models';
import { AUTH_API } from './auth.service';

export const SESSIONS_API = `${AUTH_API}/sessions`;

/** Thiết bị đang đăng nhập của tài khoản hiện tại (`SessionController`, tối đa 5 phiên). */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly http = inject(HttpClient);

  list(): Observable<UserSession[]> {
    return this.http.get<ApiSuccess<UserSession[]>>(SESSIONS_API).pipe(map((response) => response.data));
  }

  /** Thu hồi một thiết bị khác. Trả mã phiên đã thu hồi. */
  revoke(sessionId: string): Observable<string> {
    return this.http
      .delete<ApiSuccess<string>>(`${SESSIONS_API}/${sessionId}`)
      .pipe(map((response) => response.data));
  }

  /** Đăng xuất mọi thiết bị khác, giữ thiết bị này. Trả số phiên đã thu hồi. */
  revokeOthers(): Observable<number> {
    return this.http
      .post<ApiSuccess<{ revokedCount: number }>>(`${SESSIONS_API}/revoke-others`, {})
      .pipe(map((response) => response.data.revokedCount));
  }
}
