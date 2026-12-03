import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { RefreshResult, UserInfo } from '../models/auth.models';
import { NotificationService } from '../notify/notification.service';
import { authPayload, BRANCH_1, BRANCH_2, failure, success, TENANT_A, TENANT_B } from '../testing/auth-fixtures';
import { AUTH_API, AuthService, TENANTS_STORAGE_KEY, RESTORE_TIMEOUT_MS } from './auth.service';

const UNAUTHORIZED = { status: 401, statusText: 'Unauthorized' };

describe('AuthService', () => {
  let auth: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    sessionStorage.clear();
  });

  function loginAs(user: Partial<UserInfo>, accessToken = 'token-1'): void {
    auth.login('user@example.com', 'secret').subscribe();
    http.expectOne(`${AUTH_API}/login`).flush(success(authPayload({ accessToken, user })));
  }

  function refreshWith(user: Partial<UserInfo>, accessToken = 'token-2'): RefreshResult | undefined {
    let result: RefreshResult | undefined;
    auth.refresh().subscribe((value) => (result = value));
    http.expectOne(`${AUTH_API}/refresh-token`).flush(success(authPayload({ accessToken, user })));
    return result;
  }

  describe('phiên đăng nhập', () => {
    it('should_store_session_and_token_in_memory_after_login', () => {
      auth.login('user@example.com', 'secret').subscribe();

      const request = http.expectOne(`${AUTH_API}/login`);
      expect(request.request.body).toEqual({ email: 'user@example.com', password: 'secret' });
      request.flush(success(authPayload({ accessToken: 'token-1', user: { fullname: 'An' } })));

      expect(auth.accessToken()).toBe('token-1');
      expect(auth.user()?.fullname).toBe('An');
    });

    it('should_not_expose_the_access_token_through_the_session_signal_or_web_storage', () => {
      loginAs({}, 'token-1');

      expect(JSON.stringify(auth.session())).not.toContain('token-1');
      expect(JSON.stringify(localStorage)).not.toContain('token-1');
      expect(JSON.stringify(sessionStorage)).not.toContain('token-1');
    });

    it('should_compute_expiry_from_expires_in_seconds', () => {
      const before = Date.now();
      auth.login('user@example.com', 'secret').subscribe();
      http.expectOne(`${AUTH_API}/login`).flush(success(authPayload({ expiresIn: 900 })));

      const expiresAt = auth.session()?.expiresAt ?? 0;
      expect(expiresAt).toBeGreaterThanOrEqual(before + 900_000);
      expect(expiresAt).toBeLessThan(before + 900_000 + 5_000);
    });

    it('should_send_active_branch_id_when_switching_branch', () => {
      auth.switchBranch('branch-1').subscribe();

      const request = http.expectOne(`${AUTH_API}/switch-branch`);
      expect(request.request.body).toEqual({ activeBranchId: 'branch-1' });
      request.flush(success(authPayload()));
    });

    it('should_keep_no_session_when_login_is_rejected', () => {
      let failed = false;
      auth.login('user@example.com', 'wrong').subscribe({ error: () => (failed = true) });

      http.expectOne(`${AUTH_API}/login`).flush(failure('AUTH_UNAUTHORIZED', 'Sai mật khẩu'), UNAUTHORIZED);

      expect(failed).toBe(true);
      expect(auth.session()).toBeNull();
    });
  });

  describe('đồng bộ danh sách chi nhánh', () => {
    const branch = { id: BRANCH_1.branchId, name: 'Tên mới', address: 'Địa chỉ mới', isActive: true };

    it('updates the selected branch label without replacing the token or context', () => {
      loginAs({ tenantId: TENANT_A.tenantId, activeBranchId: BRANCH_1.branchId, assignedBranches: [BRANCH_1, BRANCH_2] });
      const context = auth.tabContext();

      auth.syncBranch(branch, auth.authGeneration());

      expect(auth.user()?.assignedBranches).toEqual([
        { branchId: branch.id, branchName: branch.name, address: branch.address }, BRANCH_2,
      ]);
      expect(auth.accessToken()).toBe('token-1');
      expect(auth.tabContext()).toBe(context);
    });

    it('lets a tenant admin select the first active branch', () => {
      loginAs({ tenantId: TENANT_A.tenantId, roleCode: 'TENANT_ADMIN', assignedBranches: [] });

      auth.syncBranch(branch, auth.authGeneration());

      expect(auth.user()?.assignedBranches?.map((item) => item.branchId)).toEqual([branch.id]);
      expect(auth.canChangeBranch()).toBe(true);
    });

    it('offers the one remaining branch when the selected branch is paused', () => {
      loginAs({ tenantId: TENANT_A.tenantId, activeBranchId: BRANCH_1.branchId, assignedBranches: [BRANCH_1, BRANCH_2] });

      auth.syncBranch({ ...branch, isActive: false }, auth.authGeneration());

      expect(auth.user()?.assignedBranches).toEqual([BRANCH_2]);
      expect(auth.user()?.activeBranchId).toBe(BRANCH_1.branchId);
      expect(auth.canChangeBranch()).toBe(true);
    });

    it('does not add an unassigned branch for another role with branch management permission', () => {
      loginAs({ tenantId: TENANT_A.tenantId, permissions: ['branch:manage'], assignedBranches: [BRANCH_2] });

      auth.syncBranch(branch, auth.authGeneration());

      expect(auth.user()?.assignedBranches).toEqual([BRANCH_2]);
    });

    it('ignores a branch response received after switching tenants', () => {
      const admin = { roleCode: 'TENANT_ADMIN', assignedBranches: [] };
      loginAs({ ...admin, tenantId: TENANT_A.tenantId });
      const startedAt = auth.authGeneration();
      auth.selectTenant(TENANT_B.tenantId).subscribe();
      http.expectOne(`${AUTH_API}/select-tenant`).flush(success(authPayload({ user: { ...admin, tenantId: TENANT_B.tenantId } })));

      auth.syncBranch(branch, startedAt);

      expect(auth.user()?.assignedBranches).toEqual([]);
    });
  });

  describe('danh sách nhà xe', () => {
    it('should_keep_previous_tenant_list_of_the_same_user_when_response_has_none', () => {
      auth.login('user@example.com', 'secret').subscribe();
      http.expectOne(`${AUTH_API}/login`).flush(success(authPayload({ availableTenants: [TENANT_A, TENANT_B] })));

      auth.selectTenant('tenant-a').subscribe();
      http
        .expectOne(`${AUTH_API}/select-tenant`)
        .flush(success(authPayload({ availableTenants: null, user: { tenantId: 'tenant-a' } })));

      expect(auth.availableTenants()).toEqual([TENANT_A, TENANT_B]);
    });

    it('should_drop_the_tenant_list_when_another_user_logs_in', () => {
      auth.login('a@example.com', 'secret').subscribe();
      http.expectOne(`${AUTH_API}/login`).flush(success(authPayload({ availableTenants: [TENANT_A, TENANT_B] })));

      auth.login('b@example.com', 'secret').subscribe();
      http
        .expectOne(`${AUTH_API}/login`)
        .flush(success(authPayload({ availableTenants: null, user: { id: 'user-2' } })));

      expect(auth.availableTenants()).toEqual([]);
    });
  });

  describe('danh sách nhà xe sau khi tải lại trang', () => {
    const saved = (userId: string) =>
      sessionStorage.setItem(TENANTS_STORAGE_KEY, JSON.stringify({ userId, tenants: [TENANT_A, TENANT_B] }));

    function restoreAs(userId: string): void {
      auth.restoreSession().subscribe();
      http
        .expectOne(`${AUTH_API}/refresh-token`)
        .flush(success(authPayload({ availableTenants: null, user: { id: userId, tenantId: 'tenant-a' } })));
    }

    it('should_restore_the_saved_list_of_the_same_user', () => {
      saved('user-1');

      restoreAs('user-1');

      expect(auth.canChangeTenant()).toBe(true);
    });

    it('should_ignore_a_saved_list_of_another_user', () => {
      saved('user-9');

      restoreAs('user-1');

      expect(auth.availableTenants()).toEqual([]);
    });

    it('should_forget_the_saved_list_when_the_session_is_cleared', () => {
      saved('user-1');

      auth.clearSession();

      expect(sessionStorage.getItem(TENANTS_STORAGE_KEY)).toBeNull();
    });
  });

  describe('ngữ cảnh tab', () => {
    it('should_take_the_tab_context_from_the_login_payload', () => {
      loginAs({ id: 'u1', tenantId: 'A' });

      expect(auth.tabContext()).toEqual({ userId: 'u1', tenantId: 'A', branchId: null });
    });

    it('should_update_the_branch_of_the_tab_context_after_switching_branch', () => {
      loginAs({ id: 'u1', tenantId: 'A' });

      auth.switchBranch('b1').subscribe();
      http
        .expectOne(`${AUTH_API}/switch-branch`)
        .flush(success(authPayload({ user: { id: 'u1', tenantId: 'A', activeBranchId: 'b1' } })));

      expect(auth.tabContext()?.branchId).toBe('b1');
    });

    it('should_use_the_new_token_when_refresh_keeps_the_same_context', () => {
      loginAs({ id: 'u1', tenantId: 'A' }, 'token-1');

      const result = refreshWith({ id: 'u1', tenantId: 'A' }, 'token-2');

      expect(result).toMatchObject({ contextChanged: false, discarded: false });
      expect(auth.accessToken()).toBe('token-2');
    });

    it('should_keep_the_old_token_and_context_when_refresh_returns_another_tenant', () => {
      loginAs({ id: 'u1', tenantId: 'A' }, 'token-1');

      const result = refreshWith({ id: 'u1', tenantId: 'B' }, 'token-2');

      expect(result?.contextChanged).toBe(true);
      expect(auth.accessToken()).toBe('token-1');
      expect(auth.tabContext()?.tenantId).toBe('A');
    });

    it('should_report_a_change_when_only_the_branch_differs', () => {
      loginAs({ id: 'u1', tenantId: 'A', activeBranchId: 'b1' });

      expect(refreshWith({ id: 'u1', tenantId: 'A', activeBranchId: 'b2' })?.contextChanged).toBe(true);
    });

    it('should_report_a_change_when_the_cookie_belongs_to_another_user', () => {
      loginAs({ id: 'u1', tenantId: 'A' });

      expect(refreshWith({ id: 'u2', tenantId: 'A' })?.contextChanged).toBe(true);
    });

    it('should_report_a_change_when_the_tab_is_still_choosing_a_tenant_and_another_tab_already_chose', () => {
      loginAs({ id: 'u1', tenantId: null });

      expect(refreshWith({ id: 'u1', tenantId: 'A' })?.contextChanged).toBe(true);
    });

    it('should_discard_a_refresh_result_that_arrives_after_the_tab_selected_another_tenant', () => {
      loginAs({ id: 'u1', tenantId: 'A' }, 'token-1');
      let result: RefreshResult | undefined;
      auth.refresh().subscribe((value) => (result = value));
      const pendingRefresh = http.expectOne(`${AUTH_API}/refresh-token`);

      auth.selectTenant('B').subscribe();
      http
        .expectOne(`${AUTH_API}/select-tenant`)
        .flush(success(authPayload({ accessToken: 'token-b', user: { id: 'u1', tenantId: 'B' } })));
      pendingRefresh.flush(success(authPayload({ accessToken: 'token-stale', user: { id: 'u1', tenantId: 'A' } })));

      expect(result?.discarded).toBe(true);
      expect(auth.accessToken()).toBe('token-b');
      expect(auth.tabContext()?.tenantId).toBe('B');
    });

    it('should_take_the_context_from_the_cookie_when_restoring_a_tab_without_context', () => {
      let restored: boolean | undefined;
      auth.restoreSession().subscribe((value) => (restored = value));

      http
        .expectOne(`${AUTH_API}/refresh-token`)
        .flush(success(authPayload({ user: { id: 'u1', tenantId: 'A', activeBranchId: 'b1' } })));

      expect(restored).toBe(true);
      expect(auth.tabContext()).toEqual({ userId: 'u1', tenantId: 'A', branchId: 'b1' });
    });
  });

  describe('làm mới token', () => {
    it('should_share_one_request_when_refresh_is_called_twice_at_the_same_time', () => {
      const results: string[] = [];
      auth.refresh().subscribe((result) => results.push(result.payload.accessToken));
      auth.refresh().subscribe((result) => results.push(result.payload.accessToken));

      http.expectOne(`${AUTH_API}/refresh-token`).flush(success(authPayload({ accessToken: 'fresh' })));

      expect(results).toEqual(['fresh', 'fresh']);
    });

    it('should_allow_a_new_refresh_request_after_the_previous_one_finished', () => {
      auth.refresh().subscribe();
      http.expectOne(`${AUTH_API}/refresh-token`).flush(success(authPayload()));

      auth.refresh().subscribe();

      http.expectOne(`${AUTH_API}/refresh-token`).flush(success(authPayload()));
    });

    it('should_report_not_restored_and_show_no_toast_when_there_is_no_refresh_cookie', () => {
      let restored: boolean | undefined;
      auth.restoreSession().subscribe((value) => (restored = value));

      http
        .expectOne(`${AUTH_API}/refresh-token`)
        .flush(failure('AUTH_UNAUTHORIZED', 'Không tìm thấy Refresh Token'), UNAUTHORIZED);

      expect(restored).toBe(false);
      expect(auth.session()).toBeNull();
      expect(TestBed.inject(NotificationService).toasts()).toEqual([]);
    });
  });

  describe('đăng xuất', () => {
    it('should_clear_local_session_after_logout', () => {
      loginAs({});

      auth.logout().subscribe();
      http.expectOne(`${AUTH_API}/logout`).flush({ success: true, data: 'ok' });

      expect(auth.session()).toBeNull();
      expect(auth.accessToken()).toBeNull();
    });

    it('should_report_a_failed_logout_and_allow_retry_without_discarding_the_session', () => {
      loginAs({});
      const outcomes: boolean[] = [];

      auth.logout().subscribe((success) => outcomes.push(success));
      http.expectOne(`${AUTH_API}/logout`).flush(null, { status: 500, statusText: 'Server Error' });

      expect(outcomes).toEqual([false]);
      expect(auth.accessToken()).toBe('token-1');
      expect(TestBed.inject(NotificationService).toasts().at(-1)?.message).toContain('Chưa đăng xuất được');

      auth.logout().subscribe((success) => outcomes.push(success));
      http.expectOne(`${AUTH_API}/logout`).flush(success('ok'));

      expect(outcomes).toEqual([false, true]);
      expect(auth.session()).toBeNull();
      expect(auth.accessToken()).toBeNull();
    });

    it('should_cancel_context_selection_and_prevent_another_selection_during_logout', () => {
      loginAs({ tenantId: TENANT_A.tenantId });
      const selected = vi.fn();
      const finished = vi.fn();
      auth.selectTenant(TENANT_B.tenantId).subscribe({ next: selected, complete: finished });
      const selection = http.expectOne(`${AUTH_API}/select-tenant`);

      auth.logout().subscribe();
      auth.switchBranch('branch-2').subscribe(selected);

      expect(selection.cancelled).toBe(true);
      expect(finished).toHaveBeenCalledOnce();
      http.expectNone(`${AUTH_API}/switch-branch`);
      http.expectOne(`${AUTH_API}/logout`).flush(success('ok'));
      expect(selected).not.toHaveBeenCalled();
      expect(auth.session()).toBeNull();
    });

    it('should_drop_tenant_list_tab_context_and_tab_mismatch_when_clearing_the_session', () => {
      auth.login('user@example.com', 'secret').subscribe();
      http.expectOne(`${AUTH_API}/login`).flush(success(authPayload({ availableTenants: [TENANT_A] })));
      const notifications = TestBed.inject(NotificationService);
      notifications.raiseTabMismatch();

      auth.clearSession();

      expect(auth.availableTenants()).toEqual([]);
      expect(auth.tabContext()).toBeNull();
      expect(notifications.tabMismatch()).toBe(false);
    });
  });

  describe('lỗi phát hiện khi review', () => {
    it('should_clear_the_tab_mismatch_after_the_tab_switches_branch_itself', () => {
      loginAs({ id: 'u1', tenantId: 'A' });
      const notifications = TestBed.inject(NotificationService);
      notifications.raiseTabMismatch();

      auth.switchBranch('b1').subscribe();
      http
        .expectOne(`${AUTH_API}/switch-branch`)
        .flush(success(authPayload({ user: { id: 'u1', tenantId: 'A', activeBranchId: 'b1' } })));

      expect(notifications.tabMismatch()).toBe(false);
    });

    it('should_remember_why_the_session_could_not_be_restored', () => {
      auth.restoreSession().subscribe();
      http.expectOne(`${AUTH_API}/refresh-token`).flush(failure('AUTH_SESSION_REVOKED', 'x'), UNAUTHORIZED);

      expect(auth.restoreFailure()).toBe('revoked');
    });

    it('should_give_up_restoring_after_the_timeout_and_ignore_a_late_answer', () => {
      vi.useFakeTimers();
      let restored: boolean | undefined;
      auth.restoreSession().subscribe((value) => (restored = value));
      const pending = http.expectOne(`${AUTH_API}/refresh-token`);

      vi.advanceTimersByTime(RESTORE_TIMEOUT_MS);
      pending.flush(success(authPayload()));
      vi.useRealTimers();

      expect(restored).toBe(false);
      expect(auth.session()).toBeNull();
    });

    it('should_keep_newer_branches_when_an_older_refresh_answers_late', () => {
      const branch = { branchId: 'b1', branchName: 'Cũ', address: null };
      const user = { id: 'u1', tenantId: 'A', roleCode: 'TENANT_ADMIN', assignedBranches: [branch] };
      loginAs(user);
      auth.refresh().subscribe();
      const pending = http.expectOne(`${AUTH_API}/refresh-token`);

      auth.syncBranch({ id: 'b1', name: 'Mới', address: null, isActive: true }, auth.authGeneration());
      pending.flush(success(authPayload({ user })));

      expect(auth.user()?.assignedBranches?.[0].branchName).toBe('Mới');
    });
  });
});
