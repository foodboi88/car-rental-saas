# Implementation Plan: Frontend Angular nối backend `integration/2026-12`

> **Ngày:** 03/12/2026 · **Nhánh:** `integration/2026-12` (code FE thêm thẳng vào nhánh này để nhánh đủ cả BE và FE)
> **Người làm:** AI dựng toàn bộ FE (quy tắc "không sinh code hoàn chỉnh" trong `CLAUDE.md` chỉ áp dụng cho backend). Người học review.
> **Nguồn code cũ:** thư mục `frontend/` ở commit `e47aed8` (nhánh `feature/huynq7-wip-2026-11-20`), bản mới nhất của FE. Plan cũ: `docs/plans/frontend/2026-10-19-frontend-auth-plan.md` ở cùng commit.
> **Chiến lược đã chốt:** cách A, dựng khung chạy được trước rồi làm từng luồng trọn vẹn: Nền → Auth → Nhà xe → (sau) Người dùng, Chi nhánh.

---

# 1. Context

## Vấn đề
FE cũ (Angular 21, viết 19–20/10/2026) chạy với backend `dynamic-rbac` và 9 API nhà xe cũ. Backend hiện tại đã khác ở ba chỗ:
1. **Auth** (`refactor-auth` của Hiếu): nhiều phiên trên mỗi tài khoản (tối đa 5), bảng mã lỗi riêng cho FE (Hình 6 trong `docs/plans/auth-login/2026-12-02-auth-flow-diagrams.md`), header `X-Tenant-Id` chống lệch nhà xe giữa hai tab, API quản lý thiết bị `/api/v1/auth/sessions`.
2. **Nhà xe**: còn 7 API (`TenantController`), không còn xóa mềm, không còn kiểm tra email, chủ nhà xe chọn theo `userId` có sẵn.
3. **Tài khoản cho Super Admin** (`giangdt-user`): `GET` và `POST /api/v1/super-admin/users` để tìm và tạo tài khoản trước khi gán làm chủ.

## Mục tiêu
- FE chạy được với backend `integration/2026-12` ở cổng 8080, qua proxy của `ng serve`.
- Luồng auth đúng Hình 6: tự làm mới token, đăng xuất khi phiên bị thu hồi, đưa về màn chọn khi mất quyền nhà xe/chi nhánh, báo lệch tab.
- Super Admin quản lý nhà xe đủ 7 API, tìm và tạo tài khoản chủ ngay trên màn hình.
- Người dùng xem và thu hồi thiết bị đăng nhập.

## Phạm vi ảnh hưởng
Chỉ thư mục `frontend/` và file plan này. Không sửa backend.

## Non-Goals
- Quản lý người dùng của nhà xe, quản lý chi nhánh (API có ở `giangdt-user`, `giangdt-branch` nhưng đang đổi): làm ở giai đoạn 4, plan riêng.
- Xe, khách hàng, đơn thuê: backend chưa có API.
- Modal đăng nhập lại tại chỗ (phương án 4 của biên bản họp 22/10): chờ Hiếu chốt, xem Rủi ro R1.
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
| Backend để chạy thử | Nhánh `integration/2026-12`, DB `car_rental_integration`, biến môi trường `JWT_SECRET` (≥ 32 byte) |

---

# 3. Conventions (lấy từ code FE cũ)

| Hạng mục | Quy ước |
|---|---|
| Cấu trúc | `core/` (auth, models, navigation, theme, testing), `layout/` (khung sau đăng nhập), `features/<màn>/`, `shared/` (icon, nút sáng/tối) |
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

## 4.1 Hợp đồng backend (đã đối chiếu code và gọi thử ngày 03/12)

**Bọc chung:** thành công `{ success: true, data, message, timestamp }`; lỗi `{ success: false, error: { code, message }, data?, timestamp }`. Với `VALIDATION_ERROR`, `data` là `{ tênTrường: thôngBáo }` (đã gọi thử: `{"name":"Vui lòng nhập tên nhà xe","adminUserIds":"Vui lòng chọn ít nhất một chủ nhà xe"}`).

**Auth** (`/api/v1/auth`)

| API | Body | `data` trả về |
|---|---|---|
| `POST /login` | `{ email, password }` | `AuthPayload` + cookie `refreshToken` |
| `POST /refresh-token` | không, dùng cookie | `AuthPayload` + cookie mới. Không có cookie: `401 AUTH_UNAUTHORIZED` |
| `POST /select-tenant` | `{ tenantId }` | `AuthPayload` |
| `POST /switch-branch` | `{ activeBranchId }` | `AuthPayload` |
| `POST /logout` | không | chuỗi, xóa cookie |
| `GET /sessions` | không | `UserSession[]` |
| `DELETE /sessions/{sessionId}` | không | `sessionId` |
| `POST /sessions/revoke-others` | không | `{ revokedCount: number }` |

`AuthPayload` giữ nguyên cấu trúc FE cũ: `accessToken`, `expiresIn` (giây), `user` (`id`, `email`, `fullname`, `phone`, `tenantId`, `tenantName`, `roleCode`, `permissions`, `activeBranchId`, `assignedBranches[]`), `availableTenants[]`. Gọi thử 03/12: tài khoản thuộc 1 nhà xe nhận `availableTenants` 1 phần tử ngay cả khi đã có `tenantId`.

`UserSession`: `id`, `deviceName`, `ipAddress`, `lastActiveAt`, `createdAt`, `expiresAt`, `isCurrent`.

**Bảng mã lỗi auth FE phải xử lý** (Hình 6, khớp `ErrorCode.java`)

| HTTP | `error.code` | Hành động FE |
|---|---|---|
| 401 | `AUTH_TOKEN_EXPIRED` | Gọi `refresh-token` một lần rồi gửi lại request. Nếu chính request là `refresh-token` thì đăng xuất |
| 401 | `AUTH_SESSION_REVOKED` | Xóa phiên, về `/login?reason=revoked`, không làm mới |
| 401 | `AUTH_ACCOUNT_LOCKED` | Xóa phiên, về `/login?reason=locked` |
| 401 | `AUTH_UNAUTHORIZED` | Request là `/login`: để màn đăng nhập hiện lỗi. Request khác: xóa phiên, về `/login?reason=expired` |
| 403 | `TENANT_ACCESS_DENIED` | Thông báo + về `/select-tenant`, không đăng xuất |
| 403 | `BRANCH_ACCESS_DENIED` | Thông báo + về `/select-branch`, không đăng xuất |
| 403 | `AUTH_FORBIDDEN` | Ở lại trang, thông báo thiếu quyền |
| 409 | `TENANT_CONTEXT_MISMATCH` | Hiện dải cảnh báo "tab này đang ở nhà xe khác", nút tải lại trang |
| 400/404/409/500 khác | mã nghiệp vụ | Trả lỗi về component để hiện tại form hoặc thông báo |

**Header `X-Tenant-Id`:** backend so với `tenant_id` trong token cho mọi request trừ `select-tenant` và `/sessions/**`, bỏ qua với Super Admin. Thiếu header thì không kiểm tra.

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

- `Tenant`: `id`, `name`, `domain`, `logoUrl`, `contactEmail`, `contactPhone`, `planTier` (`FREE`…), `isActive`, `createdAt`, `updatedAt`. Không còn `settings`.
- `TenantDetail`: `{ tenant: Tenant, tenantAdmins: TenantAdmin[] }`; `TenantAdmin`: `userId`, `fullName`, `email`, `isActive`.
- `PageResponse<T>`: `items`, `pageNumber`, `pageSize`, `totalElements`, `totalPages`, `isLast`.
- Mã lỗi nghiệp vụ: `TENANT_DOMAIN_ALREADY_EXISTS` 409, `TENANT_ADMIN_NOT_FOUND` 404, `TENANT_ADMIN_INACTIVE` 400, `TENANT_ADMIN_IDS_DUPLICATED` 400, `TENANT_ADMIN_IS_SUPER_ADMIN` 400, `TENANT_ADMIN_ALREADY_ASSIGNED` 409, `TENANT_ADMIN_NOT_ASSIGNED` 404, `TENANT_LAST_ADMIN_CANNOT_BE_REMOVED` 409, `TENANT_NOT_FOUND` 404, `ERR_400` (page/size sai).

**Tài khoản cho Super Admin** (`/api/v1/super-admin/users`)

| API | Body / tham số | `data` |
|---|---|---|
| `GET` | `keyword?`, `page`, `size` (mặc định 10) | **`Page` của Spring** (`content`, `number`, `size`, `totalElements`, `totalPages`, `last`…), khác `PageResponse` |
| `POST` | `{ email, password (6–50), fullname, phone? (^(0\|\+84)[0-9]{9}$), avatarUrl? }` | `SuperAdminUser` (HTTP 200). Email trùng: `400 ERR_400` |

`SuperAdminUser`: `id`, `email`, `fullname`, `phone`, `avatarUrl`, `createdAt`. Danh sách đã loại tài khoản bị khóa và Super Admin.

## 4.2 Hợp đồng phía FE

### `AuthService` (`core/auth/auth.service.ts`, sửa)
| Thành phần | Mô tả |
|---|---|
| `session`, `user`, `availableTenants`, `isSuperAdmin`, `canChangeBranch`, `canChangeTenant` | Giữ như cũ |
| `tabTenantId: Signal<string \| null>` | **Mới.** Nhà xe mà tab này đang làm. Đặt khi `login`, `selectTenant` và khi `restoreSession` lúc tab chưa có giá trị. **Không** ghi đè khi `refresh()` thường, để phát hiện tab khác đã đổi nhà xe |
| `login`, `selectTenant`, `switchBranch`, `refresh`, `restoreSession`, `logout`, `clearSession`, `accessToken` | Giữ chữ ký. `clearSession()` xóa thêm `tabTenantId` |
| `events`, `AuthEvent`, `log()` | **Bỏ** (nhật ký demo trên trang chủ) |

### `resolveAuthErrorAction` (`core/auth/auth-error-policy.ts`, mới, hàm thuần)
- Vào: `(status: number, code: string, url: string)`.
- Ra: một trong `'refresh-and-retry' | 'logout' | 'select-tenant' | 'select-branch' | 'forbidden-toast' | 'tab-mismatch' | 'pass-through'`, kèm `reason?: 'expired' | 'revoked' | 'locked'` cho `logout`.
- Đúng bảng mã lỗi ở 4.1. Không gọi DI, test thuần.

### `authInterceptor` (`core/auth/auth.interceptor.ts`, viết lại)
- Bỏ qua URL không bắt đầu bằng `/api/`.
- Gắn `Authorization: Bearer` khi có token. Gắn `X-Tenant-Id: tabTenantId` khi không phải Super Admin và `tabTenantId` khác `null`.
- Không làm mới khi request là `/auth/login` hoặc `/auth/refresh-token`.
- Lỗi: gọi `resolveAuthErrorAction`, thực hiện hành động, rồi luôn ném lại lỗi gốc cho caller (trừ `refresh-and-retry` thành công thì trả kết quả request gửi lại).
- Giữ hành vi cũ: sau khi làm mới mà nhà xe hoặc chi nhánh khác trước thì không gửi lại, đưa về `nextRouteFor`.

### `NotificationService` (`core/notify/notification.service.ts`, mới)
- `toasts: Signal<Toast[]>`, `show(message, kind: 'info' | 'error' | 'success')`, `dismiss(id)`; tự tắt sau 5 giây.
- `tabMismatch: Signal<boolean>`, `raiseTabMismatch()`.
- Hiển thị bởi component `ToastHost` (`shared/toast-host/toast-host.ts`) đặt trong `app.ts`, và dải cảnh báo trong `AppShell`.

### `SessionService` (`core/auth/session.service.ts`, mới)
`list(): Observable<UserSession[]>`, `revoke(sessionId): Observable<string>`, `revokeOthers(): Observable<number>`.

### `TenantService` (`features/tenants/tenant.service.ts`, viết lại)
`list(query): Observable<PageResponse<Tenant>>`, `get(id): Observable<TenantDetail>`, `create(req): Observable<Tenant>`, `update(id, req): Observable<Tenant>`, `setActive(id, isActive): Observable<Tenant>`, `addAdmin(id, userId): Observable<TenantDetail>`, `removeAdmin(id, userId): Observable<TenantDetail>`.

### `SuperAdminUserService` (`features/tenants/super-admin-user.service.ts`, mới)
- `search(keyword, page, size): Observable<UserPage>` đổi `Page` của Spring thành `{ items, totalElements, pageNumber, totalPages }` để component không biết khác biệt.
- `create(req: CreateUserRequest): Observable<SuperAdminUser>`.

### Model (`core/models/`)
- `auth.models.ts`: bỏ `AuthEvent`; thêm `UserSession`, hằng `AUTH_ERROR_CODES`.
- `api.models.ts` (mới): chuyển `ApiSuccess`, `ApiFailure` từ `auth.models.ts` sang, thêm `PageResponse<T>`.
- `tenant.models.ts`: viết lại theo 4.1 (`Tenant`, `TenantAdmin`, `TenantDetail`, `TenantListQuery`, `CreateTenantRequest`, `UpdateTenantRequest`); bỏ `settings`, `AdminInput`, `AdminEmailCheckResult`, `AdminResult`, `CreateTenantResult`, `TenantPage`.
- `user.models.ts` (mới): `SuperAdminUser`, `CreateUserRequest`, `UserPage`.

---

# 5. Target Architecture

```
Component ──gọi──> Feature service (TenantService, SuperAdminUserService, SessionService)
                         │ HttpClient
                         ▼
                authInterceptor ── gắn Bearer + X-Tenant-Id
                         │ lỗi
                         ▼
         resolveAuthErrorAction(status, code, url)
            ├─ refresh-and-retry ─> AuthService.refresh() ─> gửi lại request
            ├─ logout ───────────> AuthService.clearSession() ─> /login?reason=…
            ├─ select-tenant / select-branch ─> NotificationService.show + điều hướng
            ├─ forbidden-toast ──> NotificationService.show
            ├─ tab-mismatch ─────> NotificationService.raiseTabMismatch()
            └─ pass-through ─────> component tự hiện lỗi (toApiError)
                         ▼
                 proxy ng serve ─> backend :8080
```

**Quyết định**
| Quyết định | Lý do |
|---|---|
| Tách bảng mã lỗi thành hàm thuần `resolveAuthErrorAction` | Bảng 9 dòng dễ sai; hàm thuần test được từng dòng mà không dựng interceptor |
| `tabTenantId` không đổi theo `refresh()` | Cookie refresh dùng chung giữa các tab. Nếu tab A đổi nhà xe, tab B làm mới sẽ nhận token nhà xe mới; giữ `tabTenantId` cũ thì backend trả `409` và tab B biết mình lệch, thay vì âm thầm ghi vào nhà xe khác |
| Bọc `Page` của Spring trong `SuperAdminUserService` | API `super-admin/users` trả cấu trúc khác `PageResponse`; giữ khác biệt ở một chỗ, và báo giangdt (R4) |
| Chọn chủ bằng ô tìm kiếm tài khoản, tạo tài khoản ngay trong form | Backend nhận `userId`; Super Admin cần tìm người có sẵn hoặc tạo mới mà không rời màn tạo nhà xe |
| Bỏ nhật ký auth trên trang chủ | Chỉ để demo lúc 10/2026, thêm code phải bảo trì |

---

# 6. Artifact Registry

| File (dưới `frontend/src/app/` trừ khi ghi khác) | Loại | Task | Hợp đồng |
|---|---|---|---|
| `frontend/` (toàn bộ, từ `e47aed8`) | tạo | T01 | |
| `frontend/README.md` | sửa | T02 | |
| `core/models/api.models.ts` | tạo | T03 | 4.2 Model |
| `core/models/auth.models.ts` | sửa | T03 | 4.2 Model |
| `core/auth/api-error.ts` | sửa (import) | T03 | |
| `core/testing/auth-fixtures.ts` | sửa | T03 | |
| `core/auth/auth.service.ts` + spec | sửa | T04 | `AuthService` |
| `features/home/home.ts`, `.html`, `.css`, spec | sửa | T04 | |
| `core/auth/auth-error-policy.ts` + spec | tạo | T05 | `resolveAuthErrorAction` |
| `core/notify/notification.service.ts` + spec | tạo | T06 | `NotificationService` |
| `shared/toast-host/toast-host.ts` | tạo | T06 | |
| `app.ts` | sửa | T06 | |
| `layout/app-shell/app-shell.ts`, `.html`, `.css` | sửa | T06 | dải lệch tab |
| `core/auth/auth.interceptor.ts` + spec | sửa | T07 | `authInterceptor` |
| `features/login/login.ts`, `.html`, spec | sửa | T08 | lý do `revoked`, `locked`, `expired` |
| `core/auth/session.service.ts` + spec | tạo | T09 | `SessionService` |
| `features/sessions/sessions.ts`, `.html`, `.css`, spec | tạo | T09 | |
| `app.routes.ts`, `core/navigation/nav-items.ts` + spec | sửa | T09, T13 | |
| `core/models/tenant.models.ts`, `core/models/user.models.ts` | sửa / tạo | T10 | 4.2 Model |
| `core/testing/tenant-fixtures.ts` | sửa | T10 | |
| `features/tenants/tenant.service.ts` + spec | sửa | T11 | `TenantService` |
| `features/tenants/super-admin-user.service.ts` + spec | tạo | T11 | `SuperAdminUserService` |
| `features/tenants/tenant-list/*` | sửa | T12 | |
| `features/tenants/user-picker/user-picker.ts`, `.html`, `.css`, spec | tạo | T13 | |
| `features/tenants/tenant-form/*`, `features/tenants/tenant-validators.ts` + spec | sửa | T14 | |
| `features/tenants/tenant-detail/*` | sửa | T15 | |
| `features/tenants/admin-email-check.ts` + spec, `features/tenants/admin-email-check-note/` | xóa | T15 | |
| `docs/plans/frontend/2026-12-03-frontend-plan.md` (mục 11 kết quả) | sửa | T16 | |

---

# 7. Task Graph

**Chiến lược:** cách A (người học chọn 03/12). Các cách không chọn: B (hợp đồng trước, giao diện sau: thấy kết quả muộn), C (nhà xe trước: chạy trên interceptor thiếu), D (thử auth riêng trước: giống A nhưng giai đoạn đầu có thể bỏ).

| Giai đoạn | Task | Phụ thuộc | Xem được sau giai đoạn |
|---|---|---|---|
| 1. Nền | T01 Chép FE cũ, chạy build và test gốc | | Super Admin đăng nhập, vào khung ứng dụng (màn nhà xe còn lỗi API là đúng) |
| | T02 README cách chạy | T01 | |
| 2. Auth | T03 Model chung và auth | T01 | Đủ 3 kiểu tài khoản đăng nhập; hết hạn token tự làm mới; bị thu hồi phiên về `/login`; lệch tab có cảnh báo; trang thiết bị đăng nhập |
| | T04 `AuthService` + trang chủ | T03 | |
| | T05 `resolveAuthErrorAction` | T03 | |
| | T06 Thông báo và dải lệch tab | T01 | |
| | T07 Interceptor mới | T04, T05, T06 | |
| | T08 Màn đăng nhập hiện lý do | T07 | |
| | T09 Trang thiết bị đăng nhập | T04, T06 | |
| 3. Nhà xe | T10 Model nhà xe và tài khoản | T03 | Danh sách, chi tiết, tạo, sửa, khóa/mở, thêm/gỡ chủ, tạo tài khoản chủ mới |
| | T11 `TenantService`, `SuperAdminUserService` | T10 | |
| | T12 Danh sách | T11 | |
| | T13 Ô chọn tài khoản | T11 | |
| | T14 Form tạo/sửa | T13 | |
| | T15 Chi tiết, thêm/gỡ chủ, xóa file cũ | T13 | |
| | T16 Chạy thử toàn bộ trên Chrome, ghi kết quả | T08, T09, T12, T14, T15 | |
| 4. Sau | Người dùng, chi nhánh | T16 + nhánh đồng đội ổn định | Plan riêng |

```
T01 ─┬─ T02
     ├─ T03 ─┬─ T04 ─┬────────────── T07 ─ T08 ─┐
     │       ├─ T05 ─┘                           │
     │       └─ T10 ─ T11 ─┬─ T12 ───────────────┤
     │                     └─ T13 ─┬─ T14 ───────┤
     │                             └─ T15 ───────┼─ T16
     └─ T06 ─┬─ (T07)                            │
             └─ T09 (cần T04) ───────────────────┘
```
T05 và T06 chạy song song với T04. T10–T11 có thể làm song song với giai đoạn 2 vì không phụ thuộc interceptor, nhưng T12–T15 chỉ chạy thử sau T07.

---

# 8. Task Specifications

## T01: Chép FE cũ và lấy mốc build/test (giai đoạn 1)
- **Input:** commit `e47aed8`. **Output:** thư mục `frontend/` cho mọi task sau.
- **Files:** tạo `frontend/**` bằng `git checkout e47aed8 -- frontend`. Không chép `dist/`, `node_modules/` (đã có trong `frontend/.gitignore`).
- **Việc làm:** `npm ci`, `npx ng build`, `npx ng test --watch=false`. Ghi số test đạt/lỗi làm mốc vào mục 11.
- **Acceptance:** `ng build` thành công; `ng test` chạy hết (test lỗi do API cũ được phép, ghi danh sách); `git status` chỉ có file trong `frontend/`.

## T02: README cách chạy (giai đoạn 1)
- **Files:** sửa `frontend/README.md`.
- **Nội dung:** backend nhánh `integration/2026-12` ở 8080 với `JWT_SECRET` và DB riêng; `npm ci`, `npm start`, mở `http://localhost:4200` bằng Chrome; tài khoản thử (`superadmin@carrental.vn`, `admin@`, `staff@`, `sale@rentcarhanoi.vn`, mật khẩu seed); `npm test`.
- **Acceptance:** làm theo README trên máy sạch chạy được tới màn đăng nhập.

## T03: Model chung và auth (giai đoạn 2)
- **Files:** tạo `core/models/api.models.ts`; sửa `core/models/auth.models.ts`, `core/auth/api-error.ts`, `core/testing/auth-fixtures.ts`.
- **Việc làm:** chuyển `ApiSuccess`, `ApiFailure` sang `api.models.ts`, thêm `PageResponse<T>`; thêm `UserSession`, `AUTH_ERROR_CODES` (8 mã của bảng 4.1); bỏ `AuthEvent`. Fixture thêm `sessionFixture()`.
- **Acceptance:** `ng build` qua; `toApiError` với body `VALIDATION_ERROR` mẫu ở 4.1 trả `fields.name = 'Vui lòng nhập tên nhà xe'`.

## T04: `AuthService` và trang chủ (giai đoạn 2)
- **Files:** sửa `core/auth/auth.service.ts` + spec; `features/home/*`.
- **Việc làm:** thêm `tabTenantId` theo 4.2; bỏ `events`/`log`; trang chủ bỏ khối nhật ký, giữ thông tin phiên.
- **Acceptance (spec):**
  - `login()` với payload có `tenantId = A` → `tabTenantId() === A`.
  - `selectTenant(B)` → `tabTenantId() === B`.
  - `refresh()` trả `tenantId = B` khi `tabTenantId() === A` → vẫn `A` (E3).
  - `restoreSession()` khi `tabTenantId() === null`, payload `tenantId = A` → `A`.
  - `clearSession()` → `tabTenantId() === null`.

## T05: `resolveAuthErrorAction` (giai đoạn 2)
- **Files:** tạo `core/auth/auth-error-policy.ts` + spec.
- **Acceptance (mỗi dòng một test):**
  - `(401, 'AUTH_TOKEN_EXPIRED', '/api/v1/tenants')` → `refresh-and-retry`.
  - `(401, 'AUTH_TOKEN_EXPIRED', '/api/v1/auth/refresh-token')` → `logout`, `expired`.
  - `(401, 'AUTH_SESSION_REVOKED', any)` → `logout`, `revoked`.
  - `(401, 'AUTH_ACCOUNT_LOCKED', any)` → `logout`, `locked`.
  - `(401, 'AUTH_UNAUTHORIZED', '/api/v1/auth/login')` → `pass-through`.
  - `(401, 'AUTH_UNAUTHORIZED', '/api/v1/tenants')` → `logout`, `expired`.
  - `(403, 'TENANT_ACCESS_DENIED', any)` → `select-tenant`.
  - `(403, 'BRANCH_ACCESS_DENIED', any)` → `select-branch`.
  - `(403, 'AUTH_FORBIDDEN', any)` → `forbidden-toast`.
  - `(409, 'TENANT_CONTEXT_MISMATCH', any)` → `tab-mismatch`.
  - `(409, 'TENANT_DOMAIN_ALREADY_EXISTS', any)` → `pass-through`.
  - `(0, 'NETWORK', any)` → `pass-through`.

## T06: Thông báo và dải lệch tab (giai đoạn 2)
- **Files:** tạo `core/notify/notification.service.ts` + spec, `shared/toast-host/toast-host.ts`; sửa `app.ts`, `layout/app-shell/*`.
- **Việc làm:** toast góc dưới (trên điện thoại chiếm hết bề ngang, cao tối thiểu 44px), màu theo token có sẵn; dải cảnh báo trên đầu khung khi `tabMismatch()` với nút "Tải lại trang" (`location.reload()`).
- **Acceptance:** `show('x','error')` → `toasts().length === 1`, sau 5 giây (fake timer) → 0; `raiseTabMismatch()` → dải hiện trong `AppShell` (spec component).

## T07: Interceptor mới (giai đoạn 2)
- **Files:** sửa `core/auth/auth.interceptor.ts` + spec.
- **Acceptance (spec với `HttpTestingController`):**
  - Người dùng nhà xe, `tabTenantId = A` → request có `X-Tenant-Id: A` và `Authorization`.
  - Super Admin → không có `X-Tenant-Id`.
  - `401 AUTH_TOKEN_EXPIRED` → đúng 1 lần `POST /api/v1/auth/refresh-token`, rồi gửi lại request với token mới (E1).
  - Hai request cùng lỗi `AUTH_TOKEN_EXPIRED` → chỉ 1 lần refresh (dùng `refreshInFlight$` sẵn có) (E2).
  - `401 AUTH_SESSION_REVOKED` → không refresh, `clearSession`, điều hướng `/login?reason=revoked`.
  - `403 TENANT_ACCESS_DENIED` → điều hướng `/select-tenant`, phiên vẫn còn.
  - `409 TENANT_CONTEXT_MISMATCH` → `tabMismatch() === true`, lỗi vẫn ném cho caller.
  - `400 VALIDATION_ERROR` → không điều hướng, lỗi tới caller.

## T08: Màn đăng nhập hiện lý do (giai đoạn 2)
- **Files:** sửa `features/login/*`.
- **Việc làm:** đọc `reason` trên URL: `revoked` → "Phiên đăng nhập trên thiết bị này đã bị thu hồi hoặc hết hạn. Vui lòng đăng nhập lại."; `locked` → "Tài khoản đã bị khóa."; `expired` → "Phiên làm việc đã hết hạn."
- **Acceptance:** spec cho 3 lý do và không có lý do.

## T09: Trang thiết bị đăng nhập (giai đoạn 2)
- **Files:** tạo `core/auth/session.service.ts` + spec, `features/sessions/*`; sửa `app.routes.ts` (route `sessions` trong khung), `core/navigation/nav-items.ts` + spec (mục "Thiết bị đăng nhập", ai cũng thấy).
- **Việc làm:** danh sách thẻ: tên thiết bị, IP, hoạt động lần cuối, hết hạn; thẻ `isCurrent` có nhãn "Thiết bị này", không có nút thu hồi; các thẻ khác có "Thu hồi" (xác nhận tại chỗ); nút "Đăng xuất các thiết bị khác" hiện số đã thu hồi. Tải dùng skeleton.
- **Acceptance:** `revoke(id)` gọi `DELETE /api/v1/auth/sessions/{id}`, xong tải lại danh sách; `revokeOthers()` gọi `POST …/revoke-others`, toast "Đã đăng xuất N thiết bị khác"; Super Admin và người dùng nhà xe đều thấy mục menu.

## T10: Model nhà xe và tài khoản (giai đoạn 3)
- **Files:** sửa `core/models/tenant.models.ts`, `core/testing/tenant-fixtures.ts`; tạo `core/models/user.models.ts`.
- **Acceptance:** khớp 4.1 từng trường; `ng build` báo lỗi ở mọi chỗ còn dùng `settings`, `AdminInput`, `CreateTenantResult` (để T11–T15 sửa hết).

## T11: `TenantService` và `SuperAdminUserService` (giai đoạn 3)
- **Files:** sửa `features/tenants/tenant.service.ts` + spec; tạo `features/tenants/super-admin-user.service.ts` + spec.
- **Acceptance:**
  - `list({ keyword: ' An ', isActive: null, page: 0, size: 10 })` → `GET /api/v1/tenants?page=0&size=10&keyword=An` (không có `isActive`).
  - `addAdmin('t1','u1')` → `POST /api/v1/tenants/t1/admins` body `{ userId: 'u1' }`, trả `TenantDetail`.
  - `removeAdmin('t1','u1')` → `DELETE /api/v1/tenants/t1/admins/u1`.
  - `search('', 0, 10)` với response `Page` mẫu → `{ items, totalElements, pageNumber: 0, totalPages }`; `keyword` rỗng thì không gửi.
  - `create({...})` → `POST /api/v1/super-admin/users`.

## T12: Danh sách nhà xe (giai đoạn 3)
- **Files:** sửa `features/tenants/tenant-list/*`.
- **Việc làm:** đọc `items`, `pageNumber`, `totalPages`; giữ tìm kiếm, lọc trạng thái, phân trang 10 dòng và cơ chế "chỉ nhận kết quả lần gọi mới nhất"; trạng thái rỗng có nút "Thêm nhà xe"; tải dùng skeleton.
- **Acceptance:** spec hiển thị đúng số dòng từ `PageResponse`; đổi trang gửi `page` đúng; keyword có `%` vẫn gửi nguyên (backend xử lý).

## T13: Ô chọn tài khoản (giai đoạn 3)
- **Files:** tạo `features/tenants/user-picker/*`.
- **Hợp đồng component:** input `excludeUserIds: string[]`; output `picked: SuperAdminUser`.
- **Việc làm:** ô tìm (chờ 300ms sau khi gõ), danh sách kết quả dạng thẻ bấm được cả khối (họ tên, email, SĐT), ẩn người trong `excludeUserIds`; nút "Tạo tài khoản mới" mở form nhỏ (email, họ tên, SĐT, mật khẩu) gọi `create`, thành công thì phát `picked` với tài khoản vừa tạo; email trùng (`ERR_400`) hiện dưới ô email.
- **Acceptance:** gõ "an" → sau 300ms đúng 1 request `keyword=an`; người trong `excludeUserIds` không hiện; tạo thành công phát `picked` (E7, E8).

## T14: Form tạo và sửa nhà xe (giai đoạn 3)
- **Files:** sửa `features/tenants/tenant-form/*`, `features/tenants/tenant-validators.ts` + spec.
- **Tạo:** `name`, `domain` (cắt khoảng trắng, chữ thường), `logoUrl`, `contactEmail`, `contactPhone`, danh sách chủ chọn bằng `UserPicker` (ít nhất 1, không trùng, bỏ được từng người). Ô tùy chọn trống thì không gửi. Gói hiện cố định "FREE", không cho chọn.
- **Sửa:** chỉ `name`, `logoUrl`, `contactEmail`, `contactPhone`; `domain` và gói hiện chỉ đọc; ô trống gửi chuỗi rỗng (backend lưu `null`). Bỏ ô `settings` và các ô cũ của `admin-email-check`.
- **Lỗi:** `VALIDATION_ERROR` hiện dưới từng ô (kể cả `adminUserIds`); `TENANT_DOMAIN_ALREADY_EXISTS` dưới ô domain; mã khác thành thông báo chung.
- **Acceptance:** tạo gửi `{ name, domain: 'an-phat.vn', adminUserIds: [u1] }` khi nhập " An-Phat.VN "; chưa chọn chủ → nút gửi tắt kèm lời nhắc; 409 domain hiện dưới ô domain; sửa không gửi `domain` (E9, E10).

## T15: Chi tiết nhà xe, thêm/gỡ chủ (giai đoạn 3)
- **Files:** sửa `features/tenants/tenant-detail/*`; xóa `features/tenants/admin-email-check.ts`, `admin-email-check.spec.ts`, `admin-email-check-note/`.
- **Việc làm:** đọc `TenantDetail`; bỏ nút xóa mềm; khóa/mở hỏi xác nhận tại chỗ; danh sách chủ có nút "Gỡ" (xác nhận tại chỗ), nút tắt kèm lời giải thích khi chỉ còn 1 chủ; "Thêm chủ" mở `UserPicker` với `excludeUserIds` là chủ hiện tại; nhà xe đang khóa vẫn thêm được (khác FE cũ, đúng backend). Response của thêm/gỡ đã là `TenantDetail` nên cập nhật trực tiếp, không gọi lại `GET`.
- **Acceptance:** gỡ khi còn 2 chủ → `DELETE`, danh sách còn 1, nút gỡ tắt; backend trả `409 TENANT_LAST_ADMIN_CANNOT_BE_REMOVED` (hai Super Admin cùng gỡ) → hiện thông báo của backend (E11); thêm trả `409 TENANT_ADMIN_ALREADY_ASSIGNED` → hiện thông báo; `ng build` không còn tham chiếu `admin-email-check`.

## T16: Chạy thử toàn bộ (giai đoạn 3)
- **Files:** sửa mục 11 của file này.
- **Việc làm:** `ng test` toàn bộ; chạy `ng serve` với backend 8080, đi hết danh sách kiểm tra ở mục 11 trên Chrome (giả lập 390px và 1280px).
- **Acceptance:** mọi dòng mục 11 có kết quả; test lỗi (nếu có) được ghi rõ lý do.

---

# 9. Edge Cases

| # | Tình huống | Xử lý | Task |
|---|---|---|---|
| E1 | Access token hết hạn giữa lúc đang gửi form | Làm mới ngầm rồi gửi lại, form giữ nguyên | T07 |
| E2 | Nhiều request cùng hết hạn một lúc | Một lần `refresh-token` dùng chung | T07 |
| E3 | Tab A đổi nhà xe, tab B vẫn mở | `tabTenantId` của B giữ cũ → backend `409` → dải cảnh báo, không ghi nhầm nhà xe | T04, T07 |
| E4 | Đăng nhập thiết bị thứ 6, phiên cũ nhất bị đẩy ra | Thiết bị cũ nhận `AUTH_SESSION_REVOKED` → về `/login?reason=revoked` | T07, T08 |
| E5 | Refresh token hết hạn (7 ngày) hoặc không có cookie | `refresh-token` lỗi → xóa phiên, về `/login?reason=expired`; khi tải trang thì ở `/login` không báo lỗi | T04, T07 |
| E6 | Người dùng bị gỡ khỏi nhà xe khi đang làm | `TENANT_ACCESS_DENIED` hoặc `AUTH_UNAUTHORIZED` → về màn chọn nhà xe hoặc đăng nhập | T07 |
| E7 | Tìm tài khoản không có kết quả | Màn trống "Không tìm thấy tài khoản" + nút "Tạo tài khoản mới" | T13 |
| E8 | Tạo tài khoản trùng email | Hiện lỗi `ERR_400` dưới ô email, gợi ý tìm ở danh sách | T13 |
| E9 | Domain có chữ hoa, khoảng trắng | Chuẩn hóa trước khi gửi | T14 |
| E10 | Hai request tạo cùng domain | Một bên nhận `409 DATA_INTEGRITY_CONFLICT` hoặc `TENANT_DOMAIN_ALREADY_EXISTS`, hiện thông báo | T14 |
| E11 | Gỡ chủ cuối cùng | Nút tắt khi còn 1 chủ; vẫn xử lý `409` từ backend | T15 |
| E12 | Câu trả lời danh sách cũ về muộn | Bỏ kết quả không phải lần gọi mới nhất (giữ cơ chế FE cũ) | T12 |
| E13 | Super Admin thu hồi chính phiên hiện tại | Thẻ "Thiết bị này" không có nút thu hồi | T09 |
| E14 | Mất mạng hoặc backend tắt | `toApiError` trả `NETWORK`, hiện "Không kết nối được máy chủ" | T03 |

---

# 10. Risks

| # | Rủi ro | Khả năng / Ảnh hưởng | Cách xử lý |
|---|---|---|---|
| R1 | Biên bản 22/10 chọn modal đăng nhập lại tại chỗ; Hình 6 ngày 02/12 chọn về `/login` | Cao / Vừa | Làm theo Hình 6 (mới hơn, khớp code). Hỏi Hiếu; nếu chốt modal thì thêm task riêng, chỉ đổi nhánh `logout` của T07 |
| R2 | Nhánh `refactor-auth`, `giangdt-user` còn đổi hợp đồng | Vừa / Vừa | Hợp đồng nằm ở model và service; đổi thì sửa T03/T10–T11 trước, chạy lại spec |
| R3 | Seed V2 có tên tiếng Việt sai mã hóa | Chắc chắn / Thấp | Chỉ ảnh hưởng hiển thị dữ liệu mẫu, không sửa ở FE |
| R4 | `GET /super-admin/users` trả `Page` của Spring (Spring cũng cảnh báo không nên trả trực tiếp) | Chắc chắn / Thấp | Bọc trong `SuperAdminUserService`; báo giangdt đổi sang `PageResponse` |
| R5 | Mỗi lần đăng nhập khi chạy thử tạo một phiên; quá 5 phiên thì phiên cũ bị đẩy ra | Cao / Thấp | Khi thử E4 chủ động dùng; các bước khác đăng xuất sau khi xong |
| R6 | Test cũ dựa trên API cũ lỗi hàng loạt sau T01 | Chắc chắn / Thấp | Ghi mốc ở T01, mỗi task sửa test của file mình đụng |

---

# 11. Verification Plan

**Tự động:** `npx ng build` và `npx ng test --watch=false` sau mỗi task; mốc T01 và kết quả cuối ghi ở đây.

**Chạy thử trên Chrome (T16)**, backend `integration/2026-12` ở 8080:

| # | Kịch bản | Kết quả mong đợi |
|---|---|---|
| 1 | Chưa đăng nhập mở `/tenants` | Về `/login` |
| 2 | Super Admin đăng nhập | Vào `/home`, menu có "Nhà xe", "Thiết bị đăng nhập" |
| 3 | `admin@rentcarhanoi.vn` (1 nhà xe, 2 chi nhánh) | `/select-branch`, chọn xong về `/home` |
| 4 | `sale@rentcarhanoi.vn` (không có chi nhánh) | Thẳng `/home` |
| 5 | Tải lại trang ở `/tenants` | Ở lại `/tenants` |
| 6 | Đợi access token hết hạn (15 phút) rồi bấm tải danh sách | Tự làm mới, có dữ liệu |
| 7 | Đăng nhập cùng tài khoản thêm 5 lần ở trình duyệt khác, quay lại tab đầu thao tác | Về `/login` với lý do "đã bị thu hồi" |
| 8 | Trang thiết bị: thu hồi một thiết bị, rồi "Đăng xuất các thiết bị khác" | Danh sách cập nhật, toast có số thiết bị |
| 9 | Hai tab cùng tài khoản nhà xe có quyền ở 2 nhà xe; tab A đổi nhà xe; tab B thao tác sau khi token làm mới | Tab B hiện dải lệch nhà xe |
| 10 | Tạo nhà xe: tìm chủ có sẵn + tạo chủ mới trong form, domain chữ hoa | 201, chuyển sang chi tiết, domain chữ thường, 2 chủ |
| 11 | Tạo nhà xe trùng domain | Lỗi dưới ô domain |
| 12 | Sửa hồ sơ, xóa trống số điện thoại | Lưu, số điện thoại trống |
| 13 | Khóa rồi mở nhà xe | Trạng thái đổi, có xác nhận |
| 14 | Thêm chủ, gỡ chủ, gỡ đến khi còn 1 | Nút gỡ tắt khi còn 1 |
| 15 | Người dùng nhà xe mở `/tenants` | Về `/home` |
| 16 | 360px, 390px, 768px, 1280px | Không cuộn ngang, nút cao ≥ 44px |

Kịch bản 9 cần một tài khoản thuộc 2 nhà xe; seed V2 chưa có, tạo bằng các API ở giai đoạn 3 (tạo nhà xe thứ hai với `admin@rentcarhanoi.vn` làm chủ).

---

# 12. Rollout Plan

Chỉ chạy local. Code nằm trên `integration/2026-12`; commit theo từng giai đoạn, push khi người học đồng ý.

# 13. Future Improvements

- Giai đoạn 4: màn người dùng và chi nhánh khi nhánh đồng đội ổn định.
- Modal đăng nhập lại tại chỗ nếu Hiếu chốt (R1).
- Build production và cấu hình Nginx theo `Architecture-Diagram.md`.
