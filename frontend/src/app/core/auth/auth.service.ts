import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { EMPTY, Observable, Subject, catchError, defer, filter, finalize, map, of, shareReplay, takeUntil, tap, TimeoutError, timeout } from 'rxjs';

import { ApiSuccess } from '../models/api.models';
import { AuthPayload, AuthSession, RefreshResult, SUPER_ADMIN_ROLE, TabContext, TenantSummary, LogoutReason } from '../models/auth.models';
import { Branch } from '../models/branch.models';
import { NotificationService } from '../notify/notification.service';
import { toApiError } from './api-error';
import { resolveAuthErrorAction } from './auth-error-policy';

export const AUTH_API = '/api/v1/auth';
/** Quá thời gian này khi mở trang thì bỏ qua khôi phục phiên và hiện màn đăng nhập. */
export const RESTORE_TIMEOUT_MS = 8000;
/** Danh sách nhà xe của tab (không chứa token), để còn "Đổi nhà xe" sau khi tải lại trang. */
export const TENANTS_STORAGE_KEY = 'car-rental.tenants';

/**
 * Giữ phiên đăng nhập của tab. Access token chỉ nằm trong biến của service (bộ nhớ), không ghi
 * `localStorage`/`sessionStorage`. Refresh token nằm trong cookie HttpOnly nên frontend không đọc được,
 * chỉ gọi `refresh-token` để trình duyệt tự gửi kèm.
 *
 * Cookie refresh dùng chung giữa các tab, access token thì riêng từng tab. Vì vậy service giữ
 * `tabContext` (người dùng, nhà xe, chi nhánh của tab này) và không để `refresh()` ghi đè nó:
 * nếu tab khác đã đổi ngữ cảnh, kết quả refresh sẽ khác `tabContext` và bị từ chối.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly notifications = inject(NotificationService);

  private accessTokenValue: string | null = null;
  private refreshInFlight$: Observable<RefreshResult> | null = null;
  private logoutInFlight$: Observable<boolean> | null = null;
  private readonly logoutStarted = new Subject<void>();
  /** Tăng mỗi khi tab tự đổi phiên (đăng nhập, chọn nhà xe, chọn chi nhánh, xóa phiên). */
  private generation = 0;
  /** Tăng mỗi khi màn chi nhánh cập nhật danh sách chi nhánh trong phiên. */
  private branchRevision = 0;
  private readonly restoreFailureState = signal<LogoutReason | null>(null);
  /** Lý do không khôi phục được phiên khi tải trang, để màn đăng nhập giải thích. */
  readonly restoreFailure = this.restoreFailureState.asReadonly();

  private readonly sessionState = signal<AuthSession | null>(null);
  private readonly tabContextState = signal<TabContext | null>(null);

  readonly session = this.sessionState.asReadonly();
  readonly tabContext = this.tabContextState.asReadonly();
  readonly user = computed(() => this.sessionState()?.user ?? null);
  readonly availableTenants = computed(() => this.sessionState()?.availableTenants ?? []);
  readonly isSuperAdmin = computed(() => this.user()?.roleCode === SUPER_ADMIN_ROLE);
  readonly canChangeBranch = computed(() => {
    const user = this.user();
    return user?.assignedBranches?.some((branch) => branch.branchId !== user.activeBranchId) ?? false;
  });
  readonly canChangeTenant = computed(() => this.availableTenants().length > 1);

  accessToken(): string | null {
    return this.accessTokenValue;
  }

  /** Số hiệu phiên hiện tại, để biết phiên đã đổi trong lúc chờ một request. */
  authGeneration(): number {
    return this.generation;
  }

  syncBranch(branch: Pick<Branch, 'id' | 'name' | 'address' | 'isActive'>, startedAt: number): void {
    const session = this.sessionState();
    if (!session?.user.tenantId || startedAt !== this.generation) return;

    const assigned = session.user.assignedBranches ?? [];
    const existing = assigned.find((item) => item.branchId === branch.id);
    // Auth cấp mọi chi nhánh hoạt động cho chủ nhà xe. Các vai trò khác cần được phân công.
    if (!existing && (!branch.isActive || session.user.roleCode !== 'TENANT_ADMIN')) return;
    if (branch.isActive && existing?.branchName === branch.name && existing?.address === branch.address) return;

    const summary = { branchId: branch.id, branchName: branch.name, address: branch.address };
    const assignedBranches = !branch.isActive
      ? assigned.filter((item) => item.branchId !== branch.id)
      : existing
        ? assigned.map((item) => item.branchId === branch.id ? summary : item)
        : [...assigned, summary];
    this.branchRevision++;

    this.sessionState.set({ ...session, user: { ...session.user, assignedBranches } });
  }

  login(email: string, password: string): Observable<AuthPayload> {
    return this.changeContext('login', { email, password });
  }

  selectTenant(tenantId: string): Observable<AuthPayload> {
    return this.changeContext('select-tenant', { tenantId });
  }

  switchBranch(activeBranchId: string): Observable<AuthPayload> {
    return this.changeContext('switch-branch', { activeBranchId });
  }

  /**
   * Cấp lại access token từ cookie. Nhiều request cùng gọi dùng chung một lần gọi.
   * - Tab chưa có ngữ cảnh (khởi động trang): nhận luôn ngữ cảnh trong token mới.
   * - Ngữ cảnh khớp: dùng token mới.
   * - Ngữ cảnh khác (`contextChanged`): giữ nguyên phiên của tab, để bộ chặn HTTP bật trạng thái lệch.
   * - Tab đã tự đổi phiên trong lúc chờ (`discarded`): bỏ kết quả, không ghi đè token mới hơn.
   */
  refresh(): Observable<RefreshResult> {
    if (!this.refreshInFlight$) {
      const startedAt = this.generation;
      const revision = this.branchRevision;
      this.refreshInFlight$ = this.http.post<ApiSuccess<AuthPayload>>(`${AUTH_API}/refresh-token`, {}).pipe(
        map((response) => this.acceptRefresh(response.data, startedAt, revision)),
        finalize(() => (this.refreshInFlight$ = null)),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    }
    return this.refreshInFlight$;
  }

  /** Khôi phục phiên khi tải lại trang. Chưa có cookie hợp lệ là chuyện bình thường, nên không báo lỗi. */
  restoreSession(): Observable<boolean> {
    return this.refresh().pipe(
      timeout(RESTORE_TIMEOUT_MS),
      map((result) => !result.contextChanged && !result.discarded),
      catchError((error: unknown) => {
        // Kết quả về sau khi đã bỏ cuộc không được tự dựng lại phiên.
        if (error instanceof TimeoutError) this.generation++;
        this.restoreFailureState.set(restoreFailureOf(error));
        return of(false);
      }),
    );
  }

  /** Chỉ xóa phiên cục bộ khi backend đã xác nhận đăng xuất. */
  logout(): Observable<boolean> {
    return defer(() => {
      this.logoutInFlight$ ??= defer(() => {
        this.generation++;
        this.logoutStarted.next();
        return this.http.post(`${AUTH_API}/logout`, {}).pipe(
          map(() => {
            this.clearSession();
            return true;
          }),
          catchError(() => {
            this.notifications.show('Chưa đăng xuất được. Vui lòng thử lại.', 'error');
            return of(false);
          }),
        );
      }).pipe(
        finalize(() => (this.logoutInFlight$ = null)),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
      return this.logoutInFlight$;
    });
  }

  clearSession(): void {
    this.generation++;
    this.accessTokenValue = null;
    this.sessionState.set(null);
    this.tabContextState.set(null);
    forgetTenants();
    this.notifications.clearTabMismatch();
  }

  private changeContext(path: string, body: object): Observable<AuthPayload> {
    return defer(() => {
      if (this.logoutInFlight$) return EMPTY;
      const startedAt = this.generation;
      return this.http.post<ApiSuccess<AuthPayload>>(`${AUTH_API}/${path}`, body).pipe(
        takeUntil(this.logoutStarted),
        filter(() => startedAt === this.generation),
        map((response) => response.data),
        tap((payload) => {
          this.generation++;
          // Đăng nhập mới: danh sách của lần đăng nhập trước không còn giá trị.
          if (path === 'login') forgetTenants();
          this.apply(payload);
          this.tabContextState.set(contextOf(payload));
          // Tab vừa tự chọn ngữ cảnh mới nên đã khớp lại với phiên.
          this.notifications.clearTabMismatch();
          this.restoreFailureState.set(null);
        }),
      );
    });
  }

  private acceptRefresh(payload: AuthPayload, startedAt: number, revision: number): RefreshResult {
    if (startedAt !== this.generation) {
      return { payload, contextChanged: false, discarded: true };
    }

    const current = this.tabContextState();
    if (!current) {
      this.apply(payload);
      this.tabContextState.set(contextOf(payload));
      return { payload, contextChanged: false, discarded: false };
    }

    if (!sameContext(current, contextOf(payload))) {
      return { payload, contextChanged: true, discarded: false };
    }

    this.apply(this.keepNewerBranches(payload, revision));
    return { payload, contextChanged: false, discarded: false };
  }

  /** Refresh bắt đầu trước khi chi nhánh được cập nhật thì mang danh sách cũ: giữ danh sách đang có. */
  private keepNewerBranches(payload: AuthPayload, revision: number): AuthPayload {
    const current = this.sessionState();
    if (!current || revision === this.branchRevision) return payload;
    return { ...payload, user: { ...payload.user, assignedBranches: current.user.assignedBranches } };
  }

  private apply(payload: AuthPayload): void {
    const previous = this.sessionState();
    const sameUser = previous?.user.id === payload.user.id;
    // Phản hồi không kèm danh sách nhà xe (ví dụ sau select-tenant): giữ danh sách cũ của cùng người dùng để còn "đổi nhà xe".
    // `refresh-token` trả null khi đã chọn nhà xe, nên sau khi tải lại trang phải lấy từ bản lưu của tab.
    const keptTenants = sameUser ? (previous?.availableTenants ?? []) : recallTenants(payload.user.id);
    const tenants = payload.availableTenants?.length ? payload.availableTenants : keptTenants;
    rememberTenants(payload.user.id, tenants);

    this.accessTokenValue = payload.accessToken;
    this.sessionState.set({
      user: payload.user,
      availableTenants: tenants,
      expiresAt: Date.now() + payload.expiresIn * 1000,
    });
  }
}

// Trình duyệt có thể chặn `sessionStorage`; khi đó chỉ mất tiện ích đổi nhà xe sau khi tải lại.
function rememberTenants(userId: string, tenants: TenantSummary[]): void {
  try {
    if (tenants.length) sessionStorage.setItem(TENANTS_STORAGE_KEY, JSON.stringify({ userId, tenants }));
    else sessionStorage.removeItem(TENANTS_STORAGE_KEY);
  } catch {
    return;
  }
}

function recallTenants(userId: string): TenantSummary[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(TENANTS_STORAGE_KEY) ?? 'null') as {
      userId: string;
      tenants: TenantSummary[];
    } | null;
    return saved?.userId === userId ? saved.tenants : [];
  } catch {
    return [];
  }
}

function forgetTenants(): void {
  try {
    sessionStorage.removeItem(TENANTS_STORAGE_KEY);
  } catch {
    return;
  }
}

/** Chỉ giải thích các lý do người dùng cần biết; chưa có cookie hay hết hạn thì im lặng. */
function restoreFailureOf(error: unknown): LogoutReason | null {
  if (!(error instanceof HttpErrorResponse)) return null;
  const action = resolveAuthErrorAction(error.status, toApiError(error).code, 'refresh');
  return action.kind === 'logout' && action.reason !== 'expired' ? action.reason : null;
}

function contextOf(payload: AuthPayload): TabContext {
  return { userId: payload.user.id, tenantId: payload.user.tenantId, branchId: payload.user.activeBranchId };
}

function sameContext(a: TabContext, b: TabContext): boolean {
  return a.userId === b.userId && a.tenantId === b.tenantId && a.branchId === b.branchId;
}
