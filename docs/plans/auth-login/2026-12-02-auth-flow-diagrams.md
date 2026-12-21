# 🗺️ Sơ Đồ Chi Tiết Toàn Bộ Luồng Auth & Multi-Session (Mermaid Editable)

> **Ngày tạo:** 2026-12-02  
> **Nhánh đồng bộ:** `feature/refactor-auth` (khớp 100% mã nguồn thực tế sau Chặng 1 → 6 + Chuẩn hóa `ErrorCode` cho FE Interceptor)  
> **Mục đích:** Giúp đọc rà soát toàn bộ kiến trúc thành phần (*Browser / Angular Interceptor / Tomcat Thread & `ThreadLocal` / Spring Security Filter / HikariCP / Persistence Context / PostgreSQL / Cron Scheduler*) và mọi nhánh xử lý/ngoại lệ trước khi tự tay viết **Unit Test (Chặng 7)**.

---

## 🛠️ Cách xem, tự chỉnh sửa & xuất ảnh online
Mỗi biểu đồ bên dưới là một khối `mermaid` **độc lập**. Bạn có thể:
1. **Paste trực tiếp lên Web:** Copy nội dung bên trong cặp dấu ```` ```mermaid ... ``` ```` dán vào **[https://mermaid.live](https://mermaid.live)** để phóng to, chỉnh sửa trực tiếp và xuất file **SVG / PNG** độ phân giải cao.
2. **Xem ngay trong VS Code / Antigravity / GitHub:** Mở Preview Markdown (`Ctrl + Shift + V`) hoặc xem trực tiếp trên GitHub — Mermaid tự render tự động.

---

## 📑 Mục lục 7 Biểu đồ
0. [Hình 0 — Tổng quan Kiến trúc Thành phần (Browser, Thread, Pool, Cache, DB, Scheduler)](#hình-0--tổng-quan-kiến-trúc-thành-phần-birds-eye-view)
1. [Hình 1 — Luồng Đăng nhập `POST /api/v1/auth/login` (BCrypt ngoài TX + `FOR UPDATE` + LRU 5 thiết bị)](#hình-1--luồng-đăng-nhập-post-apiv1authlogin)
2. [Hình 2 — Luồng Xác thực Request `JwtAuthenticationFilter` (Throttle 5p + `X-Tenant-Id` + `ThreadLocal`)](#hình-2--luồng-xác-thực-request-jwtauthenticationfilter)
3. [Hình 3 — Luồng Làm mới Token `POST /api/v1/auth/refresh-token` (Sliding Expiration & 4 nhánh ngữ cảnh)](#hình-3--luồng-làm-mới-token-post-apiv1authrefresh-token)
4. [Hình 4 — Luồng Chuyển Ngữ cảnh `select-tenant` & `switch-branch`](#hình-4--luồng-chuyển-ngữ-cảnh-select-tenant--switch-branch)
5. [Hình 5 — Luồng Idempotent `logout`, Quản lý Thiết bị `/sessions/**` & Cron Job `02:00`](#hình-5--luồng-idempotent-logout-quản-lý-thiết-bị-sessions--cron-job-0200)
6. [Hình 6 — Bản đồ Điều hướng Tự động của Frontend `HttpInterceptor` (8 mã `ErrorCode`)](#hình-6--bản-đồ-điều-hướng-tự-động-của-frontend-httpinterceptor)

---

## Hình 0 — Tổng quan Kiến trúc Thành phần (Bird's-Eye View)

Thể hiện toàn bộ ranh giới giữa **Trình duyệt (Browser)**, **Mạng Reverse Proxy**, **JVM Spring Boot (Tomcat Thread Pool, `ThreadLocal`, Spring Security, Persistence Context, HikariCP)**, **Cron Thread**, và **PostgreSQL (MVCC + Row Lock)**.

```mermaid
flowchart TB
    subgraph BROWSER["1. CLIENT / BROWSER (Angular App)"]
        FE_MEM["Access Token (RAM / Memory) + activeTenantId (Tab State)"]
        FE_COOKIE["HttpOnly Cookie: refreshToken (Path=/api/v1/auth, SameSite=Strict)"]
        FE_INT["Angular HttpInterceptor (Attach Bearer + X-Tenant-Id, Handle 401/403/409)"]
    end

    subgraph PROXY["2. GATEWAY / REVERSE PROXY"]
        NGINX["Nginx (SSL Termination, X-Forwarded-For, X-Real-IP)"]
    end

    subgraph JVM["3. SPRING BOOT MONOLITH (JVM)"]
        subgraph TOMCAT["Tomcat Worker Thread (1 Thread per HTTP Request)"]
            TL["ThreadLocal: TenantContext (userId, tenantId, branchId, role, currentSessionId) & SecurityContextHolder"]
            SEC["SecurityFilterChain + JwtAuthenticationFilter (OncePerRequestFilter)"]
            CTRL["Controllers: AuthController, SessionController"]
            SVC["Services: AuthServiceImpl, DatabaseSessionManagerImpl, CustomUserDetailsServiceImpl"]
            GEH["GlobalExceptionHandler + JwtAuthenticationEntryPoint + CustomAccessDeniedHandler"]
        end

        subgraph SCHED["Spring TaskScheduler Thread (Nen)"]
            CRON["SessionCleanupTask (@Scheduled 02:00 hang ngay)"]
        end

        subgraph JPA_LAYER["Tầng Dữ liệu (Hibernate + Spring Data JPA)"]
            PC["Persistence Context / 1st-Level Cache (RAM theo TX - Dirty Checking & Identity Map)"]
            TX["PlatformTransactionManager (@Transactional & TransactionTemplate)"]
            HIKARI["HikariCP Connection Pool (max=10 connections)"]
        end
    end

    subgraph DB["4. POSTGRESQL DATABASE (MVCC + Row-Level Locks)"]
        T_USERS[("users (is_active, last_login_at, PESSIMISTIC_WRITE FOR UPDATE)")]
        T_SESS[("user_sessions (id, user_id, is_revoked, last_active_at, expires_at)")]
        T_RBAC[("tenants, branches, user_tenants, user_branches, roles, permissions")]
    end

    FE_MEM --> FE_INT
    FE_COOKIE --> FE_INT
    FE_INT -->|"HTTPS + Bearer + Cookie + X-Tenant-Id"| NGINX
    NGINX -->|"Forward HTTP"| SEC
    SEC <-->|"Set & finally clear()"| TL
    SEC -->|"Loi Filter -> HandlerExceptionResolver"| GEH
    SEC -->|"Authenticated / PermitAll"| CTRL
    CTRL --> SVC
    SVC <-->|"Doc/Ghi ngu canh"| TL
    SVC -->|"Loi AppException"| GEH
    SVC <--> TX
    CRON --> SVC
    TX <--> PC
    PC -->|"FLUSH (SQL trong BEGIN) & COMMIT / ROLLBACK"| HIKARI
    HIKARI <-->|"TCP JDBC Connections"| T_USERS
    HIKARI <-->|"TCP JDBC Connections"| T_SESS
    HIKARI <-->|"TCP JDBC Connections"| T_RBAC
    GEH -->|"ApiResponse JSON (401/403/409/400/404)"| FE_INT
```

---

## Hình 1 — Luồng Đăng nhập `POST /api/v1/auth/login`

Điểm nhấn kiến trúc cần nhớ khi viết Unit Test:
- **BCrypt (50–100ms)** chạy **HOÀN TOÀN NGOÀI Transaction** (0 Connection HikariCP bị giữ!).
- **`TransactionTemplate`** bọc toàn bộ đoạn sau BCrypt (`FOR UPDATE` → cập nhật `last_login_at` → LRU 5 thiết bị → kiểm tra Tenant/Role) để nếu user không có Tenant/Role nào (`403 TENANT_ACCESS_DENIED`) thì **ROLLBACK sạch sẽ**, không bao giờ đẻ ra *session mồ côi*.

```mermaid
sequenceDiagram
    autonumber
    actor Browser as Browser / Client
    participant Filter as JwtAuthenticationFilter
    participant Ctrl as AuthController
    participant Ext as ClientInfoExtractor
    participant AuthSvc as AuthServiceImpl
    participant TxTpl as TransactionTemplate
    participant SessSvc as DatabaseSessionManagerImpl
    participant DB as PostgreSQL (users / user_sessions / tenants)

    Browser->>Filter: POST /api/v1/auth/login (email, password, User-Agent, X-Forwarded-For)
    Note over Filter: shouldNotFilter() = true (PUBLIC_ENDPOINTS) -> Bo qua Filter
    Filter->>Ctrl: Forward request

    Ctrl->>Ext: extractDeviceName(httpRequest) & extractClientIp(httpRequest)
    Note over Ext: Edge > Opera > Chrome > Firefox > Safari | iOS > Android > Win > macOS > Linux | Truncate 255 & 45
    Ext-->>Ctrl: deviceName, ipAddress

    Ctrl->>AuthSvc: login(request, deviceName, ipAddress)

    rect rgb(240, 248, 255)
        Note over AuthSvc,DB: NGOAI TRANSACTION (Auto-commit ~1ms -> tra HikariCP ngay truoc khi BCrypt!)
        AuthSvc->>DB: userRepository.findByEmail(email)
        DB-->>AuthSvc: Optional[User]
        AuthSvc->>AuthSvc: passwordEncoder.matches(raw, hash) [BCrypt 50-100ms - 0 DB Connection held]
        alt User khong ton tai HOAC sai mat khau
            AuthSvc-->>Browser: 401 AUTH_UNAUTHORIZED ("Sai tai khoan hoac mat khau !")
        else !Boolean.TRUE.equals(user.isActive)
            AuthSvc-->>Browser: 401 AUTH_ACCOUNT_LOCKED ("Tai khoan cua ban da bi khoa !")
        end
    end

    rect rgb(255, 248, 235)
        Note over AuthSvc,DB: TRONG TRANSACTION (TransactionTemplate -> 1 HikariCP Connection + Persistence Context)
        AuthSvc->>TxTpl: execute(status -> ...)
        TxTpl->>DB: BEGIN TX + SELECT u FROM User u WHERE u.id = :id FOR UPDATE (PESSIMISTIC_WRITE)
        DB-->>TxTpl: lockedUser (Khoa doc quyen dong user -> chong race condition LRU & Admin lockout)

        alt lockedUser.isEmpty()
            TxTpl->>DB: ROLLBACK
            TxTpl-->>Browser: 401 AUTH_UNAUTHORIZED
        else !Boolean.TRUE.equals(lockedUser.isActive)
            TxTpl->>DB: ROLLBACK
            TxTpl-->>Browser: 401 AUTH_ACCOUNT_LOCKED
        end

        TxTpl->>TxTpl: lockedUser.setLastLoginAt(now) [Nam trong Persistence Context]

        TxTpl->>SessSvc: createSessionWithLru(userId, deviceName, ipAddress) [Tham gia cung TX]
        SessSvc->>DB: SELECT active user_sessions ORDER BY last_active_at ASC, created_at ASC
        DB-->>SessSvc: listCurrentSessions
        opt listCurrentSessions.size() >= 5 (maxActiveSessions)
            Note over SessSvc: cutOff = size - 5 + 1 -> danh dau setIsRevoked(true) trong Persistence Context
        end
        SessSvc->>SessSvc: save(newUserSession) [UUID sinh tren RAM, expiresAt = now + refreshExp]
        SessSvc-->>TxTpl: newSessionUUID

        alt Boolean.TRUE.equals(isSuperAdmin)
            Note over TxTpl: Nhanh 1 - SUPER_ADMIN: role=SUPER_ADMIN, tenant=null, branch=null
        else Normal User -> Load user_tenants & filter active tenants
            TxTpl->>DB: SELECT user_tenants & tenants (isActive = true)
            alt listOfActiveTenant.size() == 1
                Note over TxTpl: Nhanh 2 - 1 Active Tenant: Check role (empty -> 403 TENANT_ACCESS_DENIED + ROLLBACK!), load branches & permissions
            else listOfActiveTenant.size() > 1
                Note over TxTpl: Nhanh 3 - >1 Active Tenant: Pre-tenant token (tenant=null, role=null) + availableTenants
            else listOfActiveTenant.size() == 0
                TxTpl->>DB: ROLLBACK (Huy ca last_login_at, LRU & session moi -> 0 session mo coi!)
                TxTpl-->>Browser: 403 TENANT_ACCESS_DENIED ("Ban chua duoc phan cong vao Tenant nao !")
            end
        end

        TxTpl->>DB: FLUSH (UPDATE users, UPDATE LRU sessions, INSERT new session) -> COMMIT & nha FOR UPDATE
        TxTpl-->>AuthSvc: AuthServiceResult
    end

    AuthSvc-->>Ctrl: AuthServiceResult
    Ctrl-->>Browser: 200 OK + Set-Cookie(refreshToken, HttpOnly, SameSite=Strict, Path=/api/v1/auth) + Body(accessToken, user)
```

---

## Hình 2 — Luồng Xác thực Request `JwtAuthenticationFilter`

Thể hiện vòng đời **1 Tomcat Worker Thread**: từ khi nhận Request, xác thực JWT, **Throttle 5 phút**, chặn lệch Tab **`X-Tenant-Id` (`409`)**, phân nhánh **`USER_LEVEL_ENDPOINTS`** tiết kiệm 4 câu SQL, đến bắt buộc **`TenantContext.clear()` trong `finally`**.

```mermaid
sequenceDiagram
    autonumber
    actor Browser as Browser / FE Interceptor
    participant Filter as JwtAuthenticationFilter
    participant TL as ThreadLocal (TenantContext & SecurityContext)
    participant Jwt as JwtProvider
    participant SessSvc as DatabaseSessionManagerImpl
    participant Uds as CustomUserDetailsServiceImpl
    participant DB as PostgreSQL
    participant GEH as GlobalExceptionHandler / EntryPoint

    Browser->>Filter: HTTP Request (Authorization Bearer AT, optional X-Tenant-Id)

    alt URL thuoc PUBLIC_ENDPOINTS (login, refresh-token, logout, swagger)
        Note over Filter: shouldNotFilter() = true -> Chay thang vao Controller
    else Protected Endpoint
        Filter->>Filter: parseBearerToken(request)
        alt Khong co Bearer Token
            Filter->>GEH: filterChain.doFilter -> Spring Security chan -> JwtAuthenticationEntryPoint
            GEH-->>Browser: 401 AUTH_UNAUTHORIZED
        else Co Bearer Token
            Filter->>Jwt: validateToken(token)
            alt ExpiredJwtException
                Jwt-->>Filter: throw AppException(TOKEN_EXPIRED)
                Filter->>GEH: HandlerExceptionResolver + clear contexts
                GEH-->>Browser: 401 AUTH_TOKEN_EXPIRED (FE kich hoat Silent Refresh!)
            else Signature / Malformed / IllegalArgument
                Jwt-->>Filter: throw AppException(UNAUTHORIZED)
                Filter->>GEH: HandlerExceptionResolver + clear contexts
                GEH-->>Browser: 401 AUTH_UNAUTHORIZED
            end

            Filter->>Jwt: parseClaims(token)
            Note over Filter: Check token_type == ACCESS, parse userUUID & currentSessionUUID (loi -> 401 UNAUTHORIZED)
            Filter->>Filter: Kiem tra isUserLevelRequest (USER_LEVEL_ENDPOINTS: /select-tenant, /sessions, /sessions/**)
            Filter->>TL: Set userId, currentSessionId, role (neu !isUserLevelRequest -> set them tenantId, branchId)

            rect rgb(235, 250, 240)
                Note over Filter,DB: KIEM TRA SESSION & THROTTLE 5 PHUT (KHONG mo write-TX o Service!)
                Filter->>SessSvc: validateAndTouchSession(currentSessionUUID, userUUID)
                SessSvc->>DB: findByIdAndUserId [@Transactional(readOnly=true) -> tat Dirty Checking, nha Pool ~1ms]
                DB-->>SessSvc: Optional[UserSession]
                alt Empty HOAC isRevoked==true HOAC expiresAt <= now
                    SessSvc-->>Filter: false
                    Filter->>GEH: throw AppException(SESSION_REVOKED) + clear contexts
                    GEH-->>Browser: 401 AUTH_SESSION_REVOKED (FE da thang /login, KHONG refresh!)
                else Hop le (Active)
                    opt lastActiveAt == null HOAC lastActiveAt < (now - 5 phut) [<5% request!]
                        SessSvc->>DB: updateLastActiveIfStale [@Transactional @Modifying -> UPDATE WHERE last_active_at < threshold, ~1ms]
                    end
                    SessSvc-->>Filter: true
                end
            end

            opt !isUserLevelRequest && !SUPER_ADMIN && tenantUUID != null && hasText(X-Tenant-Id)
                Note over Filter: Cross-Tab Guard (Present-then-Verify): Parse UUID & so khop voi tenantUUID trong JWT
                alt Sai dinh dang UUID HOAC headerTenantUUID != tenantUUID
                    Filter->>GEH: throw AppException(TENANT_CONTEXT_MISMATCH) + clear contexts
                    GEH-->>Browser: 409 TENANT_CONTEXT_MISMATCH (FE bao lech Tab!)
                end
            end

            rect rgb(245, 240, 255)
                Note over Filter,DB: NAP USER PRINCIPAL [@Transactional(readOnly=true)]
                alt hasText(tenantIdStr) && !isUserLevelRequest
                    Filter->>Uds: loadUserByIdAndTenantId(userUUID, tenantUUID)
                    Uds->>DB: Check users, user_tenants, roles, tenants, permissions (5 queries)
                    Note over Uds: user empty -> 401 UNAUTHORIZED | !user.active -> 401 ACCOUNT_LOCKED | !inTenant hoac !tenant.active -> 403 TENANT_ACCESS_DENIED
                else SUPER_ADMIN
                    Filter->>Uds: loadSuperAdminById(userUUID)
                    Uds->>DB: Check users (1 query: active & isSuperAdmin)
                else Pre-tenant HOAC isUserLevelRequest (/select-tenant, /sessions/**)
                    Filter->>Uds: loadUserById(userUUID)
                    Uds->>DB: Check users (1 query: active -> tiet kiem 4 SQL & bypass khoa Tenant!)
                end
                Uds-->>Filter: UserPrincipal (authorities rong neu loadUserById)
            end

            Filter->>TL: SecurityContextHolder.setAuthentication(userPrincipal)
            Filter->>Filter: filterChain.doFilter(request, response) -> Controller -> Business Service
            Note over Filter,TL: Khoi finally LUON chay: TenantContext.clear() (Chong o nhiem Tomcat Thread Pool!)
        end
    end
```

---

## Hình 3 — Luồng Làm mới Token `POST /api/v1/auth/refresh-token`

Điểm nhấn kiến trúc cần nhớ:
- Nếu `refreshToken` hết hạn → `JwtProvider` chặn ngay trên CPU (`0` chạm DB, **KHÔNG đánh `is_revoked = true`**).
- **`touchAndExtendSession`** dùng **Atomic Conditional Update** 1 phát duy nhất (`WHERE id = :id AND user_id = :userId AND is_revoked = false AND expires_at > :now`) → vừa chống race condition hồi sinh phiên đã thu hồi, vừa gia hạn trượt (**Sliding Expiration** `last_active_at = now`, `expires_at = now + 7d`).
- Bảo toàn tuyệt đối **`currentSessionUUID`** cho toàn bộ 4 nhánh (0 chỗ đọc `users.current_session_id` cũ).

```mermaid
sequenceDiagram
    autonumber
    actor Browser as Browser (HttpOnly Cookie)
    participant Ctrl as AuthController
    participant AuthSvc as AuthServiceImpl (@Transactional)
    participant Jwt as JwtProvider
    participant SessSvc as DatabaseSessionManagerImpl
    participant DB as PostgreSQL

    Browser->>Ctrl: POST /api/v1/auth/refresh-token (Cookie: refreshToken)
    Note over Ctrl: Public Endpoint (Bo qua JwtAuthenticationFilter)
    Ctrl->>AuthSvc: refreshToken(inputRefreshToken)

    alt inputRefreshToken rong/null
        AuthSvc-->>Browser: 401 AUTH_UNAUTHORIZED
    end

    AuthSvc->>Jwt: validateToken(inputRefreshToken)
    alt Refresh Token het han (ExpiredJwtException)
        Note over Jwt: 0 truy van DB! KHONG revoke trong DB (giu Audit Trail & chong spam ghi DB)
        Jwt-->>Browser: 401 AUTH_TOKEN_EXPIRED (FE thay URL /refresh-token -> da ve /login)
    else Chu ky gia / sai dinh dang
        Jwt-->>Browser: 401 AUTH_UNAUTHORIZED
    end

    AuthSvc->>Jwt: parseClaims() -> Check token_type == REFRESH, parse userUUID & currentSessionUUID
    AuthSvc->>DB: userRepository.findById(userUUID)
    alt user.isEmpty()
        AuthSvc-->>Browser: 401 AUTH_UNAUTHORIZED
    else !Boolean.TRUE.equals(user.isActive)
        AuthSvc-->>Browser: 401 AUTH_ACCOUNT_LOCKED
    end

    rect rgb(255, 245, 238)
        Note over AuthSvc,DB: SLIDING EXPIRATION - ATOMIC CONDITIONAL UPDATE (Truoc 4 nhanh Tenant/Branch!)
        AuthSvc->>SessSvc: touchAndExtendSession(currentSessionUUID, userUUID)
        SessSvc->>DB: UPDATE user_sessions SET last_active_at=:now, expires_at=:now+7d WHERE id=:sid AND user_id=:uid AND is_revoked=false AND expires_at>:now
        DB-->>SessSvc: updatedRows (int)
        alt updatedRows < 1
            SessSvc-->>Browser: 401 AUTH_SESSION_REVOKED (ROLLBACK)
        end
    end

    alt Nhanh 1: SUPER_ADMIN
        Note over AuthSvc: Cap cap token moi giu nguyen currentSessionUUID (tenant=null, branch=null)
    else Nhanh 2: Pre-Tenant (!tenantId && !activeBranchId)
        AuthSvc->>DB: Lay danh sach active availableTenants
        Note over AuthSvc: Cap cap token moi giu nguyen currentSessionUUID
    else Nhanh 3: Da chon Tenant, chua chon Branch (tenantId && !activeBranchId)
        AuthSvc->>DB: Check tenant (!active -> 403 TENANT_ACCESS_DENIED), check role (empty -> 403 TENANT_ACCESS_DENIED), load branches & permissions
        Note over AuthSvc: Cap cap token moi giu nguyen currentSessionUUID + tenantUUID
    else Nhanh 4: Da chon ca Tenant & Branch (tenantId && activeBranchId)
        AuthSvc->>DB: Check tenant & role (403 TENANT_ACCESS_DENIED)
        AuthSvc->>DB: Check branch (empty/!active -> 403 BRANCH_ACCESS_DENIED) & user_branches (bypass TENANT_ADMIN, khac ACTIVE -> 403 BRANCH_ACCESS_DENIED)
        Note over AuthSvc: Cap cap token moi giu nguyen currentSessionUUID + tenantUUID + activeBranchUUID
    end

    AuthSvc->>DB: COMMIT
    AuthSvc-->>Ctrl: AuthServiceResult
    Ctrl-->>Browser: 200 OK + Set-Cookie(refreshToken moi, Max-Age dong bo) + Body(accessToken moi)
```

---

## Hình 4 — Luồng Chuyển Ngữ cảnh `select-tenant` & `switch-branch`

Cả 2 hàm đều gắn **`@Transactional(readOnly = true)`** (không ghi DB, tắt Dirty Checking), và **bảo toàn nguyên vẹn `TenantContext.getCurrentSessionId()`** (không tạo dòng session mới, không đá các thiết bị khác).

```mermaid
sequenceDiagram
    autonumber
    actor Browser as Browser (Bearer AT)
    participant Filter as JwtAuthenticationFilter
    participant Ctrl as AuthController
    participant AuthSvc as AuthServiceImpl (@Transactional readOnly=true)
    participant DB as PostgreSQL

    rect rgb(240, 248, 255)
        Note over Browser,DB: A. CHON NHA XE: POST /api/v1/auth/select-tenant (tenantId)
        Browser->>Filter: Request + Bearer AT (co the mang tenant cu da bi khoa!)
        Note over Filter: isUserLevelRequest = true -> Bypass khoa Tenant cu & bypass X-Tenant-Id -> goi loadUserById()
        Filter->>Ctrl: Forward (UserPrincipal + TenantContext.currentSessionId)
        Ctrl->>AuthSvc: selectTenant(userId, request)
        AuthSvc->>DB: Check user (401 UNAUTHORIZED / 401 ACCOUNT_LOCKED)
        AuthSvc->>DB: Check tenant (empty -> 400 BAD_REQUEST | !active -> 403 TENANT_ACCESS_DENIED)
        AuthSvc->>DB: Check role in tenant (empty -> 403 TENANT_ACCESS_DENIED)
        AuthSvc->>DB: Load assignedBranches & permissions
        Note over AuthSvc: Giu nguyen currentSessionId = TenantContext.getCurrentSessionId() -> Sinh AT/RT moi mang tenantId, branch=null
        AuthSvc-->>Ctrl: AuthServiceResult
        Ctrl-->>Browser: 200 OK + Set-Cookie(RT moi) + Body(AT moi, assignedBranches, permissions)
    end

    rect rgb(245, 255, 245)
        Note over Browser,DB: B. CHON CHI NHANH: POST /api/v1/auth/switch-branch (activeBranchId)
        Browser->>Filter: Request + Bearer AT (bat buoc da co tenant_id) + optional X-Tenant-Id
        Note over Filter: Filter kiem tra Session + X-Tenant-Id + loadUserByIdAndTenantId
        Filter->>Ctrl: Forward (TenantContext co tenantId & currentSessionId)
        Ctrl->>AuthSvc: switchBranch(userId, request)
        AuthSvc->>DB: Check user (401 / ACCOUNT_LOCKED), tenantUUID != null (400), tenant active & role (403 TENANT_ACCESS_DENIED)
        AuthSvc->>DB: Check branch thuoc tenant (empty -> 400 | !active -> 403 BRANCH_ACCESS_DENIED)
        alt role != TENANT_ADMIN
            AuthSvc->>DB: Check user_branches (empty hoac status != ACTIVE -> 403 BRANCH_ACCESS_DENIED)
        else role == TENANT_ADMIN
            Note over AuthSvc: Bypass kiem tra user_branches (vao duoc moi branch active cua Tenant)
        end
        Note over AuthSvc: Giu nguyen currentSessionId -> Sinh AT/RT moi mang tenantId + activeBranchId
        AuthSvc-->>Ctrl: AuthServiceResult
        Ctrl-->>Browser: 200 OK + Set-Cookie(RT moi) + Body(AT moi, activeBranchId)
    end
```

---

## Hình 5 — Luồng Idempotent `logout`, Quản lý Thiết bị `/sessions/**` & Cron Job `02:00`

Gom trọn 3 cơ chế quản trị vòng đời phiên:
1. **Idempotent Logout (`POST /logout`):** Public (bỏ qua Filter), thử bóc `Access Token` trước → `.or()` fallback sang `Refresh Cookie` → luôn trả `200 OK` + Clear Cookie (`Max-Age=0`).
2. **Quản lý Thiết bị (`/sessions/**`):** **KHÔNG cần Role/Permission Tenant** (bảo vệ chống IDOR bằng `userId` từ JWT + SQL `WHERE user_id = :userId`).
3. **Cron Job `SessionCleanupTask` (02:00 sáng):** Dọn phiên hết hạn quá 7 ngày audit hoặc đã thu hồi & ngừng hoạt động quá 7 ngày audit.

```mermaid
sequenceDiagram
    autonumber
    actor Browser as Browser / Client
    participant Ctrl as AuthController / SessionController
    participant AuthSvc as AuthServiceImpl
    participant SessSvc as DatabaseSessionManagerImpl
    participant Cron as SessionCleanupTask (TaskScheduler Thread)
    participant DB as PostgreSQL (user_sessions)

    rect rgb(255, 245, 245)
        Note over Browser,DB: 1. IDEMPOTENT LOGOUT: POST /api/v1/auth/logout (PUBLIC - Bo qua Filter)
        Browser->>Ctrl: POST /api/v1/auth/logout (optional Bearer AT + optional Cookie RT)
        Ctrl->>AuthSvc: logout(authHeader, refreshCookie)
        AuthSvc->>AuthSvc: extractSessionFromToken(AT, ACCESS) [try-catch -> Optional(SessionIdentity)]
        alt AT hop le
            Note over AuthSvc: Lay luon (userId, sessionId) tu AT -> KHONG parse RT (Lazy .or)
        else AT thieu / het han / loi
            AuthSvc->>AuthSvc: Fallback extractSessionFromToken(RT, REFRESH)
        end
        opt Tim thay SessionIdentity (tu AT hoac RT)
            AuthSvc->>SessSvc: revokeSession(userId, sessionId) [@Transactional]
            SessSvc->>DB: UPDATE user_sessions SET is_revoked = true WHERE id = :sid AND user_id = :uid AND is_revoked = false
        end
        AuthSvc->>AuthSvc: TenantContext.clear() & SecurityContextHolder.clearContext()
        Ctrl-->>Browser: LUON tra 200 OK + Set-Cookie(refreshToken="", Max-Age=0)
    end

    rect rgb(240, 248, 255)
        Note over Browser,DB: 2. QUAN LY THIET BI: /api/v1/auth/sessions/** (Authenticated, User-Level, 0 @PreAuthorize)
        Browser->>Ctrl: GET /api/v1/auth/sessions
        Ctrl->>SessSvc: getActiveSessions(userId, currentSessionId) [@Transactional readOnly=true]
        SessSvc->>DB: SELECT WHERE user_id=:uid AND is_revoked=false AND expires_at>:now ORDER BY last_active_at DESC
        SessSvc-->>Browser: 200 OK + List[UserSessionResponseDTO] (id, deviceName, ip, isCurrent=Objects.equals)

        Browser->>Ctrl: DELETE /api/v1/auth/sessions/{targetSessionId}
        Ctrl->>SessSvc: revokeDeviceSession(userId, currentSessionId, targetSessionId) [@Transactional]
        alt userId == null || targetSessionId == null
            SessSvc-->>Browser: 404 RESOURCE_NOT_FOUND
        else Objects.equals(currentSessionId, targetSessionId)
            SessSvc-->>Browser: 400 BAD_REQUEST ("Khong the thu hoi phien hien tai...")
        else Target hop le
            SessSvc->>DB: UPDATE user_sessions SET is_revoked = true WHERE id = :targetId AND user_id = :uid AND is_revoked = false
            alt updatedRows < 1 (Khong ton tai / da revoke / thuoc User khac - Anti-IDOR!)
                SessSvc-->>Browser: 404 RESOURCE_NOT_FOUND
            else updatedRows == 1
                SessSvc-->>Browser: 200 OK + data = targetSessionId
            end
        end

        Browser->>Ctrl: POST /api/v1/auth/sessions/revoke-others
        Ctrl->>SessSvc: revokeAllOtherSessions(userId, currentSessionId) [@Transactional]
        SessSvc->>DB: UPDATE user_sessions SET is_revoked=true WHERE user_id=:uid AND id!=:curId AND is_revoked=false
        SessSvc-->>Browser: 200 OK + { "revokedCount": N }
    end

    rect rgb(245, 245, 245)
        Note over Cron,DB: 3. DON RAC DINH KY: @Scheduled (02:00:00 sang moi ngay)
        Cron->>SessSvc: cleanupExpiredAndOldRevokedSessions() [@Transactional]
        Note over SessSvc: auditCutOff = now - 7 ngay (Giu vet doi soat bao mat 7 ngay!)
        SessSvc->>DB: DELETE FROM user_sessions WHERE expires_at < :auditCutOff OR (is_revoked = true AND last_active_at < :auditCutOff)
        DB-->>SessSvc: deletedCount
        SessSvc-->>Cron: log.info("So ban ghi session da xoa: {}", deletedCount)
    end
```

---

## Hình 6 — Bản đồ Điều hướng Tự động của Frontend `HttpInterceptor`

Bản đồ **1-đối-1** giữa toàn bộ **8 mã `ErrorCode`** Backend trả ra và hành động chính xác phía Angular/Browser:

```mermaid
flowchart TD
    REQ["API Response loi tu Backend"] --> STATUS{"HTTP Status Code?"}

    STATUS -->|"401 Unauthorized"| C401{"error.code?"}
    STATUS -->|"403 Forbidden"| C403{"error.code?"}
    STATUS -->|"409 Conflict"| C409{"error.code?"}
    STATUS -->|"400 / 404 / 500"| OTHER["Hien Toast loi nghiep vu / form tai cho"]

    C401 -->|"AUTH_TOKEN_EXPIRED"| URL_CHK{"URL goc la /auth/refresh-token?"}
    URL_CHK -->|"Khong (API thuong)"| REFRESH["Goi ngam POST /api/v1/auth/refresh-token"]
    REFRESH -->|"Thanh cong (200)"| RETRY["Cap nhat Access Token moi -> Retry request cu"]
    REFRESH -->|"That bai"| LOGOUT_ACT["Clear Token/State + Toast + Redirect /login"]
    URL_CHK -->|"Co (Refresh Token da het han 7d)"| LOGOUT_ACT

    C401 -->|"AUTH_SESSION_REVOKED"| LOGOUT_ACT
    C401 -->|"AUTH_ACCOUNT_LOCKED"| LOGOUT_ACT
    C401 -->|"AUTH_UNAUTHORIZED"| LOGIN_CHK{"URL la /auth/login?"}
    LOGIN_CHK -->|"Co"| BAD_CRED["Hien Toast: Sai tai khoan hoac mat khau"]
    LOGIN_CHK -->|"Khong"| LOGOUT_ACT

    C403 -->|"TENANT_ACCESS_DENIED"| GO_TENANT["Hien Toast + Redirect /select-tenant (KHONG dang xuat!)"]
    C403 -->|"BRANCH_ACCESS_DENIED"| GO_BRANCH["Hien Toast + Redirect /select-branch (KHONG dang xuat!)"]
    C403 -->|"AUTH_FORBIDDEN"| STAY_PAGE["O yen tai trang hien tai + Hien Toast thieu quyen"]

    C409 -->|"TENANT_CONTEXT_MISMATCH"| TAB_SYNC["Hien canh bao lech Nha xe giua 2 Tab -> Yeu cau F5 dong bo"]
```

---

## 🧪 Gợi ý Cầu nối sang Chặng 7 (Unit Test Mapping)

Khi đọc kỹ 6 luồng trên, bạn sẽ thấy ngay **toàn bộ các nhánh `alt` / `else` cần phủ trong Unit Test (JUnit 5 + Mockito — AAA Pattern)**:
- **Từ Hình 1 (`createSessionWithLru` & `login`):**
  1. Đủ 5 phiên active → tạo mới thu hồi đúng phiên `last_active_at` cũ nhất.
  2. Vượt ngưỡng (7 phiên) → thu hồi đúng 3 phiên cũ nhất.
  3. Login với user `isActive = false` (ngoài hoặc trong lock) → ném `ACCOUNT_LOCKED`.
  4. User 0 active tenant → ném `TENANT_ACCESS_DENIED` (rollback `TransactionTemplate`).
- **Từ Hình 2 (`validateAndTouchSession`):**
  5. Trong cửa sổ Throttle 5 phút → **KHÔNG** gọi `updateLastActiveIfStale` (`verify(repo, never())`).
  6. Vượt mốc 5 phút → **CÓ** gọi `updateLastActiveIfStale` đúng 1 lần.
  7. Session bị `isRevoked = true`, `expiresAt <= now`, hoặc không tìm thấy → trả `false` (Filter ném `SESSION_REVOKED`).
- **Từ Hình 3 (`touchAndExtendSession` & `refreshToken`):**
  8. `extendExpiresTime` trả `1` → thành công, bảo toàn `currentSessionUUID` cho token mới.
  9. `extendExpiresTime` trả `0` → ném `SESSION_REVOKED`.
- **Từ Hình 5 (`revokeDeviceSession` & `logout`):**
  10. `DELETE /sessions/{currentSessionId}` → ném `400 BAD_REQUEST`.
  11. `DELETE /sessions/{otherUserSessionId}` → `updatedRows == 0` → ném `404 RESOURCE_NOT_FOUND`.
  12. `logout` khi Access Token hết hạn nhưng Refresh Cookie còn hạn → fallback thu hồi đúng phiên và **KHÔNG** ném lỗi!
