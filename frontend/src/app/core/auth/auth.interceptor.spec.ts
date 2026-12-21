import { HttpClient, HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { UserInfo } from '../models/auth.models';
import { NotificationService } from '../notify/notification.service';
import { authPayload, failure, success } from '../testing/auth-fixtures';
import { ROUTES } from './auth-routing';
import { authInterceptor } from './auth.interceptor';
import { AUTH_API, AuthService } from './auth.service';

const PROTECTED_URL = '/api/v1/tenants';
const UNAUTHORIZED = { status: 401, statusText: 'Unauthorized' };
const FORBIDDEN = { status: 403, statusText: 'Forbidden' };
const CONFLICT = { status: 409, statusText: 'Conflict' };

const tenantUser: Partial<UserInfo> = { id: 'u1', tenantId: 'A', roleCode: 'STAFF' };

describe('authInterceptor', () => {
  let auth: AuthService;
  let notifications: NotificationService;
  let http: HttpTestingController;
  let client: HttpClient;
  let router: { navigate: ReturnType<typeof vi.fn>; navigateByUrl: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    router = { navigate: vi.fn(), navigateByUrl: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: Router, useValue: router },
      ],
    });
    auth = TestBed.inject(AuthService);
    notifications = TestBed.inject(NotificationService);
    http = TestBed.inject(HttpTestingController);
    client = TestBed.inject(HttpClient);
  });

  afterEach(() => http.verify());

  function loginAs(user: Partial<UserInfo> = tenantUser, accessToken = 'old-token'): void {
    auth.login('user@example.com', 'secret').subscribe();
    http.expectOne(`${AUTH_API}/login`).flush(success(authPayload({ accessToken, user })));
  }

  function callProtected(): { error?: HttpErrorResponse; body?: unknown } {
    const outcome: { error?: HttpErrorResponse; body?: unknown } = {};
    client.get(PROTECTED_URL).subscribe({ next: (body) => (outcome.body = body), error: (error) => (outcome.error = error) });
    return outcome;
  }

  describe('gắn header', () => {
    it('should_add_bearer_token_and_tenant_header_for_a_tenant_user', () => {
      loginAs();

      client.get(PROTECTED_URL).subscribe();

      const request = http.expectOne(PROTECTED_URL);
      expect(request.request.headers.get('Authorization')).toBe('Bearer old-token');
      expect(request.request.headers.get('X-Tenant-Id')).toBe('A');
      request.flush({});
    });

    it('should_not_add_the_tenant_header_for_super_admin', () => {
      loginAs({ id: 'sa', roleCode: 'SUPER_ADMIN', tenantId: null });

      client.get(PROTECTED_URL).subscribe();

      const request = http.expectOne(PROTECTED_URL);
      expect(request.request.headers.has('X-Tenant-Id')).toBe(false);
      request.flush({});
    });

    it('should_not_add_bearer_token_to_refresh_calls', () => {
      loginAs();

      client.post(`${AUTH_API}/refresh-token`, {}).subscribe();

      const request = http.expectOne(`${AUTH_API}/refresh-token`);
      expect(request.request.headers.has('Authorization')).toBe(false);
      request.flush(success(authPayload()));
    });

    it('should_not_touch_requests_outside_the_backend_api', () => {
      loginAs();

      client.get('/assets/logo.svg').subscribe();

      const request = http.expectOne('/assets/logo.svg');
      expect(request.request.headers.has('Authorization')).toBe(false);
      request.flush('');
    });
  });

  describe('token hết hạn', () => {
    it('should ignore an expired response from the previous tenant without refreshing or retrying', () => {
      loginAs();
      const outcome = callProtected();
      const previousRequest = http.expectOne(PROTECTED_URL);
      auth.selectTenant('B').subscribe();
      http.expectOne(`${AUTH_API}/select-tenant`).flush(success(authPayload({
        accessToken: 'token-b', user: { ...tenantUser, tenantId: 'B' },
      })));

      previousRequest.flush(failure('AUTH_TOKEN_EXPIRED', 'x'), UNAUTHORIZED);

      http.expectNone(`${AUTH_API}/refresh-token`);
      http.expectNone(PROTECTED_URL);
      expect(outcome.error?.status).toBe(401);
      expect(auth.accessToken()).toBe('token-b');
    });

    it('should keep the new session if a previous refresh fails after switching tenants', () => {
      loginAs();
      callProtected();
      http.expectOne(PROTECTED_URL).flush(failure('AUTH_TOKEN_EXPIRED', 'x'), UNAUTHORIZED);
      const previousRefresh = http.expectOne(`${AUTH_API}/refresh-token`);
      auth.selectTenant('B').subscribe();
      http.expectOne(`${AUTH_API}/select-tenant`).flush(success(authPayload({
        accessToken: 'token-b', user: { ...tenantUser, tenantId: 'B' },
      })));

      previousRefresh.flush(failure('TENANT_ACCESS_DENIED', 'x'), FORBIDDEN);

      expect(auth.accessToken()).toBe('token-b');
      expect(router.navigate).not.toHaveBeenCalled();
      http.expectNone(PROTECTED_URL);
    });

    it('should_refresh_once_and_retry_once_when_the_context_is_unchanged', () => {
      loginAs();
      const outcome = callProtected();

      http.expectOne(PROTECTED_URL).flush(failure('AUTH_TOKEN_EXPIRED', 'x'), UNAUTHORIZED);
      http.expectOne(`${AUTH_API}/refresh-token`).flush(success(authPayload({ accessToken: 'new-token', user: tenantUser })));
      const retry = http.expectOne(PROTECTED_URL);
      expect(retry.request.headers.get('Authorization')).toBe('Bearer new-token');
      retry.flush({ ok: true });

      expect(outcome.body).toEqual({ ok: true });
    });

    it('should_share_one_refresh_between_two_expired_requests', () => {
      loginAs();
      callProtected();
      callProtected();

      http.match(PROTECTED_URL).forEach((request) => request.flush(failure('AUTH_TOKEN_EXPIRED', 'x'), UNAUTHORIZED));
      http.expectOne(`${AUTH_API}/refresh-token`).flush(success(authPayload({ accessToken: 'new-token', user: tenantUser })));

      const retries = http.match(PROTECTED_URL);
      expect(retries.length).toBe(2);
      retries.forEach((request) => request.flush({}));
    });

    it('should_log_out_instead_of_refreshing_twice_when_the_retry_expires_again', () => {
      loginAs();
      const outcome = callProtected();

      http.expectOne(PROTECTED_URL).flush(failure('AUTH_TOKEN_EXPIRED', 'x'), UNAUTHORIZED);
      http.expectOne(`${AUTH_API}/refresh-token`).flush(success(authPayload({ accessToken: 'new-token', user: tenantUser })));
      http.expectOne(PROTECTED_URL).flush(failure('AUTH_TOKEN_EXPIRED', 'x'), UNAUTHORIZED);

      expect(outcome.error?.status).toBe(401);
      expect(auth.session()).toBeNull();
      expect(router.navigate).toHaveBeenCalledWith([ROUTES.login], { queryParams: { reason: 'expired' } });
    });

    it('should_not_retry_and_should_flag_the_tab_when_refresh_returns_another_tenant', () => {
      loginAs();
      const outcome = callProtected();

      http.expectOne(PROTECTED_URL).flush(failure('AUTH_TOKEN_EXPIRED', 'x'), UNAUTHORIZED);
      http
        .expectOne(`${AUTH_API}/refresh-token`)
        .flush(success(authPayload({ accessToken: 'token-b', user: { ...tenantUser, tenantId: 'B' } })));

      http.expectNone(PROTECTED_URL);
      expect(outcome.error?.status).toBe(401);
      expect(notifications.tabMismatch()).toBe(true);
      expect(auth.accessToken()).toBe('old-token');
    });

    it('should_ask_to_log_in_again_when_refresh_loses_the_tenant', () => {
      loginAs();
      callProtected();

      http.expectOne(PROTECTED_URL).flush(failure('AUTH_TOKEN_EXPIRED', 'x'), UNAUTHORIZED);
      http.expectOne(`${AUTH_API}/refresh-token`).flush(failure('TENANT_ACCESS_DENIED', 'Nhà xe đã bị khóa'), FORBIDDEN);

      expect(auth.session()).toBeNull();
      expect(router.navigate).toHaveBeenCalledWith([ROUTES.login], { queryParams: { reason: 'tenant-lost' } });
    });

    it('should_keep_the_revoked_reason_when_refresh_reports_a_revoked_session', () => {
      loginAs();
      callProtected();

      http.expectOne(PROTECTED_URL).flush(failure('AUTH_TOKEN_EXPIRED', 'x'), UNAUTHORIZED);
      http.expectOne(`${AUTH_API}/refresh-token`).flush(failure('AUTH_SESSION_REVOKED', 'x'), UNAUTHORIZED);

      expect(router.navigate).toHaveBeenCalledWith([ROUTES.login], { queryParams: { reason: 'revoked' } });
    });
  });

  describe('lỗi auth khác', () => {
    it('should_log_out_without_refreshing_when_the_session_was_revoked', () => {
      loginAs();
      callProtected();

      http.expectOne(PROTECTED_URL).flush(failure('AUTH_SESSION_REVOKED', 'x'), UNAUTHORIZED);

      http.expectNone(`${AUTH_API}/refresh-token`);
      expect(auth.session()).toBeNull();
      expect(router.navigate).toHaveBeenCalledWith([ROUTES.login], { queryParams: { reason: 'revoked' } });
    });

    it('should_go_to_select_tenant_and_keep_the_session_when_tenant_access_is_denied', () => {
      loginAs();
      callProtected();

      http.expectOne(PROTECTED_URL).flush(failure('TENANT_ACCESS_DENIED', 'Nhà xe đã bị khóa'), FORBIDDEN);

      expect(router.navigateByUrl).toHaveBeenCalledWith(ROUTES.selectTenant);
      expect(auth.session()).not.toBeNull();
      expect(notifications.toasts()[0]?.message).toBe('Nhà xe đã bị khóa');
    });

    it('should_flag_the_tab_when_the_backend_reports_a_context_mismatch', () => {
      loginAs();
      const outcome = callProtected();

      http.expectOne(PROTECTED_URL).flush(failure('TENANT_CONTEXT_MISMATCH', 'x'), CONFLICT);

      expect(notifications.tabMismatch()).toBe(true);
      expect(outcome.error?.status).toBe(409);
    });

    it('should_pass_validation_errors_to_the_caller_without_navigating', () => {
      loginAs();
      const outcome = callProtected();

      http
        .expectOne(PROTECTED_URL)
        .flush(failure('VALIDATION_ERROR', 'x', { name: 'Vui lòng nhập tên' }), { status: 400, statusText: 'Bad Request' });

      expect(outcome.error?.status).toBe(400);
      expect(router.navigate).not.toHaveBeenCalled();
      expect(router.navigateByUrl).not.toHaveBeenCalled();
    });

    it('should_leave_login_errors_to_the_login_screen', () => {
      let status = 0;
      client.post(`${AUTH_API}/login`, {}).subscribe({ error: (error) => (status = error.status) });

      http.expectOne(`${AUTH_API}/login`).flush(failure('AUTH_UNAUTHORIZED', 'x'), UNAUTHORIZED);

      http.expectNone(`${AUTH_API}/refresh-token`);
      expect(status).toBe(401);
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('should_stay_on_the_select_screen_when_the_chosen_tenant_is_denied', () => {
      loginAs({ id: 'u1', tenantId: null });
      let status = 0;
      auth.selectTenant('A').subscribe({ error: (error) => (status = error.status) });

      http.expectOne(`${AUTH_API}/select-tenant`).flush(failure('TENANT_ACCESS_DENIED', 'x'), FORBIDDEN);

      expect(status).toBe(403);
      expect(router.navigateByUrl).not.toHaveBeenCalled();
    });
  });

  describe('tab đang lệch', () => {
    it('should_block_business_requests_at_the_frontend', () => {
      loginAs();
      notifications.raiseTabMismatch();

      const outcome = callProtected();

      http.expectNone(PROTECTED_URL);
      expect(outcome.error?.error?.error?.code).toBe('TAB_CONTEXT_MISMATCH');
    });

    it('should_still_let_auth_calls_through', () => {
      loginAs();
      notifications.raiseTabMismatch();

      client.post(`${AUTH_API}/logout`, {}).subscribe();

      http.expectOne(`${AUTH_API}/logout`).flush(success('ok'));
    });
  });
});
