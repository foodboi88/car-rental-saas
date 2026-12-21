# Implementation Plan: Frontend Angular nối backend `integration/2026-12`

> **Ngày:** 03/12/2026 · **Bản 2** (sửa theo review của Codex F19–F23, nhật ký 03/12 trong `docs/local/tenant-review-handoff.md`)
> **Nhánh:** `integration/2026-12` (code FE thêm thẳng vào nhánh này để nhánh đủ cả BE và FE)
> **Người làm:** AI dựng toàn bộ FE (quy tắc "không sinh code hoàn chỉnh" trong `CLAUDE.md` chỉ áp dụng cho backend). Người học review.
> **Nguồn code cũ:** thư mục `frontend/` ở commit `e47aed8` (nhánh `feature/huynq7-wip-2026-11-20`), bản mới nhất của FE. Plan cũ: `docs/plans/frontend/2026-10-19-frontend-auth-plan.md` ở cùng commit.
> **Chiến lược đã chốt:** cách A, dựng khung chạy được trước rồi làm từng luồng trọn vẹn: Nền → Auth → Nhà xe → (sau) Người dùng, Chi nhánh.

**Thay đổi so với bản 1**
| Review | Sửa ở |
|---|---|
| F19: ngữ cảnh tab đổi sau refresh, bản 1 vừa dừng gửi lại vừa chờ `409` | Chốt một luồng: FE so ngữ cảnh của tab (người dùng, nhà xe, chi nhánh) với kết quả refresh, lệch thì dừng gửi lại và bật trạng thái lệch. `409` từ backend là lưới an toàn. Mục 4.2, 5, T06, T09, E3, E16–E19 |
| F20: refresh trả `403` khi mất quyền nhà xe/chi nhánh, không còn token để chọn lại | Refresh lỗi `403` thì yêu cầu đăng nhập lại kèm lý do; `403` từ request nghiệp vụ khi token còn dùng được mới đưa về màn chọn; lỗi ngay trên màn chọn thì ở lại màn đó. Mục 4.1, T07, T10, E15 |
| F21: tạo tài khoản và lưu nhà xe là hai lần lưu riêng | Báo rõ đã tạo tài khoản, giữ người đã chọn khi lưu nhà xe lỗi, tìm kiếm có "Tải thêm" và bỏ phản hồi cũ. T14, T15, E21 |
| F22: phụ thuộc và mốc build | Thêm task chuẩn bị dữ liệu thử ở giai đoạn 1; tách task lớn; model mới chạy song song model cũ để build luôn qua; T11 sau T09; tiêu chí T20 rõ hơn. Mục 6–8, 11 |
| F23: gỡ chủ đồng thời và nâng STAFF/SALE thành chủ | FE chỉ hứa nút tắt khi còn 1 chủ, xử lý `409` và tải lại; ca hai người gỡ cùng lúc ghi thành rủi ro backend. Thêm cảnh báo đổi vai trò khi thêm chủ. T18, E11, E22, R7 |

---

# 1. Context

## Vấn đề
FE cũ (Angular 21, viết 19–20/10/2026) chạy với backend `dynamic-rbac` và 9 API nhà xe cũ. Backend hiện tại đã khác ở ba chỗ:
1. **Auth** (`refactor-auth` của Hiếu): nhiều phiên trên mỗi tài khoản (tối đa 5), bảng mã lỗi riêng cho FE (Hình 6 trong `docs/plans/auth-login/2026-12-02-auth-flow-diagrams.md`), header `X-Tenant-Id` chống lệch nhà xe giữa hai tab, API quản lý thiết bị `/api/v1/auth/sessions`.
2. **Nhà xe**: còn 7 API (`TenantController`), không còn xóa mềm, không còn kiểm tra email, chủ nhà xe chọn theo `userId` có sẵn.
3. **Tài khoản cho Super Admin** (`giangdt-user`): `GET` và `POST /api/v1/super-admin/users` để tìm và tạo tài khoản trước khi gán làm chủ.

## Mục tiêu
- FE chạy được với backend `integration/2026-12` ở cổng 8080, qua proxy của `ng serve`.
- Luồng auth đúng Hình 6, bổ sung các ca Hình 6 chưa vẽ (refresh lỗi `403`, lệch ngữ cảnh giữa các tab).
- Super Admin quản lý nhà xe đủ 7 API, tìm và tạo tài khoản chủ ngay trên màn hình.
- Người dùng xem và thu hồi thiết bị đăng nhập.

## Phạm vi ảnh hưởng
Chỉ thư mục `frontend/` và file plan này. Không sửa backend.

## Non-Goals
- Quản lý chi nhánh và tra cứu người dùng thuộc giai đoạn 4A–4B, xem mục 14–15. Thao tác ghi của Người dùng theo dõi F16, F18.
- Xe, khách hàng, đơn thuê: backend chưa có API.
- Modal đăng nhập lại tại chỗ (biên bản họp 22/10): chờ Hiếu chốt Q10, xem R1.
- Sửa backend, kể cả ca gỡ chủ đồng thời (R7).
- Build production và Nginx.
- Sửa mã hóa sai ký tự trong dữ liệu seed V2 (nhóm đã chấp nhận).

---

# 2. Constraints

| Hạng mục | Ràng buộc |
|---|---|
| Framework | Angular 21 (`@angular/core ^21.2.0`, CLI `^21.2.27`), standalone component, `signal`, không zone.js |
| Test | Vitest qua `ng test` (`vitest ^4.0.8`), file `*.spec.ts` cạnh file nguồn |
| Gọi backend | Qua `frontend/proxy.conf.json` tới `http://localhost:8080`, cùng gốc `/api` nên cookie refresh hoạt động, không cần CORS |
| Trình duyệt chạy thử | Chrome hoặc Firefox (cookie `Secure` trên `http://localhost`); Safari không nhận |
| Token | Access token chỉ trong bộ nhớ của `AuthService`. Không ghi `localStorage`/`sessionStorage`. Refresh token là cookie HttpOnly, FE không đọc |
| Giao diện | Theo `docs/overviews/onboarding.md` mục 7: mobile-first, màu chính `#3B82F6`, nhấn `#F59E0B`, nền `#F8FAFC`, thẻ trắng bo 12px, lỗi `#EF4444`, tải dùng skeleton, danh sách rỗng có màn trống. Giữ hệ token màu và chế độ sáng/tối đã có trong `src/styles.css` |
| Thư viện | Không thêm dependency mới |
| Mốc build | `ng build` phải qua sau **mọi** task. Kiểu dữ liệu mới thêm song song kiểu cũ, kiểu cũ xóa ở task dọn dẹp cuối (T19) |
| Backend để chạy thử | Nhánh `integration/2026-12`, DB `car_rental_integration`, biến môi trường `JWT_SECRET` (≥ 32 byte) |

---

# 3. Conventions (lấy từ code FE cũ)

| Hạng mục | Quy ước |
|---|---|
| Cấu trúc | `core/` (auth, models, navigation, notify, theme, testing), `layout/` (khung sau đăng nhập), `features/<màn>/`, `shared/` (icon, nút sáng/tối, toast) |
| Tên | File kebab-case (`tenant-list.ts`), class không hậu tố (`TenantList`, `Login`), service có hậu tố (`TenantService`). Hằng đường dẫn API viết hoa (`TENANTS_API`, `AUTH_API`) |
| DI | `inject()` trong thân class, service `@Injectable({ providedIn: 'root' })` |
| Trạng thái | `signal`/`computed`; component chỉ đọc `asReadonly()` |
| Gọi API | Service bóc `response.data` khỏi `ApiResponse` bằng `map`; component không biết cấu trúc bọc |
| Lỗi | Mọi lỗi HTTP qua `toApiError()` (`core/auth/api-error.ts`) thành `{ status, code, message, fields }`; `VALIDATION_ERROR` lấy lỗi từng ô từ `data` ở gốc response |
| Route | Lazy `loadComponent`; thêm module mới bằng một route con trong `app.routes.ts` và một dòng trong `core/navigation/nav-items.ts` |
| Chữ trên giao diện | Tiếng Việt, câu ngắn, hiện nguyên `error.message` của backend |
| Test | Fixture dùng chung ở `core/testing/*-fixtures.ts`; dùng `HttpTestingController`, không gọi mạng thật |
| Xác nhận | Hỏi xác nhận ngay trên trang, không dùng `confirm()` của trình duyệt |

---

# 4. Contracts

## 4.1 Hợp đồng backend (đã đối chiếu code `integration/2026-12` và gọi thử ngày 03/12)

**Bọc chung:** thành công `{ success: true, data, message?, timestamp }` (`ApiResponse.success(data)` không có `message`, ví dụ `GET /sessions`); lỗi `{ success: false, error: { code, message }, data?, timestamp }`. Với `VALIDATION_ERROR`, `data` là `{ tênTrường: thôngBáo }`.

**Auth** (`/api/v1/auth`)

| API | Body | `data` trả về |
|---|---|---|
| `POST /login` | `{ email, password }` | `AuthPayload` + cookie `refreshToken` |
| `POST /refresh-token` | không, dùng cookie | `AuthPayload` + cookie mới |
| `POST /select-tenant` | `{ tenantId }` | `AuthPayload` (`availableTenants` có thể `null`) |
| `POST /switch-branch` | `{ activeBranchId }` | `AuthPayload` |
| `POST /logout` | không | chuỗi, xóa cookie |
| `GET /sessions` | không | `UserSession[]` |
| `DELETE /sessions/{sessionId}` | không | `sessionId` |
| `POST /sessions/revoke-others` | không | `{ revokedCount: number }` |

`AuthPayload`: `accessToken`, `expiresIn` (giây), `user` (`id`, `email`, `fullname`, `phone`, `tenantId`, `tenantName`, `roleCode`, `permissions`, `activeBranchId`, `assignedBranches[]`), `availableTenants[] | null`. `UserSession`: `id`, `deviceName`, `ipAddress`, `lastActiveAt`, `createdAt`, `expiresAt`, `isCurrent`.

**Phạm vi filter:** `login`, `refresh-token`, `logout` là public, filter bỏ qua. `select-tenant` và `/sessions/**` là request cấp người dùng, không kiểm tra `X-Tenant-Id`. Các request khác: filter so `X-Tenant-Id` với `tenant_id` trong token khi token có nhà xe, vai trò khác Super Admin và header có giá trị; khác nhau thì `409 TENANT_CONTEXT_MISMATCH`. `switch-branch` cũng bị kiểm tra.

**Mã lỗi auth theo nơi phát sinh** (Hình 6 cộng các ca đọc từ `JwtProvider`, `JwtAuthenticationEntryPoint`, `AuthServiceImpl`, `DatabaseSessionManagerImpl`)

| Nơi | HTTP · `error.code` | Khi nào | Hành động FE |
|---|---|---|---|
| Request nghiệp vụ | 401 `AUTH_TOKEN_EXPIRED` | Access token hết hạn | Refresh một lần, so ngữ cảnh, khớp thì gửi lại một lần |
| Request nghiệp vụ | 401 `AUTH_UNAUTHORIZED` | Thiếu Bearer (EntryPoint), JWT sai định dạng hoặc sai chữ ký | Không refresh. Xóa phiên, về `/login?reason=expired` |
| Request nghiệp vụ | 401 `AUTH_SESSION_REVOKED` | Phiên trong DB hết hạn hoặc bị thu hồi | Xóa phiên, về `/login?reason=revoked` |
| Request nghiệp vụ | 401 `AUTH_ACCOUNT_LOCKED` | Tài khoản bị khóa | Xóa phiên, về `/login?reason=locked` |
| Request nghiệp vụ | 403 `TENANT_ACCESS_DENIED` | Nhà xe bị khóa hoặc mất membership, token vẫn hợp lệ | Thông báo, về `/select-tenant`, giữ phiên |
| Request nghiệp vụ | 403 `BRANCH_ACCESS_DENIED` | Chi nhánh bị khóa hoặc mất quyền, token vẫn hợp lệ | Thông báo, về `/select-branch`, giữ phiên |
| Request nghiệp vụ | 403 `AUTH_FORBIDDEN` | Thiếu quyền | Ở lại trang, thông báo |
| Request nghiệp vụ | 409 `TENANT_CONTEXT_MISMATCH` | Header lệch token (lưới an toàn, xem mục 5) | Bật trạng thái lệch tab |
| `refresh-token` | 401 `AUTH_UNAUTHORIZED` | Thiếu cookie, cookie sai định dạng hoặc chữ ký, sai loại token | Khi đang dùng: xóa phiên, `/login?reason=expired`. Khi khởi động trang: vào `/login` bình thường, không thông báo |
| `refresh-token` | 401 `AUTH_TOKEN_EXPIRED` | Refresh token hết hạn mà trình duyệt vẫn gửi | Như dòng trên |
| `refresh-token` | 401 `AUTH_SESSION_REVOKED` / `AUTH_ACCOUNT_LOCKED` | Phiên bị thu hồi, tài khoản bị khóa | Xóa phiên, `/login?reason=revoked` / `locked` |
| `refresh-token` | 403 `TENANT_ACCESS_DENIED` / `BRANCH_ACCESS_DENIED` | Nhà xe hoặc chi nhánh trong cookie mất quyền; không cấp token mới | Xóa phiên, `/login?reason=tenant-lost` / `branch-lost` (không đưa về màn chọn vì không còn token để gọi API chọn) |
| `login` | 401 `AUTH_UNAUTHORIZED`, 401 `AUTH_ACCOUNT_LOCKED`, 403 `TENANT_ACCESS_DENIED` | Sai thông tin, bị khóa, chưa thuộc nhà xe nào | Hiện trên form đăng nhập |
| `select-tenant`, `switch-branch` | 403 `TENANT_ACCESS_DENIED` / `BRANCH_ACCESS_DENIED` | Mục được chọn bị khóa hoặc mất quyền | Ở lại màn chọn, thông báo, cho chọn mục khác |
| Mọi request khác | 400/404/409/500 mã nghiệp vụ | | Trả lỗi về component |

**Nhà xe** (`/api/v1/tenants`, chỉ Super Admin)

| API | Body / tham số | `data` |
|---|---|---|
| `POST /` | `{ name, domain, adminUserIds[], logoUrl?, contactEmail?, contactPhone? }` | `Tenant` (HTTP 201) |
| `GET /` | `page` (0), `size` (20, tối đa 100), `keyword?`, `isActive?` | `PageResponse<Tenant>` |
| `GET /{id}` | | `TenantDetail` |
| `PATCH /{id}/status` | `{ isActive }` | `Tenant` |
| `PUT /{id}` | `{ name, logoUrl?, contactEmail?, contactPhone? }`; chuỗi rỗng thành `null` | `Tenant` |
| `POST /{id}/admins` | `{ userId }` | `TenantDetail` |
| `DELETE /{id}/admins/{userId}` | | `TenantDetail` |

- Giới hạn trường (DTO): `name`, `domain`, `contactEmail` tối đa 255; `logoUrl` tối đa 500; `contactPhone` tối đa 20; `contactEmail` đúng định dạng email; `adminUserIds` ít nhất 1.
- `Tenant`: `id`, `name`, `domain`, `logoUrl`, `contactEmail`, `contactPhone`, `planTier` (`FREE`…), `isActive`, `createdAt`, `updatedAt`. Không còn `settings`.
- `TenantDetail`: `{ tenant: Tenant, tenantAdmins: TenantAdmin[] }`; `TenantAdmin`: `userId`, `fullName` (chữ N hoa), `email`, `isActive`.
- `PageResponse<T>`: `items`, `pageNumber`, `pageSize`, `totalElements`, `totalPages`, `isLast`.
- `keyword` của danh sách nhà xe: `%` và `_` hiện mang nghĩa ký tự đại diện trong `LIKE` (chưa escape, việc còn mở của backend).
- `POST /{id}/admins` với người đang là `STAFF`/`SALE` của nhà xe: đổi vai trò người đó thành chủ (Q9), giữ ngày tham gia.
- Mã lỗi nghiệp vụ: `TENANT_DOMAIN_ALREADY_EXISTS` 409, `DATA_INTEGRITY_CONFLICT` 409 (tranh chấp domain lúc lưu), `TENANT_ADMIN_NOT_FOUND` 404, `TENANT_ADMIN_INACTIVE` 400, `TENANT_ADMIN_IDS_DUPLICATED` 400, `TENANT_ADMIN_IS_SUPER_ADMIN` 400, `TENANT_ADMIN_ALREADY_ASSIGNED` 409, `TENANT_ADMIN_NOT_ASSIGNED` 404, `TENANT_LAST_ADMIN_CANNOT_BE_REMOVED` 409, `TENANT_NOT_FOUND` 404, `ERR_400` (page/size sai).

**Tài khoản cho Super Admin** (`/api/v1/super-admin/users`)

| API | Body / tham số | `data` |
|---|---|---|
| `GET` | `keyword?`, `page`, `size` (mặc định 10) | **`Page` gốc của Spring** (`content`, `number`, `size`, `totalElements`, `totalPages`, `last`…). Đã loại tài khoản bị khóa và Super Admin; `keyword` đã escape `%`, `_` |
| `POST` | `{ email, password (6–50), fullname, phone?, avatarUrl? }`; `phone` nếu có phải khớp `^(0\|\+84)[0-9]{9}$` | `SuperAdminUser` (HTTP 200). Email đã có: `400 ERR_400` (lỗi `ERR_400` duy nhất của API này; lỗi dạng dữ liệu là `VALIDATION_ERROR`) |

`SuperAdminUser`: `id`, `email`, `fullname` (chữ n thường), `phone`, `avatarUrl`, `createdAt`. Tài khoản mới đang hoạt động, chưa thuộc nhà xe nào.

## 4.2 Hợp đồng phía FE

### `TabContext` (`core/models/auth.models.ts`)
`{ userId: string, tenantId: string | null, branchId: string | null }`: người dùng, nhà xe, chi nhánh mà **tab này** đang làm việc.

### `AuthService` (`core/auth/auth.service.ts`, sửa)
| Thành phần | Mô tả |
|---|---|
| `session`, `user`, `isSuperAdmin`, `canChangeBranch`, `canChangeTenant`, `accessToken` | Giữ như cũ |
| `tabContext: Signal<TabContext \| null>` | **Mới.** Đặt từ payload khi `login`, `selectTenant`, `switchBranch`, và khi `restoreSession` lúc khởi động. `refresh()` **không** ghi đè |
| `authGeneration: number` | **Mới.** Tăng mỗi lần `login`, `selectTenant`, `switchBranch`, `clearSession`. Một lần `refresh()` ghi nhớ số này lúc bắt đầu; khi kết quả về mà số đã khác thì bỏ kết quả (E16) |
| `refresh()` | Trả `RefreshResult = { payload, contextChanged: boolean }`. `contextChanged = true` khi `payload.user.id`, `tenantId` hoặc `activeBranchId` khác `tabContext`. Chỉ khi không đổi mới cập nhật access token và phiên; đổi thì giữ phiên cũ, để interceptor bật trạng thái lệch |
| `availableTenants` | Phản hồi có danh sách thì thay; `null` hoặc rỗng thì giữ danh sách cũ **của cùng người dùng**; đổi người dùng (login khác) thì xóa |
| `restoreSession()` | Khởi động trang. Mọi lỗi refresh trả `false` và không bật thông báo |
| `clearSession()` | Xóa token, phiên, `tabContext`, danh sách nhà xe, tắt trạng thái lệch |
| `events`, `AuthEvent`, `log()` | **Bỏ** (nhật ký demo trên trang chủ) |

### `resolveAuthErrorAction` (`core/auth/auth-error-policy.ts`, mới, hàm thuần)
- Vào: `(status: number, code: string, source: 'request' | 'refresh' | 'login' | 'select')`. `source` do interceptor xác định theo URL (`/auth/refresh-token`, `/auth/login`, `/auth/select-tenant` hoặc `/auth/switch-branch`, còn lại `request`).
- Ra: `{ kind, reason? }` với `kind` thuộc `'refresh-and-retry' | 'logout' | 'select-tenant' | 'select-branch' | 'forbidden-toast' | 'tab-mismatch' | 'pass-through'` và `reason` thuộc `'expired' | 'revoked' | 'locked' | 'tenant-lost' | 'branch-lost'` (chỉ với `logout`).
- Đúng bảng "Mã lỗi auth theo nơi phát sinh" ở 4.1. `login` và `select` luôn `pass-through` (màn đó tự hiện lỗi).

### `authInterceptor` (`core/auth/auth.interceptor.ts`, viết lại)
1. Bỏ qua URL không bắt đầu bằng `/api/`.
2. Đang ở trạng thái lệch tab: chặn request nghiệp vụ (trừ `/api/v1/auth/**`), trả lỗi cục bộ mã `TAB_CONTEXT_MISMATCH`, không gửi lên backend.
3. Gắn `Authorization: Bearer` khi có token. Gắn `X-Tenant-Id: tabContext.tenantId` khi không phải Super Admin và giá trị khác `null`.
4. Lỗi: gọi `resolveAuthErrorAction`.
   - `refresh-and-retry`: gọi `auth.refresh()` một lần. Refresh lỗi thì xử lý lỗi đó như `source = 'refresh'`. `contextChanged` thì bật trạng thái lệch, không gửi lại. Ngược lại gửi lại **một lần**; lỗi của lần gửi lại đi qua bước 4 nhưng không refresh lần nữa.
   - Các `kind` khác: thực hiện rồi ném lại lỗi gốc cho caller.
5. Không refresh khi request là `login`, `refresh-token`, `logout`.

### `NotificationService` (`core/notify/notification.service.ts`, mới)
- `toasts: Signal<Toast[]>`, `show(message, kind: 'info' | 'error' | 'success')`, `dismiss(id)`; tự tắt sau 5 giây.
- `tabMismatch: Signal<boolean>`, `raiseTabMismatch()`, `clearTabMismatch()`.
- Hiển thị bởi `ToastHost` (`shared/toast-host/toast-host.ts`) trong `app.ts`, và dải cảnh báo trong `AppShell`.

### `SessionService` (`core/auth/session.service.ts`, mới)
`list(): Observable<UserSession[]>`, `revoke(sessionId): Observable<string>`, `revokeOthers(): Observable<number>`.

### `TenantService` (`features/tenants/tenant.service.ts`)
Thêm hàm mới, giữ hàm cũ tới T19: `listPage(query): Observable<PageResponse<Tenant>>`, `getDetail(id): Observable<TenantDetail>`, `createTenant(req): Observable<Tenant>`, `updateProfile(id, req): Observable<Tenant>`, `setActive(id, isActive): Observable<Tenant>`, `addAdmin(id, userId): Observable<TenantDetail>`, `removeAdmin(id, userId): Observable<TenantDetail>`. T19 xóa `list`, `get`, `create`, `update`, `remove`, `admins`, `checkAdminEmail` cũ và đổi tên hàm mới bỏ tiền tố nếu trùng.

### `SuperAdminUserService` (`features/tenants/super-admin-user.service.ts`, mới)
- `search(keyword, page, size): Observable<UserPage>`: đổi `Page` của Spring thành `{ items, totalElements, pageNumber, totalPages, isLast }`; `keyword` rỗng thì không gửi.
- `create(req: CreateUserRequest): Observable<SuperAdminUser>`: bỏ `phone`, `avatarUrl` khỏi body khi trống.

### Model (`core/models/`)
- `api.models.ts` (mới): `ApiSuccess<T>` (`message?`), `ApiFailure`, `PageResponse<T>`. `auth.models.ts` re-export `ApiSuccess`, `ApiFailure` tới T19 để import cũ không vỡ.
- `auth.models.ts`: thêm `TabContext`, `UserSession`, `RefreshResult`, `AUTH_ERROR_CODES`; bỏ `AuthEvent` (T05).
- `tenant-v2.models.ts` (mới, T12): `Tenant`, `TenantAdmin`, `TenantDetail`, `TenantListQuery`, `CreateTenantRequest`, `UpdateTenantRequest` theo 4.1. T19 thay `tenant.models.ts` bằng nội dung này và xóa file `-v2`.
- `user.models.ts` (mới): `SuperAdminUser`, `CreateUserRequest`, `UserPage`.

---

# 5. Target Architecture

```
Component ──gọi──> Feature service (TenantService, SuperAdminUserService, SessionService)
                         │ HttpClient
                         ▼
                authInterceptor
                  ├─ đang lệch tab? ──> chặn tại FE (TAB_CONTEXT_MISMATCH)
                  └─ gắn Bearer + X-Tenant-Id(tabContext.tenantId)
                         │ lỗi
                         ▼
         resolveAuthErrorAction(status, code, source)
            ├─ refresh-and-retry ─> AuthService.refresh()
            │       ├─ lỗi ───────────> xử lý như source = 'refresh'
            │       ├─ contextChanged ─> NotificationService.raiseTabMismatch(), không gửi lại
            │       └─ khớp ──────────> gửi lại một lần
            ├─ logout ───────────> clearSession() ─> /login?reason=…
            ├─ select-tenant / select-branch ─> thông báo + điều hướng (token còn dùng được)
            ├─ forbidden-toast ──> thông báo
            ├─ tab-mismatch ─────> raiseTabMismatch()
            └─ pass-through ─────> component tự hiện lỗi (toApiError)
                         ▼
                 proxy ng serve ─> backend :8080
```

**Quyết định**
| Quyết định | Lý do |
|---|---|
| Tách bảng mã lỗi thành hàm thuần `resolveAuthErrorAction` theo `source` | Cùng một mã có ý nghĩa khác nhau tùy nơi phát sinh (ví dụ `403 TENANT_ACCESS_DENIED` từ request nghiệp vụ so với từ refresh). Hàm thuần test từng dòng được |
| Phát hiện lệch ngữ cảnh tại FE, `409` chỉ là lưới an toàn | Cookie refresh dùng chung giữa các tab, access token riêng từng tab. Tab B vẫn dùng token cũ hợp lệ của nhà xe A cho tới khi refresh; refresh trả token theo cookie mới (nhà xe B, chi nhánh khác, hoặc người dùng khác). So với `tabContext` ngay lúc đó thì dừng được trước khi request nào chạy bằng ngữ cảnh sai, kể cả đổi chi nhánh hay đổi người dùng mà header `X-Tenant-Id` không bắt được |
| Trạng thái lệch chặn request nghiệp vụ, cho "Tải lại trang" hoặc "Chọn nhà xe" | Người dùng chủ động đồng bộ. Nút tải lại nhắc rằng dữ liệu form chưa lưu sẽ mất |
| Refresh lỗi `403` thì đăng nhập lại | Refresh không cấp token khi nhà xe/chi nhánh trong cookie mất quyền, mà API chọn nhà xe/chi nhánh cần Bearer hợp lệ; đưa về màn chọn sẽ thành vòng lặp chọn → refresh → `403` |
| `authGeneration` cho refresh | Kết quả refresh về muộn sau khi tab vừa đổi nhà xe không được ghi đè token mới |
| Bọc `Page` của Spring trong `SuperAdminUserService` | API `super-admin/users` khác `PageResponse`; giữ khác biệt ở một chỗ (R4) |
| Chọn chủ bằng ô tìm kiếm tài khoản, tạo tài khoản ngay trong ô đó | Backend nhận `userId`; Super Admin không phải rời màn tạo nhà xe |
| Kiểu dữ liệu mới song song kiểu cũ tới T19 | Build qua sau mọi task, review từng task được |

---

# 6. Artifact Registry

| File (dưới `frontend/src/app/` trừ khi ghi khác) | Loại | Task |
|---|---|---|
| `frontend/` (toàn bộ, từ `e47aed8`) | tạo | T01 |
| `frontend/README.md` | sửa | T02, T03 |
| `core/models/api.models.ts` | tạo | T04 |
| `core/models/auth.models.ts` | sửa | T04, T05 |
| `core/auth/api-error.ts`, `core/testing/auth-fixtures.ts` | sửa | T04 |
| `features/home/*` | sửa | T05 |
| `core/auth/auth.service.ts` + spec | sửa | T05, T06 |
| `core/auth/auth-error-policy.ts` + spec | tạo | T07 |
| `core/notify/notification.service.ts` + spec, `shared/toast-host/toast-host.ts` | tạo | T08 |
| `app.ts`, `layout/app-shell/*` | sửa | T08 |
| `core/auth/auth.interceptor.ts` + spec | sửa | T09 |
| `core/auth/auth-error-handler.ts` | tạo | T09 (thêm khi làm: thực hiện hành động của `resolveAuthErrorAction`, dùng chung cho interceptor và nút "Làm mới token" ở trang chủ) |
| `features/login/*`, `features/select-tenant/*`, `features/select-branch/*` | sửa | T10 |
| `core/auth/session.service.ts` + spec, `features/sessions/*` | tạo | T11 |
| `app.routes.ts`, `core/navigation/nav-items.ts` + spec | sửa | T11 |
| `core/models/tenant-v2.models.ts`, `core/models/user.models.ts`, `core/testing/tenant-fixtures.ts` | tạo / sửa | T12 |
| `features/tenants/tenant.service.ts` + spec, `features/tenants/super-admin-user.service.ts` + spec | sửa / tạo | T12 |
| `features/tenants/tenant-list/*` | sửa | T13 |
| `features/tenants/user-picker/*` | tạo | T14, T15 |
| `features/tenants/tenant-form/*`, `features/tenants/tenant-validators.ts` + spec | sửa | T16 |
| `features/tenants/tenant-detail/*` | sửa | T17, T18 |
| `features/tenants/admin-email-check.ts` + spec, `features/tenants/admin-email-check-note/`, `core/models/tenant.models.ts`, `core/models/tenant-v2.models.ts` | xóa / thay | T19 |
| `docs/plans/frontend/2026-12-03-frontend-plan.md` (mục 11) | sửa | T01, T20 |

---

# 7. Task Graph

**Chiến lược:** cách A (người học chọn 03/12). Các cách không chọn: B (hợp đồng trước, giao diện sau), C (nhà xe trước), D (thử auth riêng trước).

| Giai đoạn | Task | Phụ thuộc | Xem được sau giai đoạn |
|---|---|---|---|
| 1. Nền | T01 Chép FE cũ, lấy mốc build/test | | Super Admin đăng nhập, vào khung ứng dụng; có sẵn tài khoản thuộc 2 nhà xe |
| | T02 README cách chạy | T01 | |
| | T03 Chuẩn bị dữ liệu thử | T01 | |
| 2. Auth | T04 Model chung và auth | T01 | Đủ các kiểu tài khoản đăng nhập; hết hạn token tự làm mới; phiên bị thu hồi, tài khoản bị khóa, mất quyền nhà xe về `/login` kèm lý do; hai tab lệch ngữ cảnh bị chặn và có cảnh báo; trang thiết bị đăng nhập |
| | T05 Bỏ nhật ký auth | T04 | |
| | T06 `AuthService`: ngữ cảnh tab, refresh | T05 | |
| | T07 `resolveAuthErrorAction` | T04 | |
| | T08 Thông báo và dải lệch tab | T01 | |
| | T09 Interceptor mới | T06, T07, T08 | |
| | T10 Màn đăng nhập và màn chọn | T09 | |
| | T11 Trang thiết bị đăng nhập | T09 | |
| 3. Nhà xe | T12 Model và service mới (song song cũ) | T04 | Danh sách, chi tiết, tạo, sửa, khóa/mở, thêm/gỡ chủ, tìm và tạo tài khoản chủ |
| | T13 Danh sách | T12 | |
| | T14 Ô chọn tài khoản: tìm và chọn | T12 | |
| | T15 Ô chọn tài khoản: tạo tài khoản | T14 | |
| | T16 Form tạo/sửa | T15 | |
| | T17 Chi tiết và khóa/mở | T12 | |
| | T18 Thêm/gỡ chủ | T15, T17 | |
| | T19 Dọn code cũ | T13, T16, T18 | |
| | T20 Chạy thử toàn bộ, ghi kết quả | T10, T11, T19 | |
| 4A. Chi nhánh | T21–T24, xem mục 14 | T20 | Quản lý chi nhánh qua sáu API |
| 4B. Người dùng | T25–T27, xem mục 15 | Auth giai đoạn 2 | Tra cứu danh sách và chi tiết theo nhà xe |

```
T01 ─┬─ T02
     ├─ T03 ······························ (dữ liệu cho T20)
     ├─ T04 ─┬─ T05 ─ T06 ─┐
     │       ├─ T07 ───────┼─ T09 ─┬─ T10 ─┐
     ├─ T08 ───────────────┘       └─ T11 ─┤
     │                                     │
     └─ (T04) ─ T12 ─┬─ T13 ───────────────┤
                     ├─ T14 ─ T15 ─┬─ T16 ─┼─ T19 ─ T20
                     └─ T17 ───────┴─ T18 ─┘
```
T12–T19 viết và chạy unit test được song song giai đoạn 2. Chạy thử với backend thật cho T13–T18 chỉ làm sau T09 (interceptor mới), gộp ở T20.

---

# 8. Task Specifications

## T01: Chép FE cũ và lấy mốc build/test (giai đoạn 1)
- **Files:** tạo `frontend/**` bằng `git checkout e47aed8 -- frontend` (`dist/`, `node_modules/` đã nằm trong `frontend/.gitignore`).
- **Việc làm:** `npm ci`, `npx ng build`, `npx ng test --watch=false`. Ghi số test đạt/lỗi và tên test lỗi vào mục 11 làm mốc.
- **Acceptance:** `ng build` thành công; danh sách test lỗi gốc được ghi; `git status` chỉ có file trong `frontend/`.

## T02: README cách chạy (giai đoạn 1)
- **Files:** sửa `frontend/README.md`.
- **Nội dung:** backend nhánh `integration/2026-12` ở 8080 với `JWT_SECRET` và DB riêng; `npm ci`, `npm start`, mở `http://localhost:4200` bằng Chrome; `npm test`; tài khoản thử ở T03.
- **Acceptance:** làm theo README trên máy sạch tới được màn đăng nhập.

## T03: Chuẩn bị dữ liệu thử (giai đoạn 1)
- **Files:** sửa `frontend/README.md` (mục "Dữ liệu thử").
- **Việc làm:** dùng API backend (curl, đăng nhập Super Admin) tạo nhà xe thứ hai `rentcar-test-2.vn` với `admin@rentcarhanoi.vn` làm chủ, để tài khoản này thuộc 2 nhà xe (cho E3, E17–E19). Ghi lại các lệnh và kết quả.
- **Acceptance:** đăng nhập `admin@rentcarhanoi.vn` trả `availableTenants` 2 phần tử và chưa có `tenantId`.

## T04: Model chung và auth (giai đoạn 2)
- **Files:** tạo `core/models/api.models.ts`; sửa `core/models/auth.models.ts`, `core/auth/api-error.ts`, `core/testing/auth-fixtures.ts`.
- **Việc làm:** theo 4.2 "Model"; `ApiSuccess.message` thành tùy chọn; thêm `TabContext`, `UserSession`, `RefreshResult`, `AUTH_ERROR_CODES`; fixture thêm `sessionFixture()`, `payloadFor(user, tenant, branch)`.
- **Acceptance:** `ng build` qua; `toApiError` với body `VALIDATION_ERROR` mẫu ở 4.1 trả `fields.name = 'Vui lòng nhập tên nhà xe'`; body không có `message` vẫn parse được (E14).

## T05: Bỏ nhật ký auth (giai đoạn 2)
- **Files:** sửa `features/home/*`, `core/auth/auth.service.ts` + spec, `core/models/auth.models.ts`.
- **Việc làm:** trang chủ bỏ khối "Nhật ký các lần gọi auth", giữ thông tin phiên; sau đó bỏ `events`, `log()`, `AuthEvent`.
- **Acceptance:** `ng build` qua; spec trang chủ không còn tham chiếu nhật ký.

## T06: `AuthService`: ngữ cảnh tab và refresh (giai đoạn 2)
- **Files:** sửa `core/auth/auth.service.ts` + spec.
- **Acceptance (spec):**
  - `login()` payload (u1, A, null) → `tabContext() = { userId: u1, tenantId: A, branchId: null }`.
  - `switchBranch(b1)` → `branchId = b1`.
  - `refresh()` trả (u1, A, null) khi tab đang (u1, A, null) → `contextChanged = false`, token mới được dùng.
  - `refresh()` trả (u1, B, null) khi tab đang (u1, A, null) → `contextChanged = true`, token và `tabContext` giữ cũ (E3).
  - Chỉ đổi chi nhánh, hoặc đổi người dùng → `contextChanged = true` (E17, E18).
  - Tab đang `tenantId = null` (màn chọn nhà xe) và refresh trả `tenantId = A` → `contextChanged = true` (E19).
  - Refresh bắt đầu, rồi `selectTenant(B)` xong trước, kết quả refresh về sau → bị bỏ, `tabContext.tenantId = B` (E16).
  - `selectTenant()` trả `availableTenants = null` → giữ danh sách cũ; `login()` người dùng khác → danh sách cũ bị xóa.
  - `restoreSession()` khi refresh lỗi `401` → trả `false`, `NotificationService` không có toast (E20).
  - `clearSession()` → `tabContext() = null`, `tabMismatch() = false`.

## T07: `resolveAuthErrorAction` (giai đoạn 2)
- **Files:** tạo `core/auth/auth-error-policy.ts` + spec.
- **Acceptance (mỗi dòng một test):**
  - `(401, AUTH_TOKEN_EXPIRED, request)` → `refresh-and-retry`.
  - `(401, AUTH_UNAUTHORIZED, request)` → `logout/expired`.
  - `(401, AUTH_SESSION_REVOKED, request)` → `logout/revoked`; `(401, AUTH_ACCOUNT_LOCKED, request)` → `logout/locked`.
  - `(403, TENANT_ACCESS_DENIED, request)` → `select-tenant`; `(403, BRANCH_ACCESS_DENIED, request)` → `select-branch`.
  - `(403, AUTH_FORBIDDEN, request)` → `forbidden-toast`; `(409, TENANT_CONTEXT_MISMATCH, request)` → `tab-mismatch`.
  - `(401, AUTH_UNAUTHORIZED, refresh)` và `(401, AUTH_TOKEN_EXPIRED, refresh)` → `logout/expired`.
  - `(401, AUTH_SESSION_REVOKED, refresh)` → `logout/revoked`; `(401, AUTH_ACCOUNT_LOCKED, refresh)` → `logout/locked`.
  - `(403, TENANT_ACCESS_DENIED, refresh)` → `logout/tenant-lost`; `(403, BRANCH_ACCESS_DENIED, refresh)` → `logout/branch-lost` (E15).
  - `(401, AUTH_UNAUTHORIZED, login)`, `(403, TENANT_ACCESS_DENIED, login)`, `(403, TENANT_ACCESS_DENIED, select)` → `pass-through`.
  - `(409, TENANT_DOMAIN_ALREADY_EXISTS, request)`, `(0, NETWORK, request)` → `pass-through`.

## T08: Thông báo và dải lệch tab (giai đoạn 2)
- **Files:** tạo `core/notify/notification.service.ts` + spec, `shared/toast-host/toast-host.ts`; sửa `app.ts`, `layout/app-shell/*`.
- **Việc làm:** toast góc dưới (điện thoại chiếm hết bề ngang, cao tối thiểu 44px), màu theo token có sẵn. Dải cảnh báo đầu khung khi `tabMismatch()`: "Tab này không còn khớp với phiên đăng nhập (đã đổi nhà xe, chi nhánh hoặc tài khoản ở tab khác)". Hai nút: "Tải lại trang" (xác nhận tại chỗ: dữ liệu chưa lưu sẽ mất, rồi `location.reload()`), "Chọn nhà xe" (chỉ hiện khi tài khoản có hơn 1 nhà xe; xóa phiên tab rồi về `/login`).
- **Acceptance:** `show('x','error')` → 1 toast, sau 5 giây (fake timer) → 0; `raiseTabMismatch()` → dải hiện trong `AppShell`; bấm "Tải lại trang" hiện xác nhận trước.

## T09: Interceptor mới (giai đoạn 2)
- **Files:** sửa `core/auth/auth.interceptor.ts` + spec.
- **Acceptance (spec với `HttpTestingController`):**
  - Người dùng nhà xe, `tabContext.tenantId = A` → request có `X-Tenant-Id: A` và `Authorization`; Super Admin → không có `X-Tenant-Id`.
  - `401 AUTH_TOKEN_EXPIRED` → đúng 1 `POST /api/v1/auth/refresh-token`, gửi lại đúng 1 lần với token mới (E1).
  - Hai request cùng `AUTH_TOKEN_EXPIRED` → 1 lần refresh (E2).
  - Lần gửi lại lại nhận `401 AUTH_TOKEN_EXPIRED` → không refresh lần hai, xử lý `logout/expired`.
  - Refresh trả `contextChanged = true` → không gửi lại, `tabMismatch() = true`, lỗi gốc tới caller (E3).
  - Refresh lỗi `403 TENANT_ACCESS_DENIED` → `clearSession`, `/login?reason=tenant-lost` (E15).
  - Refresh lỗi `401 AUTH_SESSION_REVOKED` → `/login?reason=revoked` (giữ lý do của refresh).
  - `401 AUTH_SESSION_REVOKED` từ request → không refresh, `/login?reason=revoked` (E4).
  - `403 TENANT_ACCESS_DENIED` từ request → `/select-tenant`, phiên còn.
  - `409 TENANT_CONTEXT_MISMATCH` → `tabMismatch() = true`.
  - Đang `tabMismatch()` → request `/api/v1/tenants` không được gửi, lỗi cục bộ `TAB_CONTEXT_MISMATCH`; request `/api/v1/auth/logout` vẫn gửi.
  - `400 VALIDATION_ERROR` → không điều hướng, lỗi tới caller.

## T10: Màn đăng nhập và màn chọn (giai đoạn 2)
- **Files:** sửa `features/login/*`, `features/select-tenant/*`, `features/select-branch/*`.
- **Việc làm:** đăng nhập đọc `reason`: `revoked` "Phiên đăng nhập trên thiết bị này đã bị thu hồi hoặc hết hạn.", `locked` "Tài khoản đã bị khóa.", `expired` "Phiên làm việc đã hết hạn.", `tenant-lost` "Bạn không còn quyền ở nhà xe đang chọn. Vui lòng đăng nhập lại.", `branch-lost` "Bạn không còn quyền ở chi nhánh đang chọn. Vui lòng đăng nhập lại.". Lỗi của `login` hiện trên form, kể cả `403 TENANT_ACCESS_DENIED`. Màn chọn: lỗi `403` của `select-tenant`/`switch-branch` hiện trên màn, đánh dấu mục đó không chọn được, cho chọn mục khác; danh sách rỗng có nút "Đăng xuất".
- **Acceptance:** spec 5 lý do và không lý do; spec màn chọn nhà xe nhận `403` vẫn ở `/select-tenant`, hiện thông báo của backend.

## T11: Trang thiết bị đăng nhập (giai đoạn 2)
- **Files:** tạo `core/auth/session.service.ts` + spec, `features/sessions/*`; sửa `app.routes.ts` (route `sessions` trong khung), `core/navigation/nav-items.ts` + spec (mục "Thiết bị đăng nhập", ai cũng thấy).
- **Việc làm:** thẻ: tên thiết bị, IP, hoạt động lần cuối, hết hạn; thẻ `isCurrent` có nhãn "Thiết bị này", không có nút thu hồi; thẻ khác có "Thu hồi" (xác nhận tại chỗ); nút "Đăng xuất các thiết bị khác" báo số đã thu hồi. Tải dùng skeleton.
- **Acceptance:** `revoke(id)` gọi `DELETE /api/v1/auth/sessions/{id}` rồi tải lại; `revokeOthers()` → toast "Đã đăng xuất N thiết bị khác"; backend trả lỗi khi thu hồi → hiện thông báo, danh sách giữ nguyên; tải lại danh sách khi phiên hiện tại đã bị thu hồi ở nơi khác → `401 AUTH_SESSION_REVOKED` → `/login?reason=revoked` (E13).

## T12: Model và service mới, song song code cũ (giai đoạn 3)
- **Files:** tạo `core/models/tenant-v2.models.ts`, `core/models/user.models.ts`, `features/tenants/super-admin-user.service.ts` + spec; sửa `core/testing/tenant-fixtures.ts`, `features/tenants/tenant.service.ts` + spec (thêm hàm mới, giữ hàm cũ).
- **Acceptance:**
  - `listPage({ keyword: ' An ', isActive: null, page: 0, size: 10 })` → `GET /api/v1/tenants?page=0&size=10&keyword=An` (không có `isActive`).
  - `addAdmin('t1','u1')` → `POST /api/v1/tenants/t1/admins` body `{ userId: 'u1' }`; `removeAdmin('t1','u1')` → `DELETE /api/v1/tenants/t1/admins/u1`.
  - `search('', 0, 10)` với response `Page` mẫu → `{ items, totalElements, pageNumber: 0, totalPages, isLast }`, không gửi `keyword`.
  - `create({ email, password, fullname, phone: '' })` → body không có `phone`.
  - `ng build` qua (code cũ chưa đổi).

## T13: Danh sách nhà xe (giai đoạn 3)
- **Files:** sửa `features/tenants/tenant-list/*`.
- **Việc làm:** dùng `listPage`; giữ tìm kiếm, lọc trạng thái, phân trang 10 dòng, cơ chế "chỉ nhận kết quả lần gọi mới nhất"; màn trống có nút "Thêm nhà xe"; skeleton khi tải. Gợi ý dưới ô tìm: tìm theo tên hoặc domain.
- **Acceptance:** hiển thị đúng số dòng từ `PageResponse`; đổi trang gửi `page` đúng; câu trả lời cũ về muộn bị bỏ (E12).

## T14: Ô chọn tài khoản: tìm và chọn (giai đoạn 3)
- **Files:** tạo `features/tenants/user-picker/*`.
- **Hợp đồng component:** input `excludeUserIds: string[]`; output `picked: SuperAdminUser`.
- **Việc làm:** ô tìm, chờ 300ms sau khi gõ, chỉ nhận phản hồi của lần gõ cuối; danh sách thẻ bấm được cả khối (họ tên, email, SĐT); ẩn người trong `excludeUserIds`; nút "Tải thêm" khi `isLast = false` (lọc `excludeUserIds` có thể làm một trang ít dòng hơn `size`); màn trống "Không tìm thấy tài khoản".
- **Acceptance:** gõ "an" → sau 300ms đúng 1 request `keyword=an`; gõ "a" rồi "an", phản hồi "a" về sau → bị bỏ; người trong `excludeUserIds` không hiện; "Tải thêm" gửi `page=1` và nối kết quả (E7).

## T15: Ô chọn tài khoản: tạo tài khoản (giai đoạn 3)
- **Files:** sửa `features/tenants/user-picker/*`.
- **Việc làm:** nút "Tạo tài khoản mới" mở form nhỏ (email, họ tên, SĐT tùy chọn, mật khẩu 6–50). Thành công: phát `picked`, hiện "Đã tạo tài khoản {email}. Tài khoản đã lưu, kể cả khi bạn chưa lưu nhà xe.". `ERR_400` gắn dưới ô email (email đã có, gợi ý tìm ở danh sách); `VALIDATION_ERROR` gắn theo từng ô.
- **Acceptance:** tạo thành công phát `picked`; `ERR_400` hiện dưới ô email; SĐT để trống không bị chặn (E8, E21).

## T16: Form tạo và sửa nhà xe (giai đoạn 3)
- **Files:** sửa `features/tenants/tenant-form/*`, `features/tenants/tenant-validators.ts` + spec.
- **Tạo:** `name`, `domain` (cắt khoảng trắng, chữ thường), `logoUrl`, `contactEmail`, `contactPhone`, danh sách chủ chọn bằng `UserPicker` (ít nhất 1, không trùng, bỏ được từng người). Giới hạn độ dài và định dạng email theo 4.1. Ô tùy chọn trống thì không gửi. Gói hiện cố định "FREE".
- **Sửa:** chỉ `name`, `logoUrl`, `contactEmail`, `contactPhone`; `domain` và gói chỉ đọc; ô trống gửi chuỗi rỗng.
- **Lỗi:** `VALIDATION_ERROR` dưới từng ô (kể cả `adminUserIds`); `TENANT_DOMAIN_ALREADY_EXISTS` dưới ô domain; `DATA_INTEGRITY_CONFLICT` và mã khác thành thông báo chung. Lưu lỗi thì giữ nguyên các ô và danh sách chủ đã chọn.
- **Acceptance:** nhập " An-Phat.VN " gửi `domain: 'an-phat.vn'`; chưa chọn chủ → nút lưu tắt kèm lời nhắc; `409 TENANT_DOMAIN_ALREADY_EXISTS` hiện dưới ô domain và danh sách chủ vẫn còn (E9, E21); `DATA_INTEGRITY_CONFLICT` hiện thông báo chung (E10); tên dài 256 ký tự bị chặn tại form; sửa không gửi `domain`.

## T17: Chi tiết nhà xe và khóa/mở (giai đoạn 3)
- **Files:** sửa `features/tenants/tenant-detail/*`.
- **Việc làm:** dùng `getDetail`; hiển thị thông tin và danh sách chủ (`fullName`, `email`, trạng thái tài khoản); bỏ nút xóa mềm; khóa/mở hỏi xác nhận tại chỗ, cập nhật từ `Tenant` trả về; nút "Sửa".
- **Acceptance:** hiển thị đúng từ `TenantDetail`; khóa → `PATCH …/status { isActive: false }`, thẻ trạng thái đổi; `404 TENANT_NOT_FOUND` hiện màn "Không tìm thấy nhà xe".

## T18: Thêm và gỡ chủ (giai đoạn 3)
- **Files:** sửa `features/tenants/tenant-detail/*`.
- **Việc làm:** "Thêm chủ" mở `UserPicker` với `excludeUserIds` là chủ hiện tại; trước khi gửi hiện xác nhận: "Nếu người này đang là nhân viên của nhà xe, vai trò sẽ đổi thành chủ." (Q9); nhà xe đang khóa vẫn thêm được. Mỗi chủ có nút "Gỡ" (xác nhận tại chỗ); nút tắt kèm lời giải thích khi chỉ còn 1 chủ. Thêm/gỡ thành công cập nhật từ `TenantDetail` trả về. Lỗi `409` (`TENANT_ADMIN_ALREADY_ASSIGNED`, `TENANT_LAST_ADMIN_CANNOT_BE_REMOVED`) hoặc `404 TENANT_ADMIN_NOT_ASSIGNED`: hiện thông báo của backend rồi tải lại chi tiết.
- **Acceptance:** gỡ khi còn 2 chủ → `DELETE`, còn 1, nút gỡ tắt; `409 TENANT_LAST_ADMIN_CANNOT_BE_REMOVED` → thông báo + `GET` chi tiết lần nữa (E11); thêm trả `409 TENANT_ADMIN_ALREADY_ASSIGNED` → thông báo + tải lại; hộp xác nhận thêm chủ có câu về đổi vai trò.

## T19: Dọn code cũ (giai đoạn 3)
- **Files:** xóa `features/tenants/admin-email-check.ts`, `admin-email-check.spec.ts`, `admin-email-check-note/`; thay `core/models/tenant.models.ts` bằng nội dung `tenant-v2.models.ts` và xóa file `-v2`; xóa hàm cũ trong `TenantService`; bỏ re-export `ApiSuccess`/`ApiFailure` khỏi `auth.models.ts`.
- **Acceptance:** `ng build` qua; `grep` không còn `admin-email-check`, `settings`, `AdminInput`, `CreateTenantResult`, `tenant-v2`.

## T20: Chạy thử toàn bộ (giai đoạn 3)
- **Files:** sửa mục 11 của file này.
- **Việc làm:** `ng test` toàn bộ; `ng serve` với backend 8080, đi hết danh sách mục 11 trên Chrome (giả lập 390px và 1280px).
- **Acceptance:** đạt khi (1) mọi test của file đã đụng trong T04–T19 qua, test lỗi còn lại chỉ thuộc danh sách mốc T01 và có ghi lý do; (2) mọi kịch bản bắt buộc ở mục 11 đạt; kịch bản không làm được ghi lý do.

---

# 9. Edge Cases

| # | Tình huống | Xử lý | Task |
|---|---|---|---|
| E1 | Access token hết hạn giữa lúc gửi form | Refresh ngầm, gửi lại một lần, form giữ nguyên | T09 |
| E2 | Nhiều request cùng hết hạn | Một lần `refresh-token` dùng chung | T09 |
| E3 | Tab A đổi nhà xe, tab B refresh nhận token nhà xe mới | B so với `tabContext`, dừng gửi lại, bật dải lệch, chặn request nghiệp vụ | T06, T08, T09 |
| E4 | Đăng nhập thiết bị thứ 6, phiên cũ nhất bị đẩy ra | Thiết bị cũ nhận `AUTH_SESSION_REVOKED` → `/login?reason=revoked` | T09, T10 |
| E5 | Refresh token hết hạn hoặc không có cookie khi đang dùng | Xóa phiên, `/login?reason=expired` | T07, T09 |
| E6 | Người dùng bị gỡ khỏi nhà xe khi token còn hạn | Request nhận `TENANT_ACCESS_DENIED` → về `/select-tenant`, chọn nhà xe khác | T09, T10 |
| E7 | Tìm tài khoản không có kết quả | Màn trống + nút "Tạo tài khoản mới" | T14 |
| E8 | Tạo tài khoản trùng email | `ERR_400` dưới ô email | T15 |
| E9 | Domain có chữ hoa, khoảng trắng | Chuẩn hóa trước khi gửi | T16 |
| E10 | Hai request tạo cùng domain | Một bên nhận `DATA_INTEGRITY_CONFLICT`, hiện thông báo chung | T16 |
| E11 | Gỡ chủ khi chỉ còn 1, hoặc backend trả `409` | Nút tắt khi còn 1; nhận `409` thì thông báo và tải lại chi tiết | T18 |
| E12 | Câu trả lời danh sách cũ về muộn | Bỏ kết quả không phải lần gọi mới nhất | T13 |
| E13 | Thu hồi phiên hiện tại; tải lại danh sách khi phiên hiện tại đã bị thu hồi nơi khác | Thẻ "Thiết bị này" không có nút thu hồi; `401 AUTH_SESSION_REVOKED` → đăng nhập lại | T11 |
| E14 | Mất mạng, backend tắt, response thiếu `message` | `toApiError` trả `NETWORK`; parse được response không có `message` | T04 |
| E15 | Refresh trả `403` vì nhà xe/chi nhánh trong cookie mất quyền | Đăng nhập lại với lý do `tenant-lost`/`branch-lost`, không đưa về màn chọn | T07, T09, T10 |
| E16 | Kết quả refresh cũ về sau khi tab vừa đổi nhà xe | Bỏ theo `authGeneration` | T06 |
| E17 | Tab khác đăng nhập tài khoản khác (cookie đổi người dùng) | `contextChanged` theo `userId` → dải lệch | T06, T09 |
| E18 | Tab khác chỉ đổi chi nhánh | `contextChanged` theo `branchId` → dải lệch | T06, T09 |
| E19 | Tab đang ở màn chọn nhà xe (`tenantId = null`), tab khác đã chọn | `contextChanged` → dải lệch | T06 |
| E20 | Mở trang khi chưa có cookie | Vào `/login` bình thường, không thông báo đỏ | T06 |
| E21 | Đã tạo tài khoản trong form nhưng lưu nhà xe lỗi hoặc hủy | Báo tài khoản đã được lưu; lưu lỗi thì giữ người đã chọn; sau này tìm lại được trong ô tìm | T15, T16 |
| E22 | Hai Super Admin cùng lúc gỡ hai chủ khác nhau | Backend có thể xóa cả hai (đều đọc thấy còn 2 chủ). FE không chặn được; ghi R7 cho backend | R7 |

---

# 10. Risks

| # | Rủi ro | Khả năng / Ảnh hưởng | Cách xử lý |
|---|---|---|---|
| R1 | Q10: biên bản 22/10 chọn modal đăng nhập lại tại chỗ; Hình 6 ngày 02/12 chọn về `/login` | Cao / Vừa | Làm theo Hình 6. Nếu Hiếu chốt modal, thêm task riêng; khi đó còn phải chốt gửi lại request nào sau khi đăng nhập lại (chỉ khi cùng người dùng và ngữ cảnh) |
| R2 | Nhánh `refactor-auth`, `giangdt-user` còn đổi hợp đồng | Vừa / Vừa | Hợp đồng gom ở model và service; đổi thì sửa T04/T12 trước, chạy lại spec |
| R3 | Seed V2 có tên tiếng Việt sai mã hóa | Chắc chắn / Thấp | Chỉ ảnh hưởng hiển thị dữ liệu mẫu |
| R4 | `GET /super-admin/users` trả `Page` gốc của Spring | Chắc chắn / Thấp | Bọc trong `SuperAdminUserService`; báo giangdt đổi sang `PageResponse` |
| R5 | Mỗi lần đăng nhập khi chạy thử tạo một phiên, quá 5 thì phiên cũ bị đẩy ra | Cao / Thấp | Chủ động dùng cho E4; các bước khác đăng xuất sau khi xong |
| R6 | Test cũ dựa trên API cũ lỗi hàng loạt sau T01 | Chắc chắn / Thấp | Ghi mốc ở T01; mỗi task sửa test của file mình đụng |
| R7 | Gỡ chủ đồng thời có thể để nhà xe không còn chủ (E22) | Thấp / Cao | Việc của backend (khóa dòng hoặc kiểm tra lại sau khi xóa); ghi vào sổ tay để báo nhóm |
| R8 | Lỗi `ERR_400` của `POST /super-admin/users` hiện chỉ do trùng email | Vừa / Thấp | Nếu backend thêm lý do khác cùng mã, đổi T15 sang hiện thông báo chung |

---

# 11. Verification Plan

**Tự động:** `npx ng build` và `npx ng test --watch=false` sau mỗi task.

**Mốc T01 (03/12/2026):** `frontend/` lấy từ `e47aed8` (74 file). `npm ci` xong (Node 22.23.4, npm 10.9.9). `ng build` qua. `ng test --watch=false`: 17 file, **163/163 test đạt**, không có test lỗi gốc (test cũ dùng dữ liệu giả nên chưa lộ chỗ lệch API). Chạy `ng serve`: trang chủ `200`, `POST /api/v1/auth/login` qua proxy `4200 → 8080` trả `200` kèm cookie `refreshToken` (`Path=/api/v1/auth; Secure; HttpOnly; SameSite=Strict`).

**Dữ liệu thử T03 (03/12/2026, DB `car_rental_integration`):** tạo nhà xe `RentCar Test 2` (`rentcar-test-2.vn`) với `admin@rentcarhanoi.vn` làm chủ (`201`). Đăng nhập `admin@rentcarhanoi.vn` trả `tenantId = null`, `availableTenants` = `hanoi.carrental.local`, `rentcar-test-2.vn` (đều `TENANT_ADMIN`). Chạy lại đoạn lệnh trong README trả `409 TENANT_DOMAIN_ALREADY_EXISTS` đúng như ghi.

**Kết quả giai đoạn 2 (03/12/2026):** T04–T11 xong. `ng build` qua (không cảnh báo ngân sách CSS sau khi chuyển kiểu dải cảnh báo vào `styles.css`). `ng test --watch=false`: 20 file, **220/220 đạt** (thêm `auth-error-policy.spec.ts` 20 test, `notification.service.spec.ts`, `sessions.spec.ts`, viết lại `auth.service.spec.ts` và `auth.interceptor.spec.ts`, thêm ca 403 cho màn chọn nhà xe, dải lệch tab, 5 lý do trên màn đăng nhập). Khác plan: (1) thêm `AuthErrorHandler`; (2) `RefreshResult` có thêm `discarded` cho E16; (3) màn đăng nhập chỉ điền email của tài khoản mẫu, bỏ mật khẩu seed viết cứng trong code cũ; danh sách tài khoản mẫu đổi theo seed V2; (4) `UserInfo.roleCode` cho phép `null` (backend trả `null` khi chưa chọn nhà xe); (5) không tách `session.service.spec.ts`, các API của `SessionService` được kiểm qua `sessions.spec.ts`. Chưa chạy thử trên trình duyệt với backend thật (gộp ở T20).

**Kết quả giai đoạn 3 (03/12/2026):** T12–T19 xong. `ng build` qua. `ng test --watch=false`: 21 file, **201/201 đạt** (bỏ 2 file test của `admin-email-check`; thêm `super-admin-user.service.spec.ts`, `user-picker.spec.ts`; viết lại spec của `TenantService`, form, chi tiết; thêm ca bỏ phản hồi cũ cho danh sách). Khác plan: (1) không tạo `tenant-v2.models.ts` chạy song song: cả giai đoạn làm trong một lượt nên viết lại thẳng `tenant.models.ts` và các màn, T19 gộp vào (xóa `admin-email-check*`, bỏ re-export `ApiSuccess`/`ApiFailure` khỏi `auth.models.ts`); (2) bỏ giới hạn 10 chủ mỗi lần tạo của FE cũ vì `CreateTenantRequestDTO` hiện không giới hạn; (3) ô chọn tài khoản chặn phím Enter để không gửi nhầm form nhà xe.

**Kết quả T20 (03/12/2026, Edge trên localhost:4200, tạm dừng theo yêu cầu người học):**
- Đạt: 1, 2, 3, 5, 7, 8, 12, 13, 14, 15, 16, 17. Kịch bản 6: access token đặt 45 giây, mở danh sách sau khi hết hạn thấy `GET 401` → `refresh-token 200` → `GET 200`.
- Đạt một phần: 9 (lệch chi nhánh và lệch nhà xe đều hiện dải cảnh báo, "Tải lại trang" hỏi xác nhận; mới thử bằng nút "Làm mới token", chưa thử đường token hết hạn trên request thật); 11 (đúng lý do `tenant-lost`, thử bằng nút "Làm mới token").
- Chưa chạy: 4, 18 (responsive), 19.
- Không thử được trên giao diện: 10, vì người dùng nhà xe chưa có màn nào gọi API theo nhà xe (chỉ kiểm bằng spec).
- Phát hiện: sau khi tải lại trang, tài khoản 2 nhà xe mất mục "Đổi nhà xe" vì `refresh-token` trả `availableTenants = null` khi đã chọn nhà xe (giới hạn backend, đã ghi ở plan cũ 19/10). Vào thẳng `/select-tenant` lúc đó hiện câu "nhà xe của bạn đang tạm ngưng" là sai nghĩa, cần sửa FE.
- **Đã sửa sau T20 (chưa chạy lại trên trình duyệt):** tab lưu danh sách nhà xe vào `sessionStorage` (không chứa token) và khôi phục sau khi tải lại, xóa khi đăng nhập mới hoặc xóa phiên; tab mở mới vẫn chưa có danh sách cho tới khi đăng nhập lại, nên màn chọn nhà xe đổi câu thông báo. Thêm: hộp xác nhận ở chi tiết nhà xe tự cuộn vào tầm nhìn; `.btn-sm` cao tối thiểu 44px (kịch bản 18). Còn chưa chạy: 4, 18, 19.
- **Chạy nốt (Edge headless qua DevTools Protocol, 03/12):** 4 đạt. 18 đạt sau khi sửa `.link-back` (cao 23px → 44px): login, trang chủ, danh sách, tạo, chi tiết, ô chọn tài khoản, sửa, thiết bị, chọn nhà xe, chọn chi nhánh ở 360/390/768/1280px không cuộn ngang, không còn nút/ô thấp hơn 44px. Sửa "Đổi nhà xe" sau tải lại: đạt. 9 qua đường request thật: giả lập một phản hồi `AUTH_TOKEN_EXPIRED` cho `GET /sessions` sau khi đổi chi nhánh bằng cookie → gọi `refresh-token`, không gửi lại, hiện dải lệch. Không có lỗi JavaScript.
- **19: lỗi backend tái hiện 5/5 lần** (R7): hai Super Admin cùng lúc gỡ hai chủ khác nhau đều nhận `200`, nhà xe còn **0 chủ**. Cần sửa ở backend.

**Chạy thử trên Chrome (T20)**, backend `integration/2026-12` ở 8080, dữ liệu T03:

| # | Kịch bản | Kết quả mong đợi | Bắt buộc |
|---|---|---|---|
| 1 | Chưa đăng nhập mở `/tenants` | Về `/login`, không thông báo đỏ | Có |
| 2 | Super Admin đăng nhập | `/home`, menu có "Nhà xe", "Thiết bị đăng nhập" | Có |
| 3 | `admin@rentcarhanoi.vn` (2 nhà xe sau T03) | `/select-tenant` có 2 thẻ, chọn RentCar → `/select-branch` → `/home` | Có |
| 4 | `sale@rentcarhanoi.vn` (không có chi nhánh) | Thẳng `/home` | Có |
| 5 | Tải lại trang ở `/tenants` | Ở lại `/tenants` | Có |
| 6 | Đợi access token hết hạn (15 phút) rồi tải danh sách | Tự làm mới, có dữ liệu | Có |
| 7 | Đăng nhập cùng tài khoản thêm 5 lần ở trình duyệt khác, quay lại tab đầu thao tác | `/login` với lý do "đã bị thu hồi" | Có |
| 8 | Trang thiết bị: thu hồi một thiết bị, rồi "Đăng xuất các thiết bị khác" | Danh sách cập nhật, toast có số thiết bị | Có |
| 9 | `admin@rentcarhanoi.vn` mở 2 tab; tab A chọn nhà xe 2; tab B đợi token hết hạn rồi thao tác | Tab B hiện dải lệch, request không được gửi lại; "Tải lại trang" hỏi xác nhận rồi đưa tab B về đúng ngữ cảnh mới | Có |
| 10 | Super Admin khóa nhà xe 2 trong lúc `admin@` đang ở nhà xe 2, token còn hạn, rồi thao tác | Về `/select-tenant`, nhà xe 2 không chọn được, chọn RentCar được | Có |
| 11 | Như 10 nhưng đợi token hết hạn rồi mới thao tác | `/login` với lý do mất quyền nhà xe | Có |
| 12 | Tạo nhà xe: tìm chủ có sẵn + tạo chủ mới trong form, domain chữ hoa | 201, chuyển sang chi tiết, domain chữ thường, 2 chủ | Có |
| 13 | Tạo nhà xe trùng domain sau khi đã tạo tài khoản chủ mới | Lỗi dưới ô domain, chủ đã chọn vẫn còn, có câu báo tài khoản đã lưu | Có |
| 14 | Sửa hồ sơ, xóa trống số điện thoại | Lưu, số điện thoại trống | Có |
| 15 | Khóa rồi mở nhà xe | Trạng thái đổi, có xác nhận | Có |
| 16 | Thêm chủ, gỡ chủ đến khi còn 1 | Nút gỡ tắt khi còn 1 | Có |
| 17 | Người dùng nhà xe mở `/tenants` | Về `/home` | Có |
| 18 | 360px, 390px, 768px, 1280px | Không cuộn ngang, nút cao ≥ 44px | Có |
| 19 | Hai Super Admin cùng gỡ hai chủ khác nhau của nhà xe có 2 chủ | Ghi kết quả thực tế cho R7 | Không |

`409 TENANT_CONTEXT_MISMATCH` từ backend chỉ xảy ra khi FE gửi header lệch token, điều mà E3 đã chặn trước; ca này kiểm bằng spec T09.

---

# 12. Rollout Plan

Chỉ chạy local. Code nằm trên `integration/2026-12`; commit theo từng giai đoạn, push khi người học đồng ý.

# 13. Future Improvements

- Hoàn thiện thao tác ghi của màn Người dùng sau khi chốt F16, F18.
- Modal đăng nhập lại tại chỗ nếu Hiếu chốt (Q10, R1).
- Build production và cấu hình Nginx theo `Architecture-Diagram.md`.

# 14. Giai đoạn 4A — Quản lý chi nhánh

**Phạm vi ngày 03/12/2026** — Tiếp tục cách A. Hoàn thành một luồng chi nhánh từ điều hướng đến API và test. Dùng [onboarding mục 9.3](../../overviews/onboarding.md#93-module-quản-lý-chi-nhánh-branch-management) cho bố cục mobile và DTO/controller trên `integration/2026-12` cho hợp đồng. Phạm vi là frontend Chi nhánh. GPS, danh sách xe, quota theo gói và màn chỉ đọc của STAFF/SALE cần thêm dữ liệu hoặc API phù hợp.

| API dưới `/api/v1/branches` | Hợp đồng |
|---|---|
| `GET /` | `page` từ 0, `size` mặc định 10, `keyword` theo tên hoặc số điện thoại, `isActive` tùy chọn. Chuẩn hóa `Page` (`content`, `number`, `size`, `totalElements`, `totalPages`, `last`) sang `PageResponse`. |
| `GET /{id}` | `id`, `name`, `address`, `phone`, `email`, `isActive`, `vehicleCount`, `createdAt`, `updatedAt`, `version`. Trường liên hệ có thể `null`. |
| `POST /`, `PUT /{id}` | Tên bắt buộc ≤ 255 ký tự sau trim, địa chỉ ≤ 500, điện thoại tùy chọn theo `^(0\|\+84)[0-9]{8,10}$`, email tùy chọn đúng định dạng và ≤ 255 theo schema. Trường tùy chọn trống gửi `null` để xóa khi sửa. PUT gửi `version` từ GET chi tiết. Thành công HTTP 200, trả Chi nhánh. |
| `PATCH /{id}/status`, `DELETE /{id}` | PATCH gửi `{ isActive }`. Cả hai trả 200, `data` có thể vắng. GET lại chi tiết sau thành công. DELETE đánh dấu ngừng hoạt động và có kiểm tra xe/đơn thuê riêng. |

| Task | Đầu ra và tiêu chí |
|---|---|
| T21 · Hợp đồng và danh sách | `core/models/branch.models.ts`, `features/branches/branch.service.ts`, `branch-list/`, route và menu `/branches`. Dùng lại token UI, interceptor và quyền `branch:manage`. Yêu cầu tenant đã chọn, cho phép chủ nhà xe chưa có chi nhánh tạo chi nhánh đầu tiên. Danh sách dạng thẻ có tải/rỗng/lỗi, lọc và phân trang. Tìm/lọc quay lại trang đầu và hủy request cũ. |
| T22 · Tạo và sửa | `branch-form/` dùng `NonNullableFormBuilder`, các trường ban đầu rỗng và điền từ GET ở chế độ sửa. Dùng cùng form ở `/branches/new` và `/branches/:branchId/edit`. Lỗi validation hiển thị theo ô. Khi bản sửa đã cũ, giữ dữ liệu đang nhập và cho tải lại bản mới có xác nhận. BE quyết định lỗi quota/trùng tên bằng mã thực tế `ERR_400`. |
| T23 · Chi tiết và trạng thái | `branch-detail/` hiển thị thông tin và số xe. Tạm ngưng, kích hoạt và xóa đều hỏi xác nhận. Hiện thông báo backend khi còn xe hoặc đơn chưa hoàn tất. Sau sửa/xóa, lấy lại dữ liệu để đồng bộ trạng thái và `version`. Chi nhánh đang chọn vừa ngừng hoạt động cần thông báo chọn lại ngữ cảnh. |
| T24 · Xác minh | Chạy `ng test --watch=false` và `ng build`. Kiểm các request và body bằng `HttpTestingController`, guard/menu, form `version` và lỗi theo ô, xác nhận đổi trạng thái/xóa. Smoke UI local với backend có sẵn nếu truy cập được, gồm kịch bản 10 dùng danh sách chi nhánh làm request theo nhà xe. Dùng dữ liệu thử riêng và khôi phục nhà xe sau ca khóa. |

**Kết quả 03/12/2026** — T21–T23 đã triển khai. `ng build` đạt và `ng test --watch=false` đạt **216/216** trên 25 suite. Qua proxy local, API danh sách và chi tiết trả 200. Kịch bản 10 xác nhận ở hai lớp. Backend trả `403 TENANT_ACCESS_DENIED` sau khi khóa nhà xe thử T03 và cho chọn lại nhà xe hợp lệ. Spec dùng interceptor thật xác nhận chuyển về `/select-tenant` và giữ phiên. Nhà xe thử T03 đã được mở lại và kiểm tra trạng thái. Công cụ trình duyệt local không kết nối được, nên lượt này chưa nghiệm thu trực quan hoặc đo bố cục responsive trên trình duyệt.

**Kiểm tra bổ sung trên Edge 03/12/2026** — Cổng 4200 vẫn phục vụ bản cũ, nên chạy working tree trên `localhost:4201`. Chọn nhà xe thử T03, mở danh sách và chi tiết, mở form rồi lưu chi nhánh Thủ Đức với giá trị hiện có. Kiểm tra xác nhận tạm ngưng, cảnh báo khi chi nhánh đang chọn ngừng hoạt động, sau đó kích hoạt lại và xác nhận trạng thái được khôi phục. Tạo/xóa qua UI và kịch bản 10 trên trình duyệt chưa chạy trong lượt này.

**Kiểm tra tiếp trên Edge 03/12/2026** — Tạo chi nhánh mẫu `UI-SMOKE-4A-0312` trong RentCar Hà Nội. Xóa qua UI chuyển mẫu sang Ngừng hoạt động. Mẫu vẫn có trong danh sách và xuất hiện đúng khi lọc trạng thái này. Kịch bản 10 đạt khi đăng nhập trực tiếp trên `4201`: Super Admin khóa T03, người dùng đang ở T03 mở Chi nhánh thì về `/select-tenant`, chọn lại T03 bị từ chối, chọn RentCar Hà Nội thành công và vào màn chọn chi nhánh. T03 đã được mở lại. Trong lần thử chuyển phiên từ `4200` sang `4201`, tab gặp giới hạn danh sách nhà xe dựa vào `sessionStorage` theo origin đã ghi ở T20, và hiển thị hướng dẫn đăng nhập lại. Chưa đo các breakpoint của kịch bản 18 trong lượt này.

# 15. Giai đoạn 4B — Tra cứu người dùng của nhà xe

**Phạm vi 03/12/2026** — Dùng API đọc hiện tại cho người đã chọn nhà xe và có `account:manage`. Các thao tác thêm, sửa, khóa và đặt lại mật khẩu chờ backend bảo vệ vai trò `TENANT_ADMIN` và thống nhất cách xử lý tài khoản dùng chung (F16, F18). Bộ lọc vai trò chờ API danh mục vai trò của nhà xe.

| Task | Đầu ra và tiêu chí |
|---|---|
| T25 · Danh sách | Kích hoạt menu Người dùng và route `/users` có guard. `GET /api/v1/users` dùng `page` bắt đầu từ 0, `size=10`, `keyword` đã trim và `isActive` tùy chọn. Chuẩn hóa `Page` gốc của Spring. Thẻ người dùng hiện tên, SĐT nếu có, vai trò, trạng thái và số bản ghi phân công chi nhánh theo API. Đổi tìm kiếm/lọc quay về trang 1, bỏ request cũ. |
| T26 · Chi tiết | `/users/:userId` dùng `GET /api/v1/users/{id}`. Hiện họ tên, email, SĐT, vai trò, trạng thái tài khoản, các chi nhánh đang được phân công và thời điểm tham gia/đăng nhập. Dùng danh sách phân công từ API, vì vai trò như chủ nhà xe có thể có quyền xem chi nhánh qua role dù danh sách này trống. `404` hiển thị thông báo nếu người đó đã rời nhà xe. |
| T27 · Kiểm chứng | Build và chạy toàn bộ test. Kiểm mapping phân trang, lọc `isActive=false`, điều hướng theo quyền, lần tải chồng nhau và chi tiết `404`. Kiểm tra API local danh sách, tìm kiếm và chi tiết nếu backend đang chạy. |

**Kết quả 03/12/2026** — T25–T27 hoàn tất trong phạm vi tra cứu. `ng build` đạt, `ng test --watch=false` đạt **220/220** trên 27 suite. API qua proxy local trả 200 khi phân trang, tìm email, lọc trạng thái và đọc chi tiết. ID không tồn tại trả 404. Chưa nghiệm thu giao diện trực quan trên trình duyệt.

**Kiểm tra bổ sung trên Edge 03/12/2026** — Trên `localhost:4201`, danh sách Người dùng của nhà xe thử tải được. Tìm theo SĐT trả về một tài khoản, trang chi tiết hiện vai trò và đúng chi nhánh phân công. Lọc Đã khóa trên nhà xe thử hiển thị trạng thái rỗng như mong đợi.
