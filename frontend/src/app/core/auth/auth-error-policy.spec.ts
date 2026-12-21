import { resolveAuthErrorAction } from './auth-error-policy';

describe('resolveAuthErrorAction', () => {
  describe('lỗi của request nghiệp vụ', () => {
    it('should_refresh_and_retry_when_the_access_token_expired', () => {
      expect(resolveAuthErrorAction(401, 'AUTH_TOKEN_EXPIRED', 'request')).toEqual({ kind: 'refresh-and-retry' });
    });

    it('should_log_out_as_expired_when_the_token_is_missing_or_malformed', () => {
      expect(resolveAuthErrorAction(401, 'AUTH_UNAUTHORIZED', 'request')).toEqual({ kind: 'logout', reason: 'expired' });
    });

    it('should_log_out_as_revoked_when_the_session_was_revoked', () => {
      expect(resolveAuthErrorAction(401, 'AUTH_SESSION_REVOKED', 'request')).toEqual({ kind: 'logout', reason: 'revoked' });
    });

    it('should_log_out_as_locked_when_the_account_is_locked', () => {
      expect(resolveAuthErrorAction(401, 'AUTH_ACCOUNT_LOCKED', 'request')).toEqual({ kind: 'logout', reason: 'locked' });
    });

    it('should_go_to_select_tenant_when_tenant_access_is_denied', () => {
      expect(resolveAuthErrorAction(403, 'TENANT_ACCESS_DENIED', 'request')).toEqual({ kind: 'select-tenant' });
    });

    it('should_go_to_select_branch_when_branch_access_is_denied', () => {
      expect(resolveAuthErrorAction(403, 'BRANCH_ACCESS_DENIED', 'request')).toEqual({ kind: 'select-branch' });
    });

    it('should_stay_and_show_a_toast_when_a_permission_is_missing', () => {
      expect(resolveAuthErrorAction(403, 'AUTH_FORBIDDEN', 'request')).toEqual({ kind: 'forbidden-toast' });
    });

    it('should_flag_tab_mismatch_when_the_backend_reports_a_tenant_context_mismatch', () => {
      expect(resolveAuthErrorAction(409, 'TENANT_CONTEXT_MISMATCH', 'request')).toEqual({ kind: 'tab-mismatch' });
    });

    it('should_pass_business_conflicts_through_to_the_component', () => {
      expect(resolveAuthErrorAction(409, 'TENANT_DOMAIN_ALREADY_EXISTS', 'request')).toEqual({ kind: 'pass-through' });
    });

    it('should_pass_network_errors_through_to_the_component', () => {
      expect(resolveAuthErrorAction(0, 'NETWORK', 'request')).toEqual({ kind: 'pass-through' });
    });
  });

  describe('lỗi của refresh-token', () => {
    it('should_log_out_as_expired_when_the_refresh_token_expired', () => {
      expect(resolveAuthErrorAction(401, 'AUTH_TOKEN_EXPIRED', 'refresh')).toEqual({ kind: 'logout', reason: 'expired' });
    });

    it('should_log_out_as_expired_when_the_refresh_cookie_is_missing_or_invalid', () => {
      expect(resolveAuthErrorAction(401, 'AUTH_UNAUTHORIZED', 'refresh')).toEqual({ kind: 'logout', reason: 'expired' });
    });

    it('should_keep_the_revoked_reason_from_the_refresh_response', () => {
      expect(resolveAuthErrorAction(401, 'AUTH_SESSION_REVOKED', 'refresh')).toEqual({ kind: 'logout', reason: 'revoked' });
    });

    it('should_keep_the_locked_reason_from_the_refresh_response', () => {
      expect(resolveAuthErrorAction(401, 'AUTH_ACCOUNT_LOCKED', 'refresh')).toEqual({ kind: 'logout', reason: 'locked' });
    });

    it('should_ask_to_log_in_again_when_refresh_loses_the_tenant', () => {
      expect(resolveAuthErrorAction(403, 'TENANT_ACCESS_DENIED', 'refresh')).toEqual({ kind: 'logout', reason: 'tenant-lost' });
    });

    it('should_ask_to_log_in_again_when_refresh_loses_the_branch', () => {
      expect(resolveAuthErrorAction(403, 'BRANCH_ACCESS_DENIED', 'refresh')).toEqual({ kind: 'logout', reason: 'branch-lost' });
    });
  });

  describe('lỗi của màn đăng nhập và màn chọn', () => {
    it('should_leave_wrong_credentials_to_the_login_form', () => {
      expect(resolveAuthErrorAction(401, 'AUTH_UNAUTHORIZED', 'login')).toEqual({ kind: 'pass-through' });
    });

    it('should_leave_a_user_without_tenant_to_the_login_form', () => {
      expect(resolveAuthErrorAction(403, 'TENANT_ACCESS_DENIED', 'login')).toEqual({ kind: 'pass-through' });
    });

    it('should_stay_on_the_select_screen_when_the_chosen_tenant_is_denied', () => {
      expect(resolveAuthErrorAction(403, 'TENANT_ACCESS_DENIED', 'select')).toEqual({ kind: 'pass-through' });
    });

    it('should_still_refresh_when_the_token_expires_on_the_select_screen', () => {
      expect(resolveAuthErrorAction(401, 'AUTH_TOKEN_EXPIRED', 'select')).toEqual({ kind: 'refresh-and-retry' });
    });
  });
});
