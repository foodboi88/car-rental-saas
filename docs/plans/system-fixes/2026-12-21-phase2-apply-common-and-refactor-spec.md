# Đặc tả Phase 2 (`Đầu tháng 01/2027`): Áp dụng Đồng bộ `common`, Refactor 3 Module, Nghiên Cứu & IDOR Audit

> **Dự án:** Car Rental SaaS (Java 17 / Spring Boot 4.0.7 / PostgreSQL / Angular 21)  
> **Ngày lập:** 21/12/2026  
> **Tài liệu liên quan (Chuỗi 2 Phase):**  
> - ⬅️ **Phase 1 (Tiền đề bắt buộc):** [2026-12-17-common-foundation-and-refactor-spec.md](./2026-12-17-common-foundation-and-refactor-spec.md) (`21/12/2026 – 31/12/2026` — Xây dựng Gói đồ nghề dùng chung `chore/common-foundation`)  
> - 📌 **Nguồn đầu vào:** Biên bản họp [07-12-2026.md](../../meeting-note/07-12-2026.md) & Quy chuẩn [JAVA_SPRING_CODE_CONVENTIONS.md](../../tutorials/JAVA_SPRING_CODE_CONVENTIONS.md)  
> **Phạm vi nhân sự:** Toàn nhóm 3 thành viên — **Hiếu (`hieudvt`)** (Auth, Frontend, Cron Job), **Anh Giang (`giangdt`)** (User, Branch), **Huy (`huynq7`)** (Tenant & Dẫn dắt IDOR Audit)  
> **Khung thời gian:** **`Đầu tháng 01/2027`** (part-time ~2–3 giờ/ngày/người), kết thúc bằng **Buổi Chia Sẻ #2** & **Nghiệm thu Mở khóa Booking**  
> **Mục tiêu tối thượng:** Áp dụng đồng loạt toàn bộ gói `common` từ Phase 1 vào 3 module trong **đúng 1 lượt duy nhất** (mỗi file chỉ sửa 1 lần), vá sạch lỗ hổng bảo mật P0, dọn lặp nội bộ, hoàn tất 3 báo cáo nghiên cứu và vượt qua **IDOR Audit toàn hệ thống** để chính thức **mở khóa module Booking**.

---

## 1. Điều kiện Đầu vào từ Phase 1 & Phạm vi Mở khóa Booking

### 1.1 Cổng bắt buộc từ Phase 1 (phải hoàn tất trước khi mở nhánh Phase 2)
Toàn bộ 9 hạng mục nền móng trong [Đặc tả Phase 1](./2026-12-17-common-foundation-and-refactor-spec.md#32-chi-tiết-9-hạng-mục-trong-gói-đồ-nghề-chung-phase-1-2112--31122026) phải đã chạy xanh test, hoàn thành **Buổi Chia Sẻ #1** và merge vào `main`:
- **C1 (Huy):** PostgreSQL RLS (`SET LOCAL` ở tầng Transaction/AOP `security/rls/`, DB role non-superuser, bypass `SUPER_ADMIN` & login).
- **C2 (Huy):** `application.yaml` đã bật `open-in-view: false`, `show-sql: false` (giữ `org.hibernate.SQL: DEBUG`) và có danh sách rà soát `flush()` trên Tenant ([Phase 1 — Mục 3.2.2](./2026-12-17-common-foundation-and-refactor-spec.md#322-quy-chuẩn-transactional-rà-flush--cấu-hình-applicationyaml-đồng-bộ-với-java_spring_code_conventionsmd--mục-7)).
- **C3 + C9 (Anh Giang):** `ErrorCode` (`DATA_VERSION_CONFLICT` `409`...), `GlobalExceptionHandler` (`409`/`400`), 2 lớp cha `BaseAuditEntity` → `BaseVersionedEntity` kèm `requireVersionMatch(...)` ([Phase 1 — Mục 3.2.1](./2026-12-17-common-foundation-and-refactor-spec.md#321-thiết-kế-chi-tiết-chuỗi-2-lớp-cha-entity-commonentity)).
- **C4 (Anh Giang):** `SearchKeywordUtils` + `SpecificationUtils` chuẩn Spring Data JPA 4.0 `unrestricted()`/`allOf()` ([Phase 1 — Mục 3.2.3](./2026-12-17-common-foundation-and-refactor-spec.md#323-quy-chuẩn-tìm-kiếm-động-specificationt--chiến-lược-tách-2-bước-bỏ-lặp-countquery-đồng-bộ-với-java_spring_code_conventionsmd--mục-62)).
- **C5 (Huy & Anh Giang):** `PermissionConstant` + `SystemPermission` (11 quyền) + `RoleConstant` (`STAFF`/`SALE`) + `PermissionSyncRunner` ([Phase 1 — Mục 3.2.4](./2026-12-17-common-foundation-and-refactor-spec.md#324-quy-chuẩn-quản-lý--tự-động-đồng-bộ-danh-mục-quyền-permissionsyncrunner--đồng-bộ-với-java_spring_code_conventionsmd--mục-10)) và `ValidationPattern`.
- **C6 + C7 + C8 (Hiếu):** Tên mới `UserSessionService` / `DatabaseUserSessionServiceImpl` (đã audit `cutoff` & atomicity), `TenantContext.requireTenantId()/requireUserId()`, `AuthTokenUtils`, `SecurityResponseWriter` và bộ quy ước `service/impl/`, `PageResponse<T>`, URL API.

### 1.2 Trong phạm vi Phase 2 (Bắt buộc để mở khóa Booking)
1. **Áp dụng đồng bộ toàn bộ gói `common` (C1–C9)** vào cả 3 module (`Auth`, `User/Branch`, `Tenant`) và chuẩn hóa 100% **4 luật `@Transactional` + `flush()`**.
2. **Vá dứt điểm các lỗi bảo mật & dữ liệu P0/Concurrency:** Đồng bộ `user_sessions` (xóa `@Deprecated` `currentSessionId`), bỏ PII khỏi `localStorage` + cảnh báo F5, xử lý lỗi `401` xen kẽ khi token hết hạn nhanh, vá concurrency R7 `removeTenantAdmin`.
3. **Dọn lặp nội bộ & đồng bộ phân trang `PageResponse<T>` giữa BE ↔ FE** (xóa 3 đoạn chuyển đổi lặp ở Frontend).
4. **3 Báo cáo Nghiên cứu ngắn (kèm đánh giá kỹ thuật / POC nhỏ)** của Hiếu trình bày tại Buổi Chia Sẻ #2.
5. **Kiểm thử chéo Cô lập Tenant (IDOR Audit toàn hệ thống)** do Huy dẫn dắt trên cả JPQL, `Specification` lẫn Native SQL.

### 1.3 Tách sang Backlog sau khi mở Booking (KHÔNG ôm vào Phase 2)
- **Hoàn thiện quản lý Role & Permission động (Dynamic RBAC):** Super Admin quản lý quyền mặc định; từng Tenant tự quản lý role/quyền tùy chỉnh (sẽ brainstorming đặc tả riêng; hạ tầng `PermissionSyncRunner` đã sẵn sàng từ Phase 1).
- **Gắn phiên bản bản build Frontend** và hiện thông báo tải lại trang khi có bản deploy mới.
- **Triển khai thực tế Redis** và **Triển khai đầy đủ Đồng bộ đa tab** *(thực hiện sau khi nhóm duyệt kết quả báo cáo nghiên cứu cuối Phase 2)*.
- **Tùy chọn nâng cao (chỉ làm nếu cuối Phase 2 còn dư quỹ thời gian):**
  - Gộp 5 câu SQL kiểm tra quyền trong `CustomUserDetailsServiceImpl` thành truy vấn `JOIN`.
  - Bổ sung `created_by` / `updated_by` + `@EnableJpaAuditing` / `AuditorAware<UUID>` vào `BaseAuditEntity`.

---

## 2. Chiến lược Git Branching Phase 2 & Nguyên tắc Phối hợp

Đầu Phase 2, cả 3 tách nhánh độc lập từ `main` (đã có trọn bộ `common` sau Phase 1) để chạy **song song 100%, 0% Git Conflict**:

```mermaid
flowchart LR
    P1["Phase 1: chore/common-foundation<br/>(Xem file Phase 1 Spec)"] -->|"Cuoi 31/12: Merge xanh"| M1["main (Da co du bo common)"]
    M1 --> R1["refactor/auth-fe-hardening<br/>(Hieu - Auth & FE & 3 Nghien cuu)"]
    M1 --> R2["refactor/user-branch-sync<br/>(Anh Giang - User & Branch & P0)"]
    M1 --> R3["refactor/tenant-cleanup<br/>(Huy - Tenant & R7)"]
    R1 & R2 & R3 --> IDOR["Test cheo IDOR toan he thong<br/>+ Xanh mvnw test & ng build/test"]
    IDOR --> SYNC2["Buoi chia se #2 -> Merge vao main -> MO KHOA BOOKING"]
```

### Quy tắc phối hợp quan trọng trong Phase 2
- **Tên nhánh thuần theo chức năng** (`refactor/auth-fe-hardening`, `refactor/user-branch-sync`, `refactor/tenant-cleanup`), không đặt tên cá nhân (đồng bộ [22-10-2026.md](../../meeting-note/22-10-2026.md)).
- **Điểm khớp duy nhất giữa 2 nhánh (FE ↔ BE `PageResponse<T>`):** Anh Giang đổi 3 Controller (`UserController`, `SuperAdminUserController`, `BranchController`) từ `Page<T>` thô sang `PageResponse.from(page)` và báo ngay Hiếu cập nhật đồng bộ 3 file Service Frontend (`branch.service.ts`, `tenant-user.service.ts`, `super-admin-user.service.ts`) — hai nhánh merge nối tiếp nhau hoặc kiểm thử ghép chung trước khi đóng PR để không vỡ màn hình danh sách.
- **Không chạm chéo module của nhau:** Huy cập nhật `DefaultRole` (nằm trong `tenant/constant/`), Anh Giang cập nhật `UserController`/`BranchController` (nằm trong `account/` và `branch/`), Hiếu chỉ động `auth/`, `security/` và `frontend/`.

---

## 3. Danh sách Đầy đủ Đầu việc Phase 2 (Áp dụng Đồng bộ & Refactor)

### 3.1 Nhánh `refactor/auth-fe-hardening` — **Hiếu (`hieudvt`)**

| # | Đầu việc cụ thể | Chi tiết triển khai & Tham chiếu Phase 1 |
| :-: | :--- | :--- |
| 1 | **Áp 4 luật `@Transactional` & rà `flush()` trên Auth** | Đổi `@Transactional` cấp class của `CustomUserDetailsServiceImpl` sang `@Transactional(readOnly = true)`; rà toàn bộ `@Transactional` trên `AuthServiceImpl` & `DatabaseUserSessionServiceImpl` theo [Phase 1 — Mục 3.2.2](./2026-12-17-common-foundation-and-refactor-spec.md#322-quy-chuẩn-transactional-rà-flush--cấu-hình-applicationyaml-đồng-bộ-với-java_spring_code_conventionsmd--mục-7) (đảm bảo `BCrypt` nằm ngoài Transaction). |
| 2 | **Áp bộ `common` vào Auth & Security** | Áp `AuthTokenUtils` (xóa hàm trùng `parseBearerToken`, `parseUuidOrUnauthorized` ở `AuthServiceImpl` & `JwtAuthenticationFilter`), áp `SecurityResponseWriter` (xóa 90% code lặp ở `JwtAuthenticationEntryPoint` & `CustomAccessDeniedHandler`), áp `TenantContext.requireUserId()`/`requireTenantId()` *(tham chiếu C7 ở Phase 1)*. |
| 3 | **Dọn lặp nội bộ & tối ưu hiệu năng Auth** | • `AuthServiceImpl` (628 dòng): gom **9 đoạn lặp** dựng `AuthServiceResult`/`UserInfoResponseDTO` thành 1 hàm `private`; gom check User/Tenant/Branch lặp giữa `switchBranch` và `refreshToken`; sửa lỗi đọc nhầm `userInfo` cũ thay vì `lockedUserInfo` sau `FOR UPDATE`; bỏ query trùng nhánh `>1` tenant; xóa/chốt stub `getMe()` chết.<br>• `AuthController`: gom **4 đoạn lặp** dựng response + cookie; đọc cờ `app.cookie.secure` từ `application.yaml` thay vì viết cứng `.secure(true)` (dòng 144).<br>• `JwtProvider`: gộp `validateToken` + `parseClaims` thành 1 lần verify chữ ký JWT (giảm 50% CPU). |
| 4 | **[Bắt buộc — Kiểm tra] Lỗi `401` xen kẽ khi token hết hạn nhanh** | *(Đã đối chiếu ở Phase 1 C8: 100% route FE/BE khớp `/api/v1/auth/...` và `/api/v1/auth/sessions`, không có route lệch.)* Tái hiện và xử lý triệt để hiện tượng `401` xen kẽ khi chỉnh Access Token hết hạn nhanh (kiểm tra `authInterceptor` ở FE, `JwtAuthenticationFilter` ở BE & cờ `app.cookie.secure`). |
| 5 | **[Bắt buộc — An toàn Form] Bỏ lưu nháp PII xuống `localStorage`** | Bỏ hoàn toàn hướng lưu nháp dữ liệu nhạy cảm khách hàng/booking xuống `localStorage` (tránh người dùng sau đọc trộm trên máy tính quầy dùng chung); giữ form state hoàn toàn trên RAM (Angular Form State) + chốt luồng xử lý an toàn khi phiên bị thu hồi, đồng bộ [2026-11-23-multi-session-device-management-spec.md](../auth-login/2026-11-23-multi-session-device-management-spec.md). |
| 6 | **[Bắt buộc — UX] Cảnh báo trước khi tải lại trang bằng F5** | Bổ sung cơ chế cảnh báo khi bấm F5 / đóng tab (`window:beforeunload`) và rời route (`CanDeactivate` guard) nếu form đang có dữ liệu chưa lưu (`form.dirty`). |
| 7 | **[Phối hợp Anh Giang] Xóa code chuyển đổi phân trang lặp trên FE** | Xóa 3 đoạn chuyển đổi `SpringPage` lặp ở `branch.service.ts`, `tenant-user.service.ts`, `super-admin-user.service.ts` đồng bộ với việc BE trả `PageResponse<T>` *(tham chiếu C8 ở Phase 1)*. |
| 8 | **[3 Báo cáo Nghiên cứu ngắn — trình bày Buổi #2]** | • *Nghiên cứu 1 (Index `user_sessions` & Đánh giá Redis):* Chạy `EXPLAIN ANALYZE` các query chính (đặc biệt soi câu `DELETE ... WHERE expires_at < ... OR (is_revoked = true AND last_active_at < ...)` xem mệnh đề `OR` có làm Postgres bỏ qua index không) & chốt ngưỡng tải cần chuyển sang `RedisUserSessionServiceImpl`.<br>• *Nghiên cứu 2 (Cronjob dọn phiên):* Đánh giá chuyển `app.auth.session-cleanup-cron` từ hằng ngày `02:00` → hằng tuần và nâng `revoked-audit-retention-days` từ 7 → 7–14 ngày.<br>• *Nghiên cứu 3 (Đồng bộ đa tab không F5 & không polling):* Đề xuất thiết kế `BroadcastChannel` API (fallback `storage` event — **chỉ phát tín hiệu sự kiện `LOGOUT`/`SESSION_CHANGED`, tuyệt đối không ghi token hay PII vào `localStorage`**). |

### 3.2 Nhánh `refactor/user-branch-sync` — **Anh Giang (`giangdt`)**

| # | Đầu việc cụ thể | Chi tiết triển khai & Tham chiếu Phase 1 |
| :-: | :--- | :--- |
| 1 | **[Bắt buộc — P0 Bảo mật] Đồng bộ `user_sessions` & xóa `@Deprecated`** | Thay toàn bộ 3 chỗ `user.setCurrentSessionId(null)` trong `UserServiceImpl` (`updateUser`, `changeUserStatus`, `resetPassword`) bằng `userRepository.findByIdForUpdate(userId)` + `userSessionService.revokeAllByUserId(userId)` *(tên mới chốt ở Phase 1 C6)* → khóa tài khoản là đá văng mọi thiết bị ngay lập tức! |
| 2 | **Áp 4 luật `@Transactional` & rà `flush()` trên User & Branch** | Áp [Phase 1 — Mục 3.2.2](./2026-12-17-common-foundation-and-refactor-spec.md#322-quy-chuẩn-transactional-rà-flush--cấu-hình-applicationyaml-đồng-bộ-với-java_spring_code_conventionsmd--mục-7): bỏ toàn bộ `rollbackFor = Exception.class` dư thừa trên `UserServiceImpl` & `BranchServiceImpl`; **tách `passwordEncoder.encode()` (`BCrypt`) ra ngoài `@Transactional`** bằng `TransactionTemplate` (L180, L403, L435 ở `UserServiceImpl`); kiểm chứng các chỗ `saveAndFlush`/`flush` (L302, L308 `UserServiceImpl`; L180 `BranchServiceImpl`). |
| 3 | **Áp `BaseAuditEntity` / `BaseVersionedEntity` & `requireVersionMatch` (`409`)** | Theo [Phase 1 — Mục 3.2.1](./2026-12-17-common-foundation-and-refactor-spec.md#321-thiết-kế-chi-tiết-chuỗi-2-lớp-cha-entity-commonentity): `User`, `Branch` → `extends BaseVersionedEntity` (riêng `Branch` khai báo tường minh `tenantId` khóa `nullable = false, updatable = false`); `Role` → `extends BaseAuditEntity` (bỏ cột & `@PrePersist`/`@PreUpdate` lặp, pass `ddl-auto: validate`). Thay check version thủ công (trả sai `500`/`400`) bằng `user.requireVersionMatch(...)` / `branch.requireVersionMatch(...)`. |
| 4 | **Áp `SearchKeywordUtils` + `SpecificationUtils` (bỏ lặp `countQuery`)** | Theo [Phase 1 — Mục 3.2.3](./2026-12-17-common-foundation-and-refactor-spec.md#323-quy-chuẩn-tìm-kiếm-động-specificationt--chiến-lược-tách-2-bước-bỏ-lặp-countquery-đồng-bộ-với-java_spring_code_conventionsmd--mục-62): áp `SearchKeywordUtils` (`ESCAPE '!'`) toàn bộ User & Branch; chuyển `BranchRepository.findBranchesWithFilters` sang **tách 2 bước** (`JpaSpecificationExecutor<Branch>` + `SpecificationUtils` phân trang + 1 câu `GROUP BY ... WHERE branch_id IN (:pageIds)` đếm `vehicleCount`) để bỏ hẳn `nativeQuery` + lặp `countQuery` *(giữ JPQL + `SearchKeywordUtils` cho `UserRepository.getUserWithFilters`)*. |
| 5 | **Áp `PermissionConstant`, `ValidationPattern`, `TenantContext.requireTenantId()` & chuẩn thư mục** | Dời `UserServiceImpl` và `BranchServiceImpl` vào đúng `service/impl/`; gom `@RequestMapping("/api/v1/...")` lên cấp class ở `UserController`, `SuperAdminUserController`, `BranchController`; thay chuỗi cứng quyền bằng `PermissionConstant` (cú pháp SpEL `"hasAuthority('" + PermissionConstant.XXX + "')"` — tham chiếu C5); thay regex SĐT/email trên DTO bằng `ValidationPattern`; thay `if (tenantId == null)` bằng `TenantContext.requireTenantId()`. |
| 6 | **Chuẩn hóa phân trang `PageResponse.from(page)`** | Chuyển `UserController`, `SuperAdminUserController`, `BranchController` từ trả `Page<T>` thô sang `PageResponse.from(page)` *(phối hợp Hiếu xóa 3 đoạn chuyển đổi lặp trên FE — tham chiếu C8)*. |
| 7 | **[Kiểm tra & Dọn lặp nội bộ User / Branch]** | • Rà ranh giới `SuperAdminUserController` vs `UserController` (`ACCOUNT_MANAGE`), chuẩn hóa `toLowerCase()` cho email ở `spAdCreateUser`.<br>• Gom lặp nội bộ: `buildUserDetailResponse`, `validateAndAssignBranches`, `findModifiableUserOrThrow` (`UserServiceImpl`); `toResponse`, `findBranchOrThrow` (trả đúng `404` & thêm message rõ khi vượt quota trên `BranchServiceImpl`).<br>• Dọn nhỏ: sửa khoảng trắng các method `void`, bỏ `@Valid` thừa trên `@PathVariable UUID`, bỏ hàm Repo thiếu `tenantId` (`RoleRepository.findByCode`, `UserBranchRepository.findByUserIdAndBranchId`). |

### 3.3 Nhánh `refactor/tenant-cleanup` — **Huy (`huynq7`)**

| # | Đầu việc cụ thể | Chi tiết triển khai & Tham chiếu Phase 1 |
| :-: | :--- | :--- |
| 1 | **Áp 4 luật `@Transactional` & dọn `flush()` trên Tenant** | Áp [Phase 1 — Mục 3.2.2](./2026-12-17-common-foundation-and-refactor-spec.md#322-quy-chuẩn-transactional-rà-flush--cấu-hình-applicationyaml-đồng-bộ-với-java_spring_code_conventionsmd--mục-7): thống nhất `@Transactional` trên `TenantServiceImpl` & `TenantConfigServiceImpl`; giữ lại `flush()` thực sự cần đọc `updatedAt`/`version` mới (L138, L207, L221 `TenantServiceImpl`; L42 `TenantConfigServiceImpl`) và gỡ + viết test kiểm chứng các `flush()` thừa (L246, L266 trước `getTenantDetail`). |
| 2 | **Áp `BaseAuditEntity` / `BaseVersionedEntity` & `requireVersionMatch` (`409`)** | Theo [Phase 1 — Mục 3.2.1](./2026-12-17-common-foundation-and-refactor-spec.md#321-thiết-kế-chi-tiết-chuỗi-2-lớp-cha-entity-commonentity): `Tenant` → `extends BaseAuditEntity` (bỏ `@PrePersist`/`@PreUpdate` lặp); `TenantConfig` → `extends BaseVersionedEntity` (giữ `version = null` mặc định, pass `ddl-auto: validate`); thay check version thủ công ở `TenantConfigServiceImpl` bằng `config.requireVersionMatch(request.getVersion(), ErrorCode.TENANT_CONFIG_STALE)`. |
| 3 | **Áp `SpecificationUtils` + `SearchKeywordUtils` trên `TenantRepository`** | Theo [Phase 1 — Mục 3.2.3](./2026-12-17-common-foundation-and-refactor-spec.md#323-quy-chuẩn-tìm-kiếm-động-specificationt--chiến-lược-tách-2-bước-bỏ-lặp-countquery-đồng-bộ-với-java_spring_code_conventionsmd--mục-62): chuyển `TenantRepository.searchTenants` sang `JpaSpecificationExecutor<Tenant>` + `SpecificationUtils` (bỏ hẳn `@Query` tay, trị dứt điểm `%`/`_`/`!`, làm ví dụ mẫu chuẩn `Specification` cho cả nhóm). |
| 4 | **Áp `PermissionConstant`, `RoleConstant`, `TenantContext.requireTenantId()` & Refactor `TenantController`** | Cập nhật `DefaultRole` (trong `tenant/constant/`) dùng `PermissionConstant` & `RoleConstant` (kèm test khẳng định khớp 100% `SystemPermission` — tham chiếu [Phase 1 — Mục 3.2.4](./2026-12-17-common-foundation-and-refactor-spec.md#324-quy-chuẩn-quản-lý--tự-động-đồng-bộ-danh-mục-quyền-permissionsyncrunner--đồng-bộ-với-java_spring_code_conventionsmd--mục-10)); đưa `@PreAuthorize("hasRole('SUPER_ADMIN')")` lặp 7 lần lên cấp class ở `TenantController`; thay `if (tenantId == null)` bằng `TenantContext.requireTenantId()`. |
| 5 | **[Vá lỗi Concurrency R7] Khóa dòng `Tenant` ở `removeTenantAdmin`** | Dùng `findByIdForUpdate` trên `Tenant` để chặn tình huống 2 Super Admin cùng gỡ 2 chủ khác nhau khiến nhà xe còn 0 chủ. |

### 3.4 Chốt cuối Phase 2 — **Cả ba người** *(trước khi mở khóa Booking)*

| # | Đầu việc cụ thể | Người phụ trách |
| :-: | :--- | :---: |
| 1 | **Kiểm thử chéo Cô lập Tenant (IDOR Audit toàn hệ thống):** Tenant A gửi ID tài nguyên của Tenant B trên toàn bộ API `User`, `Branch`, `TenantConfig`, `Sessions` (cả JPQL, `Specification` lẫn Native SQL); kiểm chứng `SUPER_ADMIN` hoạt động bình thường & kiểm chứng không rò rỉ ngữ cảnh trên HikariCP *(kiểm chứng thực tế hạ tầng RLS từ Phase 1 C1)*. | **Huy** *(dẫn dắt)* + **Hiếu, Anh Giang** |
| 2 | **Xanh Build & Test 100% toàn dự án:** Backend (`.\mvnw.cmd test` với DB role non-superuser + `ddl-auto: validate`) và Frontend (`ng build` + `ng test --watch=false`). | **Cả ba người** |
| 3 | **Buổi Chia Sẻ #2 & Nghiệm thu Mở Booking:** Hiếu báo cáo 3 chủ đề nghiên cứu, Huy báo cáo kết quả IDOR Audit → Merge 3 nhánh `refactor/*` vào `main` → **Chính thức mở khóa Booking!** | **Cả ba người** |

### 3.5 Những thứ CỐ TÌNH KHÔNG gom chung (Giữ code trong sáng)
- **Không viết `BaseCrudService<T, ID>`:** Nghiệp vụ tạo/sửa của Tenant, User, Branch khác nhau hoàn toàn.
- **Không ép 1 lớp Mapper chung toàn hệ thống:** Mỗi Service tự giữ hàm `private static toResponse(...)` tường minh để dễ đọc, dễ debug và tự do che mờ dữ liệu nhạy cảm sau này.

---

## 4. Ma trận Kiểm đếm Đủ 23/23 Đầu việc từ Biên bản [07-12-2026.md](../../meeting-note/07-12-2026.md) (Tổng hợp Phase 1 + Phase 2)

| STT | Nhóm / Người | Đầu việc trong biên bản 07-12 | Loại | Thực hiện tại | Ghi chú / Phụ thuộc |
| :-: | :--- | :--- | :---: | :---: | :--- |
| 1 | **Hiếu** | Đổi tên `SessionManagerService` & `DatabaseSessionManagerImpl` | Refactor | [Phase 1 (C6)](./2026-12-17-common-foundation-and-refactor-spec.md#32-chi-tiết-9-hạng-mục-trong-gói-đồ-nghề-chung-phase-1-2112--31122026) | Hoàn tất Phase 1 để gỡ chặn Anh Giang ở Mục #13 |
| 2 | **Hiếu** | Đảm bảo thu hồi phiên cũ & tạo phiên mới cùng thành công / cùng hoàn tác | Bắt buộc | [Phase 1 (C6)](./2026-12-17-common-foundation-and-refactor-spec.md#32-chi-tiết-9-hạng-mục-trong-gói-đồ-nghề-chung-phase-1-2112--31122026) | Hoàn tất Phase 1 (có test rollback) |
| 3 | **Hiếu** | Rà phép tính `cutoff` khi hạ 8→5 & lý do có thể xuất hiện 6 bản ghi | Kiểm tra | [Phase 1 (C6)](./2026-12-17-common-foundation-and-refactor-spec.md#32-chi-tiết-9-hạng-mục-trong-gói-đồ-nghề-chung-phase-1-2112--31122026) | Hoàn tất Phase 1 |
| 4 | **Hiếu** | Rà lỗi `401` xen kẽ khi token hết hạn nhanh & đối chiếu tiền tố `/auth` | Kiểm tra | [Phase 1 (C8)](./2026-12-17-common-foundation-and-refactor-spec.md#32-chi-tiết-9-hạng-mục-trong-gói-đồ-nghề-chung-phase-1-2112--31122026) & **Phase 2 (3.1 #4)** | Tiền tố `/auth` đã đối chiếu khớp 100% ở Phase 1; debug `401` ở Phase 2 |
| 5 | **Hiếu** | Xử lý lại việc lưu form khi phiên bị thu hồi (không lưu PII vào `localStorage`) | Bắt buộc | **Phase 2 (3.1 #5)** | Giữ form trên RAM + đồng bộ Auth spec |
| 6 | **Hiếu** | Cảnh báo trước khi tải lại trang bằng F5 nếu form có dữ liệu chưa lưu | Bắt buộc | **Phase 2 (3.1 #6)** | Đi cùng Mục #5 (`beforeunload` + `CanDeactivate`) |
| 7 | **Hiếu** | Nghiên cứu đồng bộ đăng nhập/đăng xuất giữa các tab không F5, không polling | Nghiên cứu | **Phase 2 (3.1 #8)** | Ra báo cáo/ADR (code đầy đủ sau Booking) |
| 8 | **Hiếu** | Nghiên cứu index `user_sessions` & đánh giá Redis | Nghiên cứu | **Phase 2 (3.1 #8)** | Ra báo cáo `EXPLAIN ANALYZE` + ADR |
| 9 | **Hiếu** | Nghiên cứu Cronjob 02:00 hằng ngày / 7 ngày → cân nhắc hằng tuần & giữ 1–2 tuần | Nghiên cứu | **Phase 2 (3.1 #8)** | Ra đề xuất cấu hình trong báo cáo |
| 10 | **Hiếu** | Gắn phiên bản cho từng bản build FE & thông báo tải lại khi có bản mới | Bổ sung | **Backlog** | Tách sau khi mở lại Booking |
| 11 | **Anh Giang** | Rà soát tìm kiếm user với `null`, rỗng, `!`, `%`, `_` trước khi chốt `LIKE`/`ESCAPE` | Kiểm tra | [Phase 1 (C4)](./2026-12-17-common-foundation-and-refactor-spec.md#32-chi-tiết-9-hạng-mục-trong-gói-đồ-nghề-chung-phase-1-2112--31122026) | Đầu vào bắt buộc cho Mục #22 |
| 12 | **Huy & Anh Giang** | Thay chuỗi quyền viết trực tiếp (`ACCOUNT_MANAGE`, `BRANCH_MANAGE`) bằng hằng số *(kèm `SystemPermission` + `PermissionSyncRunner`)* | Refactor | [Phase 1 (C5)](./2026-12-17-common-foundation-and-refactor-spec.md#32-chi-tiết-9-hạng-mục-trong-gói-đồ-nghề-chung-phase-1-2112--31122026) & **Phase 2 (3.2 #5, 3.3 #4)** | Huy tạo Phase 1; Anh Giang áp User/Branch & Huy áp `DefaultRole` ở Phase 2 |
| 13 | **Anh Giang** | Đồng bộ với `user_sessions` & loại bỏ lời gọi `@Deprecated` của 1 phiên cũ | Bắt buộc | **Phase 2 (3.2 #1)** | Phụ thuộc Mục #1 đã merge ở Phase 1 |
| 14 | **Anh Giang** | Rà lại ranh giới API Super Admin vs API cấp tenant dùng `ACCOUNT_MANAGE` | Kiểm tra | **Phase 2 (3.2 #7)** | Độc lập trên nhánh User/Branch |
| 15 | **Anh Giang** | Sửa khoảng trắng ở các method `void` trong module User và Branch | Chỉnh sửa | **Phase 2 (3.2 #7)** | Làm gọn cùng đợt refactor User/Branch |
| 16 | **Huy** | Rà soát các lệnh `flush()` dùng lấy `updated_at` & xác định chỗ thực sự cần | Kiểm tra | [Phase 1 (C2)](./2026-12-17-common-foundation-and-refactor-spec.md#32-chi-tiết-9-hạng-mục-trong-gói-đồ-nghề-chung-phase-1-2112--31122026) & **Phase 2 (3.3 #1)** | Rà danh sách Phase 1; dọn code + test ở Phase 2 |
| 17 | **Huy** | Đưa `@PreAuthorize` giống nhau lên cấp class trong `TenantController` | Refactor | **Phase 2 (3.3 #4)** | Độc lập trên nhánh Tenant |
| 18 | **Chung** | Triển khai cơ chế cô lập dữ liệu theo `tenant_id` *(chốt PostgreSQL RLS)* | Bắt buộc | [Phase 1 (C1)](./2026-12-17-common-foundation-and-refactor-spec.md#32-chi-tiết-9-hạng-mục-trong-gói-đồ-nghề-chung-phase-1-2112--31122026) & **Phase 2 (3.4 #1)** | Huy dựng khung RLS Phase 1; cả 3 test chéo IDOR Phase 2 |
| 19 | **Chung** | Thống nhất cách bố trí interface & service giữa các module (`service/impl/`) | Chuẩn hóa | [Phase 1 (C8)](./2026-12-17-common-foundation-and-refactor-spec.md#32-chi-tiết-9-hạng-mục-trong-gói-đồ-nghề-chung-phase-1-2112--31122026) & **Phase 2 (3.2 #5)** | Hiếu chốt chuẩn Phase 1; Anh Giang dời file Phase 2 |
| 20 | **Chung** | Đưa `checkVer`/`checkVersion` vào dùng chung; rà CRUD & mapping lặp | Refactor | [Phase 1 (C3, C9)](./2026-12-17-common-foundation-and-refactor-spec.md#32-chi-tiết-9-hạng-mục-trong-gói-đồ-nghề-chung-phase-1-2112--31122026) & **Phase 2 (3.2 #3, 3.3 #2)** | Anh Giang tạo `BaseVersionedEntity.requireVersionMatch(...)` Phase 1; cả 3 áp Phase 2 |
| 21 | **Chung** | Thống nhất ranh giới `@Transactional`, `readOnly`, `rollbackFor` và `flush()` | Chuẩn hóa | [Phase 1 (C2)](./2026-12-17-common-foundation-and-refactor-spec.md#32-chi-tiết-9-hạng-mục-trong-gói-đồ-nghề-chung-phase-1-2112--31122026) & **Phase 2 (3.1 #1, 3.2 #2, 3.3 #1)** | Đã chốt 4 thiết luật vào Conventions; cả 3 áp đồng loạt ở Phase 2 |
| 22 | **Chung** | Thống nhất quy ước tìm kiếm `LIKE` & ký tự đặc biệt *(mở rộng `SpecificationUtils`)* | Chuẩn hóa | [Phase 1 (C4)](./2026-12-17-common-foundation-and-refactor-spec.md#32-chi-tiết-9-hạng-mục-trong-gói-đồ-nghề-chung-phase-1-2112--31122026) & **Phase 2 (3.2 #4, 3.3 #3)** | Anh Giang tạo Phase 1; cả 3 áp Phase 2 |
| 23 | **Chung** | Hoàn thiện quản lý role & permission động (Super Admin + Tenant) | Bổ sung | **Backlog** | Tách spec riêng sau khi mở lại Booking |

---

## 5. Lịch Ôn Kiến Thức Gắn Sát Phase 2

*(Phần ôn Java Core, `MappedSuperclass`, `Exception` hierarchy, `ApplicationRunner`, PostgreSQL RLS nền tảng xem ở [Phase 1 — Mục 6](./2026-12-17-common-foundation-and-refactor-spec.md#6-lịch-ôn-kiến-thức-phase-1)).*

| Chủ đề ôn trong Phase 2 | Thực hành trực tiếp tại | Từ khóa tra cứu gợi ý |
| :--- | :--- | :--- |
| **Spring Web & Security:** `@PreAuthorize` cấp class, SpEL constants, ranh giới Super Admin vs Tenant | Gom `@PreAuthorize` ở `TenantController`; áp `PermissionConstant` ở `UserController`/`BranchController`; rà `SuperAdminUserController` | `"Spring Security PreAuthorize class level SpEL constants"` |
| **Transaction & Hibernate thực chiến:** `TransactionTemplate` tách `BCrypt`, `flush()` có kiểm soát, `Specification<T>` tách 2 bước | Tách `BCrypt` khỏi `@Transactional` ở `UserServiceImpl`; gỡ `flush()` thừa ở `TenantServiceImpl`; áp `Specification<T>` cho `Tenant` & `Branch` | `"Spring TransactionTemplate programmatic transaction"`, `"Spring Data JPA 4 Specification unrestricted allOf"` |
| **Dữ liệu, Vận hành & Trình duyệt:** `EXPLAIN ANALYZE`, Cron/Retention, Browser Storage & Đa tab, IDOR Audit | Nghiên cứu index `user_sessions` (câu `DELETE ... OR ...`); bỏ PII khỏi `localStorage` + `beforeunload`/`CanDeactivate`; `BroadcastChannel`; test chéo IDOR | `"PostgreSQL EXPLAIN ANALYZE OR condition index"`, `"Angular CanDeactivate guard beforeunload"`, `"MDN BroadcastChannel API cross tab logout"` |

---

## 6. Tiêu chí Nghiệm thu Mở khóa Booking (Definition of Done) & Quản trị Rủi ro Phase 2

### 6.1 6 Chốt chặn Bắt buộc cuối Phase 2
- [ ] **Cô lập Tenant hoạt động thật:** Test chéo IDOR (Tenant A truyền ID của Tenant B) trên toàn bộ API `User`, `Branch`, `TenantConfig`, `Sessions` (cả JPQL, `Specification` lẫn Native Query) đều bị chặn; `SUPER_ADMIN` vẫn truy cập bình thường; không rò rỉ ngữ cảnh giữa các connection HikariCP.
- [ ] **Không còn cơ chế Single Session `@Deprecated`:** Khóa tài khoản hoặc đặt lại mật khẩu nhân viên ở `UserServiceImpl` lập tức thu hồi toàn bộ phiên trên `user_sessions`, thiết bị cũ nhận `401 AUTH_SESSION_REVOKED`.
- [ ] **An toàn dữ liệu Frontend & Auth:** Không lưu dữ liệu nhạy cảm khách hàng/booking trong `localStorage`; cảnh báo F5 hoạt động với form đang nhập dở; đã giải quyết triệt để lỗi `401` xen kẽ.
- [ ] **Đồng nhất chuẩn toàn dự án:** 100% module dùng `service/impl/`, `@RequestMapping` cấp class, chuỗi kế thừa 2 tầng `BaseAuditEntity` → `BaseVersionedEntity` (`requireVersionMatch` trả `409`) pass `ddl-auto: validate`, `PageResponse<T>` (đã dọn code chuyển đổi lặp ở Frontend), `SearchKeywordUtils` + `SpecificationUtils` (bỏ lặp `countQuery` trên `Tenant`/`Branch`), `PermissionConstant` + `SystemPermission` + `PermissionSyncRunner`, `TenantContext.requireTenantId()`, và 4 luật `@Transactional`/`flush()`.
- [ ] **Xanh Build & Test 100%:** Backend (`.\mvnw.cmd test` với DB role non-superuser) và Frontend (`ng build` + `ng test --watch=false`) pass toàn bộ, không có lỗi hồi quy.
- [ ] **Sẵn sàng báo cáo buổi review:** Đủ 3 báo cáo nghiên cứu ngắn (Index/Redis, Cronjob, Sync đa tab) và đã chốt danh sách Backlog Phase tiếp theo (Dynamic RBAC, Build Version FE).

### 6.2 Rủi ro chính trong Phase 2 & Cách phòng ngừa

| Rủi ro | Ảnh hưởng | Cách xử lý chủ động |
| :--- | :---: | :--- |
| **Đổi `Page<T>` → `PageResponse<T>` làm vỡ Frontend** của User/Branch/SuperAdmin | Lỗi màn hình danh sách lúc chạy thử | Anh Giang & Hiếu phối hợp cập nhật đồng bộ 3 file Service Frontend (`branch.service.ts`, `tenant-user.service.ts`, `super-admin-user.service.ts`) và chạy test ghép cùng lượt trước khi merge. |
| **Áp 2 lớp `BaseAuditEntity` / `BaseVersionedEntity` vướng `@Builder` hoặc `ddl-auto: validate`** | Lỗi biên dịch Unit Test dựng entity hoặc lệch cột lúc start app | Dùng `@SuperBuilder` cho Entity cần build kèm trường lớp cha; giữ `version` mặc định `null`; chạy `.\mvnw.cmd test` kèm DB thật (boot test) ngay sau khi chuyển từng Entity. |
| **Tách `BCrypt` khỏi `@Transactional` hoặc tách 2 bước `Branch` phát sinh lỗi biên** | Lỗi rollback không trọn vẹn hoặc trang rỗng bị `IN ()` lỗi SQL | Dùng `TransactionTemplate` cho đúng đoạn ghi DB; ở bước 2 của `Branch` luôn chặn Guard Clause nếu danh sách `pageBranchIds.isEmpty()` thì trả về `Map.of()` ngay (không chạy `WHERE branch_id IN ()`). |
| **IDOR Audit phát hiện truy vấn cũ chưa qua RLS hoặc thiếu `bypass_rls` cho `SUPER_ADMIN`** | Chặn nhầm Super Admin hoặc lộ dữ liệu giữa 2 nhà xe | Chạy kịch bản IDOR Audit sớm ngay khi từng nhánh `refactor/*` sẵn sàng (không đợi phút chót) để Huy kịp tinh chỉnh policy RLS trước Buổi Chia Sẻ #2. |
