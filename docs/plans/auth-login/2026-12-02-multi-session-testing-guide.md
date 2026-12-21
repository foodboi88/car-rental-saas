# 🧪 Cẩm Nang Hướng Dẫn Kiểm Thử Toàn Diện — Auth & Multi-Session (Chặng 7)

> **Ngày tạo:** 2026-12-02  
> **Nhánh áp dụng:** `feature/refactor-auth`  
> **Tech Stack kiểm thử (đã có sẵn trong `pom.xml`):** Java 17, Spring Boot 4.0.7, JUnit 5 (Jupiter), Mockito, AssertJ, Spring Test (`ReflectionTestUtils`, `MockHttpServletRequest`), PostgreSQL + Flyway.  
> **Nguyên tắc đào tạo (`AGENTS.md`):** Tài liệu này cung cấp **chiến lược 3 tầng, bảng đặc tả 38 Test Cases theo chuẩn AAA (Arrange → Act → Assert), ví dụ đồ chơi minh họa cú pháp, và từ khóa Google** — **KHÔNG chứa sẵn code test nghiệp vụ** để bạn tự tay gõ và làm chủ kỹ năng kiểm thử Backend!

---

## 🎯 1. Bức Tranh Toàn Cảnh: Kim Tự Tháp Kiểm Thử 3 Tầng

> **🚗 Ẩn dụ xưởng kiểm định ô tô:**
> - **Tầng 1 — Unit Test (~70%):** Thử riêng từng bộ phận trên bàn máy (động cơ, phanh, cảm biến) mà không cần đổ xăng chạy ra đường — chạy **< 1 giây**, thử được mọi tình huống cực đoan (phanh gấp ở 200km/h, quá hạn 5 phút, 7 thiết bị cùng lúc).
> - **Tầng 2 — Integration / Boot Test (~20%):** Lắp lên khung xe, nối thật vào bình xăng **PostgreSQL** — bắt các lỗi mà giả lập không thấy được (sai tên cột SQL, Flyway migration, Hibernate `ddl-auto: validate`, Jackson JSON key `"isCurrent"`).
> - **Tầng 3 — E2E Smoke Test (~10%):** Lái thử thực tế ngoài đường bằng **Swagger / Postman / `curl` / Đa Profile Trình duyệt** — kiểm tra trình duyệt giữ Cookie, CORS `X-Tenant-Id`, và log SQL thực tế.

### 🌉 Đối chiếu Frontend (`Jest / Vitest`) $\longleftrightarrow$ Backend (`JUnit 5 + Mockito`)

| Khái niệm bên Frontend (Jest / Vitest) | Tương đương bên Java (JUnit 5 + Mockito) | Giải thích nhanh |
| :--- | :--- | :--- |
| `describe('...', () => {})` | Class test hoặc `@Nested class` | Gom nhóm test theo từng hàm / kịch bản |
| `it('should ...', () => {})` | `@Test void should_..._when_...()` | Một test case độc lập |
| `beforeEach(() => {})` | `@BeforeEach void setUp()` | Chuẩn bị dữ liệu sạch trước mỗi test case |
| `vi.fn()` / `jest.fn()` | `@Mock` (với `@ExtendWith(MockitoExtension.class)`) | Tạo đối tượng giả (Repository, JwtProvider...) |
| Tự inject mock vào service | `@InjectMocks` hoặc `new MyService(mockRepo)` | Bơm các mock vào đối tượng đang cần test (SUT) |
| `mockFn.mockReturnValue(x)` | `when(mockRepo.findById(id)).thenReturn(x)` | Dạy mock: *"khi bị gọi với X thì trả về Y"* |
| `expect(res).toBe(true)` | `assertEquals(true, res)` / `assertThat(res).isTrue()` | Kiểm tra kết quả trả về (Assert) |
| `expect(() => fn()).toThrow()` | `assertThrows(AppException.class, () -> fn())` | Kiểm tra hàm có ném đúng ngoại lệ & `ErrorCode` không |
| `expect(fn).toHaveBeenCalledTimes(0)` | `verify(mockRepo, never()).update(...)` | Kiểm tra hàm phụ **không bị gọi** (VD: Throttle 5 phút!) |

---

## 🛠️ 2. Bốn Mẹo Kỹ Thuật Cốt Lõi Cho Dự Án Này (Đọc Trước Khi Gõ!)

### Mẹo 1 — Bơm field `@Value` vào `DatabaseSessionManagerImpl` không cần Spring Context
- Trong `DatabaseSessionManagerImpl`, 3 biến cấu hình (`maxActiveSessions`, `lastActiveThrottleMinutes`, `revokedAuditRetentionDays`) được gắn `@Value` trên field.
- Khi chạy Unit Test thuần với `@ExtendWith(MockitoExtension.class)` (không khởi động Spring), 3 biến này sẽ có giá trị mặc định của kiểu nguyên thủy là **`0`**!
- **Giải pháp:** Dùng `ReflectionTestUtils.setField(...)` (có sẵn từ `org.springframework.test.util.ReflectionTestUtils`) ngay trong `@BeforeEach`.
- *Ví dụ đồ chơi (trên class giả định `ShopService`):*
  `ReflectionTestUtils.setField(shopService, "maxItemsPerCart", 5);`

### Mẹo 2 — Giả lập `TransactionTemplate.execute(...)` trong `AuthServiceImplTest`
- Hàm `login(...)` gọi `this.transactionTemplate.execute(status -> { ... })`. Nếu bạn chỉ `@Mock TransactionTemplate` mà không stub nó, `execute(...)` sẽ mặc định trả `null` và **không chạy code bên trong lambda**!
- **Giải pháp:** Dạy mock `TransactionTemplate` thực thi ngay callback truyền vào bằng `thenAnswer(...)` và `TransactionCallback`.
- *Ví dụ đồ chơi:*
  `when(mockTx.execute(any())).thenAnswer(inv -> inv.<TransactionCallback<?>>getArgument(0).doInTransaction(null));`
  *(Khi đó toàn bộ logic bên trong lambda `login` sẽ chạy y như thật trên RAM — và nếu bên trong ném `AppException`, ngoại lệ vẫn bay thẳng ra để `assertThrows` bắt!)*

### Mẹo 3 — Giả lập `HttpServletRequest` siêu gọn bằng `MockHttpServletRequest`
- Thay vì phải `@Mock HttpServletRequest` rồi viết hàng chục dòng `when(req.getHeader(...))`, Spring Test đã có sẵn **`org.springframework.mock.web.MockHttpServletRequest`**!
- *Ví dụ đồ chơi:* Tạo `MockHttpServletRequest req = new MockHttpServletRequest();`, rồi gọi `req.addHeader("User-Agent", "...")`, `req.setRemoteAddr("127.0.0.1")`, `req.setServletPath("/api/v1/auth/sessions")`.

### Mẹo 4 — Lệnh Maven chạy riêng Unit Test (không cần bật PostgreSQL!)
- Vì `CarRentalBackendApplicationTests` là Integration Test (`@SpringBootTest`, cần Postgres đang bật), khi viết Unit Test bạn chạy lệnh sau trong thư mục `backend/` để chỉ chạy các file Unit Test (tốc độ < 2 giây):
  ```powershell
  .\mvnw.cmd test -Dtest="ClientInfoExtractorTest,DatabaseSessionManagerImplTest,AuthServiceImplTest,JwtAuthenticationFilterTest"
  ```
- Khi đã bật PostgreSQL + set `JWT_SECRET`, chạy `.\mvnw.cmd test` để chạy **toàn bộ** (bao gồm cả `CarRentalBackendApplicationTests`).

---

## 📋 PHẦN 1: ĐẶC TẢ 4 BỘ UNIT TEST (38 TEST CASES — TỰ CODE THEO AAA PATTERN)

> **Quy tắc viết Unit Test bắt buộc (`code-quality.md`):**
> - **Cấu trúc AAA rõ ràng:** `// Arrange` → `// Act` → `// Assert`.
> - **Tên hàm mô tả đúng kịch bản:** `should_<ket_qua_mong_doi>_when_<dieu_kien>`.
> - **Độc lập 100%:** Không dùng vòng lặp `for`/điều kiện `if` trong hàm test; không để test này phụ thuộc trạng thái của test kia (nhớ gọi `TenantContext.clear()` & `SecurityContextHolder.clearContext()` trong `@AfterEach` ở các test có chạm ThreadLocal!).
> - **Thứ tự code khuyên dùng (từ dễ đến nâng cao):** Suite 1 (`ClientInfoExtractorTest`) → Suite 2 (`DatabaseSessionManagerImplTest`) → Suite 3 (`AuthServiceImplTest`) → Suite 4 (`JwtAuthenticationFilterTest`).

---

### 🧩 Suite 1: `ClientInfoExtractorTest.java` *(Khởi động nhẹ — Pure Functions, 0 cần Mockito!)*
- **Đường dẫn tạo file:** `backend/src/test/java/com/carrental/car_rental_backend/auth/util/ClientInfoExtractorTest.java`
- **Đối tượng kiểm thử (SUT):** `ClientInfoExtractor.extractDeviceName(...)` & `ClientInfoExtractor.extractClientIp(...)`.
- **Công cụ:** Chỉ cần JUnit 5 + `MockHttpServletRequest` (không cần `@ExtendWith(MockitoExtension.class)`).

| # | Phân loại | Tên Test Case đề xuất | Arrange (Đầu vào) | Act & Assert (Kỳ vọng) | Ưu tiên |
| :-: | :--- | :--- | :--- | :--- | :---: |
| 1 | Happy | `should_detect_edge_on_windows_before_chrome_and_safari` | Header `User-Agent` của Edge thật (chứa cả `Windows`, `Chrome`, `Safari`, `Edg`) | Trả về `"Edge on Windows"` (chứng minh thứ tự `edg > chrome > safari`) | Cao |
| 2 | Happy | `should_detect_safari_on_ios_before_macos` | Header `User-Agent` iPhone thật (chứa `iPhone`, `like Mac OS X`, `Safari`) | Trả về `"Safari on iOS"` (chứng minh `iphone > mac os`) | Cao |
| 3 | Happy | `should_detect_chrome_on_android_before_linux` | Header `User-Agent` Android thật (chứa `Linux`, `Android`, `Chrome`, `Safari`) | Trả về `"Chrome on Android"` (chứng minh `android > linux`) | Cao |
| 4 | Happy | `should_return_browser_only_when_os_is_missing` | Header `User-Agent` = `"PostmanRuntime/7.36.0"` | Trả về `"Postman"` (không có đuôi `" on ..."`) | TB |
| 5 | Edge (Null/Empty) | `should_return_unknown_device_when_request_or_user_agent_is_null_or_blank` | Gọi với `request = null`, hoặc `User-Agent` rỗng / toàn dấu cách `"   "` | Luôn trả `"Unknown Device"`, **không ném NPE** | Cao |
| 6 | Happy | `should_extract_first_ip_from_x_forwarded_for` | Header `X-Forwarded-For` = `"203.0.113.50, 10.0.0.1, 172.16.0.1"` | Trả về `"203.0.113.50"` | Cao |
| 7 | Edge (Format) | `should_fallback_to_remote_addr_when_x_forwarded_for_is_only_commas` | Header `X-Forwarded-For` = `",,,"` và `remoteAddr` = `"127.0.0.1"` | **Không nổ `ArrayIndexOutOfBoundsException`**, fallback trả `"127.0.0.1"` | Cao |
| 8 | Edge (Format) | `should_ignore_unknown_with_spaces_in_x_real_ip_and_fallback` | `X-Real-IP` = `"  unknown  "`, `remoteAddr` = `" 192.168.1.10 "` | Bỏ qua `"unknown"`, trả `"192.168.1.10"` (đã `.trim()`) | Cao |
| 9 | Edge (Boundary) | `should_truncate_client_ip_to_45_chars_when_header_exceeds_limit` | Header `X-Forwarded-For` dài 100 ký tự `"a".repeat(100)` | Kết quả có `.length() == 45` (bảo vệ cột `VARCHAR(45)`) | Cao |
| 10 | Edge (Null/Empty) | `should_return_null_when_request_is_null_on_extract_client_ip` | `request = null` | Trả về `null`, không ném NPE | TB |

---

### 🧩 Suite 2: `DatabaseSessionManagerImplTest.java` *(Trọng tâm thuật toán LRU, Throttle, Sliding, Anti-IDOR!)*
- **Đường dẫn tạo file:** `backend/src/test/java/com/carrental/car_rental_backend/auth/service/impl/DatabaseSessionManagerImplTest.java`
- **Annotations class:** `@ExtendWith(MockitoExtension.class)`
- **Mocks & Setup (`@BeforeEach`):**
  - `@Mock private UserSessionRepository userSessionRepository;`
  - `@Mock private JwtProvider jwtProvider;`
  - `@InjectMocks private DatabaseSessionManagerImpl sessionManager;`
  - Trong `@BeforeEach`: dùng `ReflectionTestUtils.setField(...)` gán `maxActiveSessions = 5`, `lastActiveThrottleMinutes = 5L`, `revokedAuditRetentionDays = 7L`.

| # | Phân loại | Tên Test Case đề xuất | Arrange (Giả lập Mock) | Act & Assert / Verify | Ưu tiên |
| :-: | :--- | :--- | :--- | :--- | :---: |
| 11 | Edge (Boundary) | `should_not_evict_any_session_when_active_sessions_below_limit` | `findByUserIdForLRUListFromOldestToNewest` trả list **4 phiên**; `jwtProvider.getRefreshTokenExpirationInSeconds()` trả `604800L`; `save()` trả `UserSession` có ID mới | Cả 4 phiên cũ vẫn giữ `isRevoked == false`; `save()` được gọi đúng 1 lần; trả về đúng UUID mới | Cao |
| 12 | Happy / Boundary | `should_evict_single_oldest_session_when_active_sessions_reach_limit` | Repo trả list **5 phiên** `[s1, s2, s3, s4, s5]` (sắp từ cũ nhất → mới nhất) | Chỉ **`s1.getIsRevoked()` thành `true`**; `s2..s5` vẫn `false`; `save()` lưu phiên mới với `userId` khớp và `expiresAt` đúng `+7 ngày` (dùng `ArgumentCaptor<UserSession>`!) | Cao |
| 13 | Edge (Boundary) | `should_evict_three_oldest_sessions_when_active_sessions_exceed_limit` | Repo trả list **7 phiên** `[s1..s7]` | Đúng **3 phiên đầu (`s1, s2, s3`)** có `isRevoked == true`; `s4..s7` vẫn `false` (đảm bảo sau khi thêm phiên mới tổng active = 5) | Cao |
| 14 | Happy / Boundary | `should_not_update_last_active_when_within_throttle_window` | `findByIdAndUserId` trả phiên active (`isRevoked = false`, `expiresAt = now + 1h`, **`lastActiveAt = now - 2 phút`**) | `validateAndTouchSession(...)` trả **`true`** VÀ `verify(userSessionRepository, never()).updateLastActiveIfStale(any(), any(), any())` | Cao |
| 15 | Happy / Boundary | `should_update_last_active_when_throttle_window_exceeded` | `findByIdAndUserId` trả phiên active với **`lastActiveAt = now - 6 phút`** (hoặc `null`) | `validateAndTouchSession(...)` trả **`true`** VÀ `verify(userSessionRepository, times(1)).updateLastActiveIfStale(eq(sessionId), any(), any())` | Cao |
| 16 | Error | `should_return_false_when_session_is_revoked_or_expired_or_not_found` | Tách thành 3 test nhỏ (hoặc `@ParameterizedTest`): (a) `Optional.empty()`, (b) `isRevoked = true`, (c) `expiresAt = now - 1s` (hoặc `null`) | Trả **`false`** VÀ `verify(..., never()).updateLastActiveIfStale(...)` | Cao |
| 17 | Edge (Null) | `should_return_false_when_session_id_or_user_id_is_null` | Truyền `sessionId = null` hoặc `userId = null` | Trả **`false`** VÀ `verifyNoInteractions(userSessionRepository)` | TB |
| 18 | Happy | `should_succeed_when_touch_and_extend_session_updates_one_row` | `jwtProvider.getRefreshTokenExpirationInSeconds()` trả `604800L`; `extendExpiresTime(...)` trả **`1`** | `assertDoesNotThrow(() -> sessionManager.touchAndExtendSession(sid, uid))`; kiểm tra `extendExpiresTime` được gọi đúng 1 lần | Cao |
| 19 | Error / Concurrency | `should_throw_session_revoked_when_atomic_extend_updates_zero_rows` | `extendExpiresTime(...)` trả **`0`** (mô phỏng phiên vừa bị thu hồi ở luồng khác đúng tích tắc refresh!) | `AppException ex = assertThrows(...)` → `assertEquals(ErrorCode.SESSION_REVOKED, ex.getErrorCode())` | Cao |
| 20 | Error | `should_throw_bad_request_when_revoking_current_session` | Gọi `revokeDeviceSession(userId, curId, curId)` (2 object UUID **khác địa chỉ ô nhớ** nhưng **cùng giá trị**, VD `UUID.fromString(curId.toString())` để kiểm chứng dùng `Objects.equals` chứ không phải `==`!) | Ném `AppException` có `ErrorCode.BAD_REQUEST`; `verifyNoInteractions(userSessionRepository)` | Cao |
| 21 | Error (Security IDOR) | `should_throw_not_found_when_revoking_other_users_or_missing_session` | `revokeByIdAndUserId(targetId, userId)` trả **`0`** | Ném `AppException` có `ErrorCode.RESOURCE_NOT_FOUND` | Cao |
| 22 | Happy / Edge (Null) | `should_map_all_seven_fields_including_id_and_is_current_safely` | Repo trả 2 phiên `[s1, s2]`; gọi `getActiveSessions(userId, s1.getId())` (và thêm 1 test truyền `currentSessionId = null`) | Kiểm tra DTO có đủ **`id != null`**, `s1` có `isCurrent == true`, `s2` có `isCurrent == false`; khi `currentSessionId == null` không nổ NPE mà cả 2 đều `isCurrent == false` | Cao |

*(Bonus nhỏ: thêm 1 test cho `cleanupExpiredAndOldRevokedSessions()` dùng `ArgumentCaptor<Instant>` để xác nhận `auditCutOff` nằm xấp xỉ `Instant.now().minus(Duration.ofDays(7))`!)*

---

### 🧩 Suite 3: `AuthServiceImplTest.java` *(Kiểm chứng BCrypt ngoài TX, `FOR UPDATE`, 4 nhánh Refresh, Idempotent Logout!)*
- **Đường dẫn tạo file:** `backend/src/test/java/com/carrental/car_rental_backend/auth/service/impl/AuthServiceImplTest.java`
- **Annotations class:** `@ExtendWith(MockitoExtension.class)`
- **Lưu ý `@AfterEach`:** Luôn gọi `TenantContext.clear(); SecurityContextHolder.clearContext();` để đảm bảo sạch ThreadLocal sau mỗi test!
- **Setup `TransactionTemplate`:** Dùng Mẹo 2 (chỉ stub trong các test case thực sự đi qua bước BCrypt để tránh lỗi `UnnecessaryStubbingException` của Mockito Strict Mode!).

| # | Phân loại | Tên Test Case đề xuất | Arrange (Giả lập Mock) | Act & Assert / Verify | Ưu tiên |
| :-: | :--- | :--- | :--- | :--- | :---: |
| 23 | Error / Perf | `should_throw_unauthorized_and_never_open_transaction_when_password_is_wrong` | `findByEmail` trả `User`; `passwordEncoder.matches` trả `false` | Ném `ErrorCode.UNAUTHORIZED` VÀ **`verifyNoInteractions(transactionTemplate)`** *(chứng minh sai mật khẩu không tốn 1 DB Transaction/Lock nào!)* | Cao |
| 24 | Error / Concurrency | `should_throw_account_locked_when_user_gets_locked_inside_for_update_lock` | Ngoài TX: `user.isActive = true` + mật khẩu đúng. Trong `TransactionTemplate`: `findByIdForUpdate` trả `lockedUser` có **`isActive = false`** *(mô phỏng Admin vừa khóa đúng lúc BCrypt đang chạy!)* | Ném `ErrorCode.ACCOUNT_LOCKED` VÀ **`verify(sessionManagerService, never()).createSessionWithLru(...)`** | Cao |
| 25 | Error / Atomicity | `should_throw_tenant_access_denied_when_normal_user_has_no_active_tenant` | User active (`isSuperAdmin = false`), `findByIdForUpdate` ok, `createSessionWithLru` trả `sid`, nhưng `tenantRepository.findAllById` trả list toàn tenant `isActive = false` | Ném `ErrorCode.TENANT_ACCESS_DENIED` (thực tế `TransactionTemplate` sẽ rollback!) | Cao |
| 26 | Happy | `should_login_super_admin_and_embed_new_session_id_into_tokens` | User active (`isSuperAdmin = true`), `createSessionWithLru` trả `newSessionId` | Trả `AuthServiceResult` có `roleCode = SUPER_ADMIN`, `tenantId = null`; verify `generateAccessToken` & `generateRefreshToken` đều nhận đúng **`newSessionId`** | Cao |
| 27 | Error / Perf | `should_propagate_token_expired_and_never_touch_db_when_refresh_token_expired` | `jwtProvider.validateToken` ném `AppException(ErrorCode.TOKEN_EXPIRED)` | Ném đúng `ErrorCode.TOKEN_EXPIRED` VÀ **`verifyNoInteractions(userRepository, sessionManagerService)`** *(chứng minh Q&A #12: 0 chạm DB, không revoke!)* | Cao |
| 28 | Error | `should_throw_session_revoked_before_checking_tenant_when_session_dead_on_refresh` | Refresh token hợp lệ, user active, nhưng `sessionManagerService.touchAndExtendSession` ném `AppException(ErrorCode.SESSION_REVOKED)` | Ném `ErrorCode.SESSION_REVOKED` VÀ **`verifyNoInteractions(tenantRepository, branchRepository)`** | Cao |
| 29 | Happy | `should_preserve_session_id_from_refresh_token_and_extend_session_on_refresh` | Refresh token mang `sessionUUID` **KHÁC** với `user.currentSessionId` cũ (cố tình set khác nhau để bẫy lỗi hồi quy 8 chỗ!); user thuộc 1 tenant + branch active | `verify(sessionManagerService).touchAndExtendSession(sessionUUID, userId)`; verify `generateAccessToken` & `generateRefreshToken` nhận đúng **`sessionUUID`** (tuyệt đối KHÔNG phải `user.currentSessionId` cũ!) | Cao |
| 30 | Error | `should_throw_branch_access_denied_when_staff_suspended_in_branch_on_refresh` | Refresh token có `tenantId` + `activeBranchId`, role = `STAFF`, nhưng `userBranch.status = SUSPENDED` | Ném **`ErrorCode.BRANCH_ACCESS_DENIED`** (HTTP `403`, không phải `401`!) | Cao |
| 31 | Happy (Idempotent) | `should_fallback_to_refresh_cookie_and_revoke_when_access_token_expired_on_logout` | Header `Authorization: Bearer expired-at` làm `validateToken` ném `TOKEN_EXPIRED`; Cookie `valid-rt` hợp lệ có `token_type = REFRESH`, `sub = uid`, `current_session_id = sid` | **Không ném lỗi**; `verify(sessionManagerService, times(1)).revokeSession(uid, sid)` | Cao |
| 32 | Happy / Edge (Null) | `should_complete_silently_without_revoking_when_both_tokens_missing_or_invalid_on_logout` | Gọi `logout(null, "invalid-cookie")` (cả 2 đều hỏng/thiếu) | **Không ném lỗi**; `verify(sessionManagerService, never()).revokeSession(any(), any())` | Cao |

---

### 🧩 Suite 4: `JwtAuthenticationFilterTest.java` *(Kiểm chứng Trạm gác an ninh, `X-Tenant-Id` `409`, `USER_LEVEL_ENDPOINTS`, và `TenantContext.clear()`!)*
- **Đường dẫn tạo file:** `backend/src/test/java/com/carrental/car_rental_backend/security/jwt/JwtAuthenticationFilterTest.java`
- **Annotations class:** `@ExtendWith(MockitoExtension.class)`
- **Mẹo test `OncePerRequestFilter`:** Dùng `MockHttpServletRequest`, `MockHttpServletResponse`, `@Mock FilterChain`, `@Mock HandlerExceptionResolver`, `@Mock JwtProvider`, `@Mock CustomUserDetailsService`, `@Mock SessionManagerService`. Gọi trực tiếp `filter.doFilter(request, response, filterChain)`!
- **Lưu ý `@AfterEach`:** Gọi `TenantContext.clear(); SecurityContextHolder.clearContext();`.

| # | Phân loại | Tên Test Case đề xuất | Arrange | Act & Assert / Verify | Ưu tiên |
| :-: | :--- | :--- | :--- | :--- | :---: |
| 33 | Happy | `should_skip_filter_for_public_logout_endpoint` | `request.setServletPath("/api/v1/auth/logout")` kèm Bearer token giả | `verify(filterChain).doFilter(request, response)` VÀ `verifyNoInteractions(jwtProvider, sessionManagerService)` | Cao |
| 34 | Error | `should_resolve_session_revoked_when_validate_session_returns_false` | Path `/api/v1/bookings`, AT hợp lệ, `validateAndTouchSession` trả `false` | `verify(handlerExceptionResolver)` nhận `AppException` có `ErrorCode.SESSION_REVOKED`; `verify(filterChain, never()).doFilter(...)`; **`TenantContext.getUserId() == null`** | Cao |
| 35 | Error / Format | `should_resolve_tenant_context_mismatch_when_x_tenant_id_differs_or_malformed` | Path `/api/v1/bookings`, JWT có `tenant_id = T1`, role = `STAFF`; Header `X-Tenant-Id` = `T2` (và test thêm `X-Tenant-Id = "not-a-uuid"`) | `verify(handlerExceptionResolver)` nhận `AppException` có **`ErrorCode.TENANT_CONTEXT_MISMATCH`** (`409`); `filterChain` không chạy | Cao |
| 36 | Happy (Security) | `should_bypass_x_tenant_id_and_use_load_user_by_id_for_sessions_endpoint` | Path `/api/v1/auth/sessions/1234-...`, JWT có `tenant_id = T1`, Header `X-Tenant-Id = T2` (lệch!) | **Không ném `409`**; gọi **`customUserDetailsService.loadUserById(userUUID)`** (KHÔNG gọi `loadUserByIdAndTenantId`); `filterChain.doFilter` chạy bình thường! | Cao |
| 37 | Edge (Security Bypass) | `should_not_treat_prefix_path_as_user_level_endpoint` | Path `/api/v1/auth` (nhớ lỗ hổng chuỗi ghép cũ!), JWT có `tenant_id = T1`, Header `X-Tenant-Id = T2` | Phải bị coi là non-user-level → ném `ErrorCode.TENANT_CONTEXT_MISMATCH` | TB |
| 38 | Edge (Concurrency/Leak) | `should_always_clear_tenant_context_in_finally_even_when_downstream_throws` | Request hợp lệ qua Filter, nhưng giả lập `doThrow(new RuntimeException("boom")).when(filterChain).doFilter(...)` | `assertThrows(RuntimeException.class, ...)` VÀ sau đó khẳng định **`TenantContext.getUserId() == null`**, **`TenantContext.getTenantId() == null`**, **`TenantContext.getCurrentSessionId() == null`** *(chống rò rỉ dữ liệu Multi-Tenant giữa các Tomcat Thread!)* | Cao |

---

## 🐘 PHẦN 2: KIỂM THỬ TÍCH HỢP DB THẬT (Tầng 2 — Boot & Schema Verification)

Sau khi 38 Unit Test xanh 100%, bạn bật PostgreSQL lên để xác minh những thứ Mock không bắt được:

1. **Khởi động PostgreSQL** (Docker container hoặc PostgreSQL local trên cổng `5432`, database `car_rental`).
2. **Nạp biến môi trường `JWT_SECRET`** (tối thiểu 32 ký tự và khác khóa default bị lộ trong `JwtProvider.java` L42!):
   ```powershell
   $env:JWT_SECRET="DayLaKhoaBiMatTestLocalDaiHon32KyTu2026CarRentalSaaS!"
   ```
3. **Chạy toàn bộ Test Suite (kèm `CarRentalBackendApplicationTests`):**
   ```powershell
   cd backend
   .\mvnw.cmd test
   ```
   - **Điểm cần xác nhận trên Console Log:**
     - `Flyway`: `Successfully applied 1 migration to schema "public", now at version v3` (`V3__create_user_sessions_table.sql`).
     - `Hibernate`: `ddl-auto: validate` **KHÔNG** báo lỗi mismatch cột nào trên `UserSession`.
     - `Spring Data JPA`: Khởi tạo thành công 8 Repository (xác nhận JPQL `@Lock` trong `UserRepository.findByIdForUpdate` không bị `QuerySyntaxException`!).
     - Kết quả: `Tests run: 39, Failures: 0, Errors: 0` → **`BUILD SUCCESS`**!
4. **Kiểm tra trực tiếp bảng & Index trong PostgreSQL (`psql` / DBeaver / pgAdmin):**
   - Bảng `user_sessions` có đủ 8 cột đúng kiểu dữ liệu (`UUID`, `TIMESTAMPTZ`, `BOOLEAN NOT NULL DEFAULT FALSE`).
   - Có đủ 2 index: `idx_user_sessions_lru` và `idx_user_sessions_cleanup`.

---

## 🌐 PHẦN 3: KIỂM THỬ THỰC CHIẾN END-TO-END (Tầng 3 — 8 Kịch Bản Đa Thiết Bị)

Khởi chạy ứng dụng: `.\mvnw.cmd spring-boot:run` (Swagger tại `http://localhost:8080/swagger-ui.html`).  
Tài khoản test sẵn trong `V2__seed_system_data.sql` (mật khẩu chung: `Hieudvt@123`):
- `superadmin@carrental.vn` (`SUPER_ADMIN`)
- `admin@rentcarhanoi.vn` (`TENANT_ADMIN`)
- `staff@rentcarhanoi.vn` (`STAFF`)
- `sale@rentcarhanoi.vn` (`SALE`)

> ⚠️ **Nhắc lại bẫy trình duyệt:** **KHÔNG** mở 5 cửa sổ Ẩn danh trên cùng Chrome (dùng chung 1 kho Cookie!). Để test 6 thiết bị độc lập trên 1 máy, hãy dùng:
> - **Cách nhanh nhất (Khuyên dùng):** 6 file Cookie riêng bằng `curl.exe` (`-c d1.txt -b d1.txt` ... `-c d6.txt -b d6.txt`) kèm các `-H "User-Agent: ..."` khác nhau, **HOẶC**
> - **Cách trực quan:** 6 Chrome Profile khác nhau (hoặc Chrome thường + Chrome Ẩn danh + Edge thường + Edge Ẩn danh + Firefox thường + Firefox Ẩn danh).

### ✅ Checklist 8 Kịch bản Thực chiến (Bắt buộc Tick hết trước khi tạo PR!)

- [ ] **Kịch bản 1 — Đa thiết bị song song & `ClientInfoExtractor` + JSON `"isCurrent"`:**
  - Đăng nhập cùng 1 nick `admin@rentcarhanoi.vn` bằng 2 thiết bị có `User-Agent` khác nhau (VD: Edge trên Windows và Safari trên iPhone).
  - Cả 2 gọi `GET /api/v1/auth/sessions` đều `200 OK` (không đá nhau!).
  - Kiểm tra JSON trả về: key là **`"isCurrent": true`** *(KHÔNG phải `"current"`!)*, có đủ trường **`"id"`** (khác `null`), `deviceName` hiển thị đẹp `"Edge on Windows"` / `"Safari on iOS"`, `ipAddress` không rỗng.
- [ ] **Kịch bản 2 — Thuật toán LRU 5 thiết bị + Throttle 5 phút (Soi Log SQL!):**
  - Đăng nhập lần lượt 5 thiết bị (Máy 1 → Máy 5).
  - Dùng Máy 1 gọi `GET /api/v1/auth/sessions` **2 lần liên tiếp trong vòng 10 giây** → **Soi console `show-sql: true`:** phải thấy **KHÔNG CÓ câu `UPDATE user_sessions SET last_active_at`** nào chạy (Throttle 5 phút đang hoạt động!).
  - Đợi >5 phút (hoặc sửa tạm `last_active_at` của Máy 1 trong DB lùi về 6 phút trước) rồi gọi lại từ Máy 1 → Soi console: thấy **đúng 1 câu `UPDATE`** cập nhật `last_active_at` của Máy 1 lên mới nhất!
  - Đăng nhập tiếp **Máy 6** → Kiểm tra DB: Máy 2 (cũ nhất lúc này) bị `is_revoked = true`, Máy 1 vẫn `false`!
  - Cầm Access Token của Máy 2 gọi API → Nhận ngay **`401` + `error.code: "AUTH_SESSION_REVOKED"`**!
- [ ] **Kịch bản 3 — Quản lý Thiết bị (`DELETE` Self-Revoke `400` + Anti-IDOR `404`):**
  - Trên Máy 1: gọi `DELETE /api/v1/auth/sessions/{id_cua_May_1}` → Nhận **`400 BAD_REQUEST`**.
  - Trên Máy 1: gọi `DELETE /api/v1/auth/sessions/{id_cua_May_3}` → Nhận **`200 OK`** (`data` là `id_cua_May_3`). Máy 3 gọi API kế tiếp lập tức nhận **`401 AUTH_SESSION_REVOKED`**.
  - Đăng nhập thêm 1 nick khác (`staff@rentcarhanoi.vn`) lấy `sessionId` của Staff → dùng token của Admin gọi `DELETE /api/v1/auth/sessions/{id_cua_Staff}` → Nhận **`404 RESOURCE_NOT_FOUND`** (chống IDOR!).
- [ ] **Kịch bản 4 — Đăng xuất mọi thiết bị khác (`POST /sessions/revoke-others`):**
  - Từ Máy 1 gọi `POST /api/v1/auth/sessions/revoke-others` → Nhận `200 OK` + `{ "revokedCount": N }`.
  - Máy 1 vẫn gọi API `200 OK`; các máy còn lại đều ăn **`401 AUTH_SESSION_REVOKED`**.
- [ ] **Kịch bản 5 — Idempotent Logout (`POST /auth/logout`) khi Access Token đã hết hạn:**
  - Gửi `POST /api/v1/auth/logout` với **Header `Authorization: Bearer <token_het_han_hoac_rac>`** nhưng **kèm Cookie `refreshToken` hợp lệ** → Vẫn trả **`200 OK`**, header `Set-Cookie: refreshToken=; Max-Age=0`, và trong DB đúng phiên đó đổi thành `is_revoked = true`!
  - Gửi lại `POST /api/v1/auth/logout` lần 2 không kèm token/cookie nào → Vẫn trả **`200 OK`** (không văng 401/500!).
- [ ] **Kịch bản 6 — Sliding Expiration (`POST /auth/refresh-token`):**
  - Lưu lại mốc `expires_at` của phiên trong DB. Đợi vài giây rồi gọi `POST /api/v1/auth/refresh-token` kèm Cookie `refreshToken`.
  - Kiểm tra DB: cả **`last_active_at`** lẫn **`expires_at`** đều tăng lên đúng `now + 7 ngày`!
  - Giải mã JWT mới tại [jwt.io](https://jwt.io): claim `current_session_id` **giữ nguyên 100%**, không đổi sang `users.current_session_id`!
- [ ] **Kịch bản 7 — Cross-Tab Tenant Guard (`X-Tenant-Id` → `409`) & Bypass trên `/sessions`:**
  - Gọi 1 API nghiệp vụ (VD `GET /api/v1/branches`) kèm Header `X-Tenant-Id: <UUID_tenant_khac>` → Nhận **`409 TENANT_CONTEXT_MISMATCH`**.
  - Gửi `X-Tenant-Id: "chuoi-rac-khong-phai-uuid"` → Nhận **`409 TENANT_CONTEXT_MISMATCH`** (không nổ `500`!).
  - Gửi cùng Header lệch đó lên `GET /api/v1/auth/sessions` → Vẫn **`200 OK`** (User-level bypass!).
  - Không gửi Header `X-Tenant-Id` (như trên Swagger) → API nghiệp vụ vẫn hoạt động bình thường!
- [ ] **Kịch bản 8 — Bảo toàn luồng khi Tenant bị khóa (`is_active = false`):**
  - Trong DB tạm set `UPDATE tenants SET is_active = false WHERE id = ...`.
  - Dùng token của user thuộc tenant đó gọi API nghiệp vụ → Nhận **`403 TENANT_ACCESS_DENIED`**.
  - Dùng chính token đó gọi `GET /api/v1/auth/sessions` → Vẫn **`200 OK`** (user vẫn đá được máy lạ ngay cả khi nhà xe bị khóa!).
  - *(Nhớ set lại `is_active = true` sau khi test xong!)*

---

## 📊 Tổng kết Độ phủ (Test Coverage Summary)

| Tầng / Suite | Happy Path | Error Paths | Edge Cases (Null / Boundary / Format / Concurrency) | Tổng |
| :--- | :---: | :---: | :---: | :---: |
| Suite 1: `ClientInfoExtractorTest` | 5 | 0 | 5 *(Null, Boundary 45, Format `,,,` & `" unknown "`)* | **10** |
| Suite 2: `DatabaseSessionManagerImplTest` | 4 | 4 | 4 *(Boundary 4/5/7, Throttle, Null, Concurrency)* | **12** |
| Suite 3: `AuthServiceImplTest` | 4 | 4 | 2 *(Concurrency Lockout, Null Logout)* | **10** |
| Suite 4: `JwtAuthenticationFilterTest` | 2 | 2 | 2 *(URL bypass, ThreadLocal finally leak)* | **6** |
| Integration + E2E Thực chiến | Boot + Flyway `V3` + 8 Kịch bản Đa thiết bị / SQL thật | — | — | **9** |
| **TỔNG CỘNG** | **15** | **10** | **13** | **47** |

---

## 🔎 Từ Khóa Google Chuẩn Cho Chặng 7
- `"JUnit 5 Mockito @ExtendWith MockitoExtension @Mock @InjectMocks example"`
- `"Spring ReflectionTestUtils setField private @Value field unit test"`
- `"Mockito mock TransactionTemplate execute TransactionCallback thenAnswer"`
- `"Mockito ArgumentCaptor verify never times example"`
- `"JUnit 5 assertThrows verify custom exception field"`
- `"Spring MockHttpServletRequest addHeader unit test OncePerRequestFilter"`
- `"curl cookie jar -c -b test multiple sessions command line"`
