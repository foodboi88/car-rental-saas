import { HttpErrorResponse, HttpEvent, HttpHandlerFn, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, catchError, switchMap, throwError } from 'rxjs';

import { SUPER_ADMIN_ROLE, TAB_CONTEXT_MISMATCH } from '../models/auth.models';
import { NotificationService } from '../notify/notification.service';
import { toApiError } from './api-error';
import { AuthErrorHandler } from './auth-error-handler';
import { AuthErrorSource, resolveAuthErrorAction } from './auth-error-policy';
import { AUTH_API, AuthService } from './auth.service';

/** Không gắn Bearer: hai API này dùng mật khẩu hoặc cookie. */
const NO_BEARER_CALLS = [`${AUTH_API}/login`, `${AUTH_API}/refresh-token`];
/** Không xử lý lỗi ở đây: nơi gọi (màn đăng nhập, `AuthService`) tự xử lý, tránh làm mới lồng nhau. */
const SELF_HANDLED_CALLS = [...NO_BEARER_CALLS, `${AUTH_API}/logout`];
const SELECT_CALLS = [`${AUTH_API}/select-tenant`, `${AUTH_API}/switch-branch`];

export const TAB_MISMATCH_MESSAGE = 'Tab này không còn khớp với phiên đăng nhập. Hãy tải lại trang trước khi thao tác.';

/**
 * Gắn `Authorization: Bearer` và `X-Tenant-Id` cho API của backend, rồi xử lý lỗi auth theo
 * `resolveAuthErrorAction` (mục 4.1, 4.2 của plan frontend):
 * - `AUTH_TOKEN_EXPIRED`: làm mới đúng một lần. Ngữ cảnh khớp thì gửi lại một lần; lệch thì bật trạng thái
 *   lệch tab và không gửi lại; làm mới lỗi thì xử lý lỗi đó như lỗi của refresh.
 * - Đang ở trạng thái lệch tab: chặn request nghiệp vụ ngay tại frontend.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith('/api/')) return next(request);

  const auth = inject(AuthService);
  const notifications = inject(NotificationService);
  const errors = inject(AuthErrorHandler);

  if (notifications.tabMismatch() && !request.url.startsWith(`${AUTH_API}/`)) {
    return throwError(() => tabMismatchError(request.url));
  }
  if (SELF_HANDLED_CALLS.some((url) => request.url.startsWith(url))) {
    return next(withAuthHeaders(request, auth));
  }

  const source: AuthErrorSource = SELECT_CALLS.some((url) => request.url.startsWith(url)) ? 'select' : 'request';
  const startedAt = auth.authGeneration();

  return next(withAuthHeaders(request, auth)).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || startedAt !== auth.authGeneration()) return throwError(() => error);

      const action = resolveAuthErrorAction(error.status, toApiError(error).code, source);
      if (action.kind !== 'refresh-and-retry') {
        errors.handle(action, error);
        return throwError(() => error);
      }
      return refreshThenRetry({ auth, notifications, errors }, request, next, error, source, startedAt);
    }),
  );
};

interface InterceptorDeps {
  auth: AuthService;
  notifications: NotificationService;
  errors: AuthErrorHandler;
}

/** Chạy ngoài ngữ cảnh DI (trong `catchError`), nên nhận sẵn các service thay vì gọi `inject()`. */
function refreshThenRetry(
  { auth, notifications, errors }: InterceptorDeps,
  request: HttpRequest<unknown>,
  next: HttpHandlerFn,
  originalError: HttpErrorResponse,
  source: AuthErrorSource,
  startedAt: number,
): Observable<HttpEvent<unknown>> {
  return auth.refresh().pipe(
    catchError((refreshError: unknown) => {
      if (startedAt === auth.authGeneration()) {
        const status = refreshError instanceof HttpErrorResponse ? refreshError.status : -1;
        errors.handle(resolveAuthErrorAction(status, toApiError(refreshError).code, 'refresh'), refreshError);
      }
      return throwError(() => refreshError);
    }),
    switchMap((result) => {
      // Tab vừa tự đổi phiên trong lúc chờ: request cũ thuộc ngữ cảnh cũ, không gửi lại.
      if (result.discarded || startedAt !== auth.authGeneration()) return throwError(() => originalError);
      if (result.contextChanged) {
        notifications.raiseTabMismatch();
        return throwError(() => originalError);
      }
      return next(withAuthHeaders(request, auth)).pipe(
        catchError((retryError: unknown) => {
          if (retryError instanceof HttpErrorResponse && startedAt === auth.authGeneration()) {
            const action = resolveAuthErrorAction(retryError.status, toApiError(retryError).code, source);
            // Vừa làm mới xong mà vẫn báo hết hạn: không làm mới lần hai.
            errors.handle(action.kind === 'refresh-and-retry' ? { kind: 'logout', reason: 'expired' } : action, retryError);
          }
          return throwError(() => retryError);
        }),
      );
    }),
  );
}

function withAuthHeaders(request: HttpRequest<unknown>, auth: AuthService): HttpRequest<unknown> {
  const headers: Record<string, string> = {};
  const token = auth.accessToken();
  if (token && !NO_BEARER_CALLS.some((url) => request.url.startsWith(url))) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  const tenantId = auth.tabContext()?.tenantId;
  if (tenantId && auth.user()?.roleCode !== SUPER_ADMIN_ROLE) {
    headers['X-Tenant-Id'] = tenantId;
  }
  return Object.keys(headers).length ? request.clone({ setHeaders: headers }) : request;
}

function tabMismatchError(url: string): HttpErrorResponse {
  return new HttpErrorResponse({
    status: 409,
    statusText: 'Conflict',
    url,
    error: { success: false, error: { code: TAB_CONTEXT_MISMATCH, message: TAB_MISMATCH_MESSAGE } },
  });
}
