import { AUTH_ERROR_CODES, LogoutReason } from '../models/auth.models';

/** Nơi phát sinh lỗi. Cùng một mã có cách xử lý khác nhau tùy nơi. */
export type AuthErrorSource = 'request' | 'refresh' | 'login' | 'select';

export type AuthErrorAction =
  | { kind: 'refresh-and-retry' }
  | { kind: 'logout'; reason: LogoutReason }
  | { kind: 'select-tenant' }
  | { kind: 'select-branch' }
  | { kind: 'forbidden-toast' }
  | { kind: 'tab-mismatch' }
  | { kind: 'pass-through' };

const PASS_THROUGH: AuthErrorAction = { kind: 'pass-through' };

/**
 * Bảng xử lý lỗi auth của frontend (mục 4.1 của plan frontend, dựa trên Hình 6 tài liệu luồng auth).
 * Hàm thuần, không phụ thuộc DI, để test từng dòng.
 */
export function resolveAuthErrorAction(status: number, code: string, source: AuthErrorSource): AuthErrorAction {
  // Màn đăng nhập tự hiện mọi lỗi của nó (sai mật khẩu, bị khóa, chưa thuộc nhà xe nào).
  if (source === 'login') return PASS_THROUGH;

  if (status === 401) return unauthorizedAction(code, source);
  if (status === 403) return forbiddenAction(code, source);
  if (status === 409 && code === AUTH_ERROR_CODES.tenantContextMismatch) return { kind: 'tab-mismatch' };
  return PASS_THROUGH;
}

function unauthorizedAction(code: string, source: AuthErrorSource): AuthErrorAction {
  switch (code) {
    case AUTH_ERROR_CODES.tokenExpired:
      // Refresh token cũng hết hạn thì không còn cách làm mới.
      return source === 'refresh' ? { kind: 'logout', reason: 'expired' } : { kind: 'refresh-and-retry' };
    case AUTH_ERROR_CODES.sessionRevoked:
      return { kind: 'logout', reason: 'revoked' };
    case AUTH_ERROR_CODES.accountLocked:
      return { kind: 'logout', reason: 'locked' };
    default:
      // AUTH_UNAUTHORIZED và mã lạ: thiếu Bearer, JWT sai định dạng hoặc chữ ký, thiếu cookie refresh.
      return { kind: 'logout', reason: 'expired' };
  }
}

function forbiddenAction(code: string, source: AuthErrorSource): AuthErrorAction {
  // Refresh trả 403 thì không có token mới, nên không gọi được API chọn lại: phải đăng nhập lại.
  if (source === 'refresh') {
    if (code === AUTH_ERROR_CODES.tenantAccessDenied) return { kind: 'logout', reason: 'tenant-lost' };
    if (code === AUTH_ERROR_CODES.branchAccessDenied) return { kind: 'logout', reason: 'branch-lost' };
    return { kind: 'logout', reason: 'expired' };
  }
  // Màn chọn nhà xe/chi nhánh: mục vừa chọn bị khóa hoặc mất quyền thì ở lại màn đó để chọn mục khác.
  if (source === 'select') return PASS_THROUGH;

  switch (code) {
    case AUTH_ERROR_CODES.tenantAccessDenied:
      return { kind: 'select-tenant' };
    case AUTH_ERROR_CODES.branchAccessDenied:
      return { kind: 'select-branch' };
    case AUTH_ERROR_CODES.forbidden:
      return { kind: 'forbidden-toast' };
    default:
      return PASS_THROUGH;
  }
}
