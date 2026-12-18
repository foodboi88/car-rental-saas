# Đặc tả Lộ trình 2 Tuần: Xây dựng Tầng Dùng Chung (`common`), Tối ưu & Refactor Toàn Dự án

> **Dự án:** Car Rental SaaS (Java 17 / Spring Boot 4.0.7 / PostgreSQL / Angular 21)  
> **Ngày lập:** 17/12/2026  
> **Nguồn đầu vào:** Biên bản họp [07-12-2026.md](../../meeting-note/07-12-2026.md) & Rà soát mã nguồn thực tế trên nhánh `integration/2026-12`  
> **Phạm vi nhân sự:** Toàn nhóm 3 thành viên — **Hiếu** (Auth, Frontend, Cron Job), **Anh Giang** (User, Branch), **Huy** (Tenant & Hạ tầng dùng chung)  
> **Khung thời gian:** **2 tuần part-time** (~2–3 giờ/ngày/người, tương đương ~20–30 giờ/người), có **2 buổi chia sẻ & đồng bộ kiến thức** giữa nhóm  
> **Mục tiêu tối thượng:** Làm sạch nền móng, vá dứt điểm lỗi bảo mật/dữ liệu và thống nhất quy chuẩn dùng chung để **mở khóa triển khai module Booking** an toàn.

---

## 1. Bối cảnh, Phạm vi & Ranh giới "Đủ điều kiện mở lại Booking"

Theo kết luận cuộc họp ngày 07/12/2026 với anh Tuấn Anh:
- **Tạm dừng triển khai Booking** cho đến khi nhóm hoàn tất tối ưu, đưa logic lặp vào tầng dùng chung, khóa chặt cô lập dữ liệu theo `tenant_id` và chuẩn hóa kiểm tra `version`.
- Người cập nhật phần dùng chung bắt buộc **trao đổi & giải thích rõ cách dùng** để cả nhóm đồng bộ, tránh cảnh 1 người viết nhưng 2 người kia dùng sai hoặc viết lại kiểu khác.

### 1.1 Trong phạm vi 2 tuần này (Bắt buộc hoàn thành để mở Booking)
1. **100% việc Bắt buộc, Kiểm tra, Chuẩn hóa và Refactor** trong biên bản [07-12-2026.md](../../meeting-note/07-12-2026.md).
2. **Xây dựng Gói đồ nghề dùng chung (`chore/common-foundation`)** ở Tuần 1 để triệt tiêu các đoạn code bị lặp xuyên suốt nhiều module (kèm vá các lỗi trả sai HTTP `500`/`400` thay vì `409`/`400`).
3. **Dọn lặp nội bộ & tiện tay tối ưu** trong từng module ở Tuần 2 (rút gọn code copy-paste dài hàng trăm dòng, vá lỗi ngầm phát hiện trong codebase).
4. **3 Báo cáo Nghiên cứu ngắn (kèm đánh giá kỹ thuật / POC nhỏ):**
   - Kiểm tra Index `user_sessions` bằng `EXPLAIN ANALYZE` & đánh giá thời điểm cần dùng Redis.
   - Đánh giá lịch chạy Cronjob dọn phiên (hằng tuần + giữ lịch sử 1–2 tuần).
   - Phương án đồng bộ đăng nhập/đăng xuất giữa các tab mà không phải bấm F5 và không gọi API thăm dò liên tục (`BroadcastChannel` / `storage` event).

### 1.2 Tách sang Backlog ngay sau khi mở Booking (Không ôm vào 2 tuần này)
- **Hoàn thiện quản lý Role & Permission động (Dynamic RBAC):** Super Admin quản lý quyền mặc định; từng Tenant tự quản lý role/quyền tùy chỉnh (là một module lớn, sẽ brainstorming đặc tả riêng).
- **Gắn phiên bản bản build Frontend** và hiện thông báo tải lại trang khi có bản deploy mới.
- **Triển khai thực tế Redis** và **Triển khai đầy đủ Đồng bộ đa tab** *(thực hiện sau khi nhóm duyệt kết quả báo cáo nghiên cứu cuối Tuần 2)*.
- **Tùy chọn nâng cao (chỉ làm nếu cuối Tuần 2 còn dư quỹ thời gian):**
  - Gộp 5 câu SQL kiểm tra quyền trong `CustomUserDetailsServiceImpl` thành truy vấn `JOIN`.
  - Bổ sung 2 cột truy vết tác giả (`created_by`, `updated_by`) + `@EnableJpaAuditing` / `AuditorAware<UUID>` vào `BaseAuditEntity` khi có yêu cầu kiểm toán chi tiết theo người thao tác.

---

## 2. Chiến lược Git Branching & Nhịp Đồng Bộ Nhóm

Để tránh tình trạng 2 nhánh `main` và `common` chạy song song gây phình diff và xung đột Git khi mở Pull Request, nhóm áp dụng luồng **2 Chặng nối tiếp từ `main`**:

```mermaid
flowchart LR
    INT["integration/2026-12"] -->|"Ngay 0: Merge chot moc"| M0["main (Baseline v1)"]
    M0 --> COM["chore/common-foundation"]
    COM --> C1["Huy: Co lap Tenant + Chuan TX/flush + application.yaml"]
    COM --> C2["Anh Giang: BaseEntity 3 tang (check version 409) + Search/SpecUtils + PermissionConstant + Exception"]
    COM --> C3["Hieu: Doi ten SessionService + Audit cutoff/atomicity + TenantContext/Utils"]
    C1 & C2 & C3 --> SYNC1["Ngay 5: Buoi chia se #1 (Demo cach dung) -> Merge vao main"]
    SYNC1 --> M1["main (Da co du bo common xanh test)"]
    M1 --> R1["refactor/auth-fe-hardening (Hieu)"]
    M1 --> R2["refactor/user-branch-sync (Anh Giang)"]
    M1 --> R3["refactor/tenant-cleanup (Huy)"]
    R1 & R2 & R3 --> SYNC2["Ngay 10: Test cheo IDOR + Buoi chia se #2 -> Merge vao main -> Mo Booking"]
```

### Quy tắc Git bắt buộc (đồng bộ với [22-10-2026.md](../../meeting-note/22-10-2026.md))
- **Tên nhánh thuần theo chức năng**, tuyệt đối không đặt tên cá nhân vào tên nhánh (dùng `chore/common-foundation`, `refactor/auth-fe-hardening`, `refactor/user-branch-sync`, `refactor/tenant-cleanup`).
- Trong Tuần 1, 3 thành viên có thể tách nhánh con từ `chore/common-foundation` (ví dụ `chore/common-tenant-isolation`, `chore/common-version-and-like`, `chore/common-session-and-utils`) rồi merge về `chore/common-foundation`.
- **Chốt cổng Ngày 5:** Chỉ merge `chore/common-foundation` vào `main` sau khi cả 3 đã chạy xanh test và trình bày xong cách dùng trong **Buổi chia sẻ #1**. Đầu Ngày 6, cả 3 mới tách nhánh refactor của Tuần 2 từ `main` mới nhất.

---

## 3. Thiết kế Tuần 1: Gói Đồ Nghề Dùng Chung (`chore/common-foundation`)

> **🏠 Ẩn dụ đời sống:** Trước khi 3 thợ cùng vào sửa 3 căn phòng (Auth, User/Branch, Tenant), cả nhóm thống nhất trước hệ thống điện nước chung, kích thước gạch và bộ dụng cụ dùng chung để không phải đục tường làm lại 2 lần.

### 3.1 Nguyên tắc phân loại đồ nghề chuẩn Java/Spring (Né bẫy Over-Engineering)

Theo [JAVA_SPRING_CODE_CONVENTIONS.md](../../tutorials/JAVA_SPRING_CODE_CONVENTIONS.md), dự án **cấm tạo Generic `BaseCrudService<T, ID>` ảo ma** vì che mất luồng SQL và nghiệp vụ riêng của từng bảng. Thay vào đó, toàn bộ phần lặp xuyên suốt nhiều module (**Nhóm 1**) được tách tường minh thành **4 loại**:

1. **Hạ tầng Bảo mật & Ngữ cảnh (`security/`):** Spring Bean / Interceptor / Context quản lý cô lập dữ liệu và đọc ngữ cảnh request.
2. **Lớp cha Entity dùng chung (`common/entity/` — `@MappedSuperclass`):** Gom các cột kỹ thuật lặp lại ở hầu hết bảng (`createdAt`/`updatedAt`, `@Version`, `tenantId`) bằng kế thừa `extends` chuẩn Java Core. Khác với `BaseCrudService`, `@MappedSuperclass` không giấu logic nghiệp vụ hay truy vấn SQL mà chỉ chuẩn hóa cấu trúc dữ liệu và bảo vệ toàn vẹn ở tầng Entity.
3. **Tiện ích thuần không giữ trạng thái (`common/util/` — `final class`, `private constructor`, hàm `static`):**
   - *Bản chất Java Core:* Giống `Math.max()` hay `ApiResponse.success()`, hàm `static` không dùng biến toàn cục nên **an toàn đa luồng 100%** (Thread-safe), không làm phình constructor DI của các Service nghiệp vụ, viết Unit Test không cần mock.
4. **Hằng số, Vỏ Response & Bắt lỗi tập trung (`common/constant/`, `common/dto/`, `common/exception/`):** Dùng 1 nơi, sửa 1 chỗ, ăn toàn dự án.

### 3.2 Chi tiết 9 hạng mục trong Gói Đồ Nghề Chung (Tuần 1)

| # | Thành phần & Vị trí dự kiến | Vấn đề hiện tại trong codebase | Thiết kế dùng chung & Ghi chú kỹ thuật | Người phụ trách |
| :-: | :--- | :--- | :--- | :---: |
| **C1** | **Cô lập dữ liệu theo `tenant_id`**<br>`security/` + cấu hình DB/Hibernate | Mọi query phải tự gắn `WHERE tenant_id = :tenantId` bằng tay → rất dễ bỏ sót gây lộ dữ liệu chéo giữa 2 nhà xe (IDOR), đặc biệt khi sắp viết Booking. | **Đánh giá nhanh (Ngày 1–2) → Dựng khung (Ngày 3–5):** So sánh **PostgreSQL RLS** (`SET LOCAL app.current_tenant`) vs **Hibernate `@Filter`**. <br>⚠️ *Lưu ý sống còn:* `BranchRepository` và `UserRepository` đang có nhiều `nativeQuery = true`. **Hibernate `@Filter` KHÔNG áp dụng được cho Native SQL**, chỉ có **PostgreSQL RLS** mới chặn được cả JPQL lẫn Native SQL. Bắt buộc hỗ trợ bypass cho `SUPER_ADMIN` và dùng `SET LOCAL` để tự hủy khi kết thúc Transaction trên HikariCP. | **Huy** *(chính)*<br>Nhóm review |
| **C2** | **Chuẩn hóa Transaction, `flush()` & `application.yaml`**<br>`application.yaml` + [JAVA_SPRING_CODE_CONVENTIONS.md](../../tutorials/JAVA_SPRING_CODE_CONVENTIONS.md) | 3 module đặt `@Transactional` khác nhau (`readOnly`, `rollbackFor = Exception.class`, `flush()`); `application.yaml` chưa tắt `open-in-view` (giữ Persistence Context sống tới hết HTTP request — dễ che giấu lỗi quên `@Transactional`, giữ entity trên RAM và **khiến HikariCP Connection bị giữ tới cuối request nếu có query chạy ngoài `@Transactional`**); đồng thời bật song song `show-sql: true` + `org.hibernate.SQL: DEBUG` làm in trùng log SQL 2 lần. | Huy rà toàn bộ các lệnh `flush()` ở `TenantServiceImpl` & `TenantConfigServiceImpl` (chỉ giữ nơi thực sự cần đọc giá trị DB/Hibernate sinh như `@UpdateTimestamp` trước khi map DTO). Áp dụng **4 luật `@Transactional` đã chốt** tại **Mục 3.2.2** (đã cập nhật vào Conventions). Đặt `spring.jpa.open-in-view: false` và giữ 1 kênh log SQL duy nhất trong `application.yaml`. | **Huy** |
| **C3** | **Bắt lỗi chung (`ErrorCode` & `GlobalExceptionHandler`)**<br>`common/exception/ErrorCode.java`, `GlobalExceptionHandler.java` | Hiện kiểm tra `@Version` ở 3 module trả 3 HTTP status khác nhau (`500`/`400`/`409`); `GlobalExceptionHandler` chưa bắt `ObjectOptimisticLockingFailureException` (2 người bấm Lưu cùng 1 mili-giây) và `MissingServletRequestParameterException` (quên truyền `@RequestParam` bắt buộc) nên đều rớt về lỗi **`500`**; chuỗi `"DATA_INTEGRITY_CONFLICT"` viết cứng ngoài `ErrorCode`. | Thêm mã lỗi chuẩn vào `ErrorCode` (gồm mã **`DATA_VERSION_CONFLICT` (`409`)** làm mặc định cho `BaseVersionedEntity.requireVersionMatch(...)` ở mục **C9**, và đưa `DATA_INTEGRITY_CONFLICT` vào enum). Bổ sung 2 `@ExceptionHandler` trong `GlobalExceptionHandler`: xung đột version Hibernate (`ObjectOptimisticLockingFailureException` / `OptimisticLockException`) → **`409 Conflict`**, và thiếu tham số URL (`MissingServletRequestParameterException` / `ConstraintViolationException`) → **`400 Bad Request`**. | **Anh Giang** |
| **C4** | **Kiểm chứng & Đóng gói `SearchKeywordUtils` + `SpecificationUtils`**<br>`common/util/SearchKeywordUtils.java`, `common/util/SpecificationUtils.java` | 3 module xử lý `%`/`_`/`!` theo 3 kiểu khác nhau (`User` escape `!`, `Branch` chỉ `trim()`, `Tenant` chưa escape); hàm `blankToNull` lặp lại; các câu `@Query` tìm kiếm nhiều tiêu chí dài ngoằng và phải copy-paste lặp lại toàn bộ mệnh đề `WHERE` trong `countQuery` (`UserRepository`, `BranchRepository`). | **Bước 1 (Kiểm tra):** Anh Giang test toàn bộ ca `null`, rỗng, toàn khoảng trắng, `!`, `%`, `_` trên truy vấn User.<br>**Bước 2 (`SearchKeywordUtils`):** Chốt 1 quy ước `ESCAPE '!'` thống nhất + `blankToNull()` + chuẩn hóa `trim().toLowerCase()`.<br>**Bước 3 (`SpecificationUtils`):** Đóng gói các mảnh lọc `Specification<T>` dùng chung (`equalIfPresent`, `containsIgnoreCaseAny` tự gọi `SearchKeywordUtils` + `ESCAPE '!'`) theo chuẩn Spring Data JPA 4.0 (`Specification.unrestricted()` + `allOf(...)`) để **bỏ lặp `countQuery`** và làm chuẩn lọc nhiều tiêu chí (chi tiết tại **Mục 3.2.3**). | **Anh Giang** |
| **C5** | **Hằng số quyền, Tự đồng bộ `permissions` DB & Regex validation**<br>`common/constant/PermissionConstant.java`, `SystemPermission.java`, `RoleConstant.java`, `ValidationPattern.java` & `security/config/PermissionSyncRunner.java` | Chuỗi quyền `'account:manage'`, `'branch:manage'` viết cứng ở Controller & `DefaultRole`; thiếu hằng số `STAFF`, `SALE` trong `RoleConstant`; danh mục quyền phải sửa tay 2 nơi (Code + SQL Flyway) dễ lệch và dễ xung đột version Flyway khi làm song song; regex SĐT viết lặp và lệch nhau giữa User (`9` số sau đầu số) và Branch (`8–10` số). | Áp dụng cơ chế **Single Source of Truth 3 mảnh ghép** (chi tiết tại **Mục 3.2.4**): `PermissionConstant` (`static final String` cho `@PreAuthorize`) + `SystemPermission` (`enum` đủ 4 cột `code`/`name`/`category`/`description` cho đúng 11 quyền hiện có) + `PermissionSyncRunner` (`ApplicationRunner` chạy `INSERT ... ON CONFLICT (code) DO UPDATE` lúc khởi động, có cờ tắt ở test slice không có DB). Bổ sung `STAFF`/`SALE` vào `RoleConstant` (chỉ dùng cho khởi tạo vai trò mặc định, không dùng trong `hasRole(...)` của API nghiệp vụ). Gom regex SĐT/email vào `ValidationPattern`. | **Anh Giang** |
| **C6** | **Đổi tên `SessionService` & Audit 2 lỗi lõi Session**<br>`auth/service/` & `auth/service/impl/` | Tên `SessionManagerService` / `DatabaseSessionManagerImpl` dùng từ `Manager` chưa phản ánh đúng chức năng; cần làm rõ tính nguyên tử (atomicity khi thu hồi phiên cũ + tạo mới) và phép tính `cutoff` khi hạ giới hạn 8→5 / vì sao có thể xuất hiện 6 bản ghi. | Đổi tên sang **`UserSessionService`** & **`DatabaseUserSessionServiceImpl`** *(hoặc tên tương đương cả nhóm chốt)* **ngay Tuần 1** để Anh Giang kéo về gọi ở Tuần 2 không phải sửa 2 lần. Kiểm chứng tính nguyên tử (đảm bảo tuân thủ 4 luật `@Transactional` ở Mục 3.2.2) + hành vi `nativeQuery` + dirty checking trong `createSessionWithLru`, viết test tái hiện và chứng minh rollback hoàn toàn nếu tạo phiên mới thất bại. | **Hiếu** |
| **C7** | **Mở rộng `TenantContext` & Gom hàm đọc Token/Header bị trùng**<br>`security/context/TenantContext.java`, `security/util/AuthTokenUtils.java`, `SecurityResponseWriter.java` | Đoạn `if (tenantId == null) throw ...` lặp **17 lần** ở 4 Service với 3 mã lỗi lệch nhau (`500`/`400`/`404`). Hai hàm `parseBearerToken()` và `parseUuidOrUnauthorized()` bị copy-paste y hệt giữa `JwtAuthenticationFilter` và `AuthServiceImpl`. Hai class `JwtAuthenticationEntryPoint` và `CustomAccessDeniedHandler` lặp 90% code ghi JSON. | Thêm `TenantContext.requireTenantId()` & `TenantContext.requireUserId()` (trả 1 mã lỗi chuẩn duy nhất). Tách `parseBearerToken` & `parseUuidOrUnauthorized` vào `AuthTokenUtils`. Tách helper ghi JSON lỗi filter thành `SecurityResponseWriter`. | **Hiếu** |
| **C8** | **Chốt Quy ước Cấu trúc Module, Phân trang `PageResponse<T>` & Tiền tố `/auth`**<br>`docs/tutorials/JAVA_SPRING_CODE_CONVENTIONS.md` | `UserServiceImpl` & `BranchServiceImpl` nằm ở `service/` còn `Auth`/`Tenant` nằm ở `service/impl/`. Ba API danh sách của User/SuperAdmin/Branch đang trả `Page<T>` thô thay vì `PageResponse<T>` có sẵn, làm **3 file Service ở Frontend phải copy-paste code chuyển đổi trang giống hệt nhau**. | Chốt chuẩn bắt buộc: mọi Implementation đặt trong `service/impl/`; mọi API phân trang trả `PageResponse.from(page)` (để Tuần 2 xóa luôn code lặp trên FE); đối chiếu quy ước tiền tố `/api/v1/auth/...` và cập nhật đầy đủ vào `JAVA_SPRING_CODE_CONVENTIONS.md`. | **Hiếu** |
| **C9** | **Chuỗi 3 lớp cha Entity dùng chung (`@MappedSuperclass`)**<br>`common/entity/BaseAuditEntity.java`, `BaseVersionedEntity.java`, `BaseTenantVersionedEntity.java` | Các Entity (`Tenant`, `Branch`, `User`, `TenantConfig`) lặp lại cột `createdAt`/`updatedAt`, gắn trùng cả `@CreationTimestamp`/`@UpdateTimestamp` lẫn `@PrePersist`/`@PreUpdate`, khởi tạo `@Version` không đồng nhất (`0L` vs `null`), và tự gắn `tenantId` thủ công không khóa `updatable = false`. | Thiết kế cây kế thừa 3 tầng gọn nhẹ (chi tiết tại **Mục 3.2.1** bên dưới) để chuẩn hóa timestamp, chống sửa đồng thời bằng `@Version` + kiểm tra version `409`, và khóa chặt + tự động điền `tenantId` cho mọi bảng nghiệp vụ hiện tại & tương lai (`Branch`, `Vehicle`, `Customer`, `Booking`). | **Anh Giang** *(chính)* + **Huy** *(phối hợp tầng Tenant)* |

#### 3.2.1 Thiết kế chi tiết Chuỗi 3 Lớp cha Entity (`common/entity/`)

```mermaid
flowchart TD
    A["BaseAuditEntity (@MappedSuperclass)<br/>createdAt, updatedAt (chi 1 co che timestamp)"]
    B["BaseVersionedEntity extends BaseAuditEntity<br/>+ @Version Long version (mac dinh null)<br/>+ requireVersionMatch(expectedVersion, errorCode?) -> 409"]
    C["BaseTenantVersionedEntity extends BaseVersionedEntity<br/>+ tenantId (nullable=false, updatable=false)<br/>+ @PrePersist auto-fill tu TenantContext neu null<br/>+ diem neo @Filter neu dung Hibernate Filter"]

    A -->|"extends"| B
    B -->|"extends"| C

    A -.->|"Tenant, Role, VehicleType"| E1["Bang co ngay tao/sua, KHONG co version"]
    B -.->|"User, TenantConfig"| E2["Bang co version, KHONG dung cot tenant_id rieng"]
    C -.->|"Branch, Vehicle, Customer, Booking"| E3["Bang nghiep vu multi-tenant + chong sua dong thoi"]
```

- **Quy tắc phân loại theo Schema thực tế (để không sập Hibernate `ddl-auto: validate`):**
  - Kế thừa **`BaseAuditEntity`**: `Tenant`, `Role` *(bổ sung map 2 cột `created_at`/`updated_at` vốn đã có trong V1)*, và sắp tới là `VehicleType`.
  - Kế thừa **`BaseVersionedEntity`**: `User` *(tài khoản toàn cầu không có `tenant_id`)* và `TenantConfig` *(dùng `tenant_id` làm khóa chính `@Id` thay vì cột riêng)*.
  - Kế thừa **`BaseTenantVersionedEntity`**: `Branch`, và toàn bộ 3 bảng sắp làm ở Phase Booking là **`Vehicle`, `Customer`, `Booking`**.
  - **Không kế thừa (giữ độc lập):** `Permission` (danh mục tĩnh không timestamp), `UserSession` (chỉ có `created_at`, append-only), và các bảng liên kết N-N (`UserTenant`, `UserBranch`, `RolePermission`).
- **2 lớp bảo vệ chống sửa đồng thời (bắt buộc hiểu rõ để không dính bẫy):**
  1. *Cùng bấm Lưu trong 1 tích tắc:* `@Version` trên `BaseVersionedEntity` khiến Hibernate tự thêm `WHERE version = ?` → đụng nhau ném `ObjectOptimisticLockingFailureException` → `GlobalExceptionHandler` trả **`409 Conflict`**.
  2. *Cùng mở form trước rồi người sau bấm Lưu đè lên người trước:* Service không cần import thêm utility ngoài, gọi thẳng **`entity.requireVersionMatch(request.getVersion())`** (hoặc bản 2 tham số truyền `ErrorCode` riêng như `TENANT_CONFIG_STALE`) kế thừa sẵn từ `BaseVersionedEntity` → lệch là ném `AppException` (**`409 Conflict`**), `@Transactional` Proxy tự rollback!
- **3 lưu ý kỹ thuật sống còn khi triển khai:**
  1. **Để `private Long version;` mặc định là `null` (KHÔNG gán `= 0L`):** Đảm bảo Spring Data JPA nhận diện đúng bản ghi mới (`persist` thay vì `merge` sinh thừa `SELECT`), đặc biệt với bảng tự gán ID như `TenantConfig`. Khi `INSERT`, Hibernate tự gán `0` xuống DB.
  2. **Bẫy Lombok `@Builder` với kế thừa:** Nếu lớp con cần build kèm trường của lớp cha (ví dụ trong Unit Test), chuyển sang `@SuperBuilder` ở cả lớp cha và lớp con; bỏ hoàn toàn các hàm `@PrePersist`/`@PreUpdate` gán `createdAt`/`updatedAt` bị trùng với `@CreationTimestamp`/`@UpdateTimestamp`.
  3. **An toàn cho `BaseTenantVersionedEntity` khi Super Admin thao tác:** Trong `@PrePersist`, chỉ tự lấy `TenantContext.getTenantId()` khi `this.tenantId == null` — nếu Service đã gán tường minh `tenantId` trước đó thì giữ nguyên, không ghi đè.

#### 3.2.2 Quy chuẩn `@Transactional` đã chốt cho toàn nhóm (đồng bộ với [JAVA_SPRING_CODE_CONVENTIONS.md](../../tutorials/JAVA_SPRING_CODE_CONVENTIONS.md))

Nhóm thống nhất áp dụng **4 luật `@Transactional`** (dùng `org.springframework.transaction.annotation.Transactional`):
1. **Chỉ đọc:** Gắn `@Transactional(readOnly = true)` cho mọi hàm truy vấn dữ liệu.
2. **Có ghi DB:** Gắn `@Transactional` trơn *(không cần ghi dài `rollbackFor = Exception.class`; ở Tuần 2 gỡ đồng bộ các chỗ `rollbackFor = Exception.class` dư thừa trên User & Branch)*.
3. **Không ôm kết nối:** Tuyệt đối không đặt xử lý IO / file / gọi mạng / `BCrypt` nặng CPU bên trong `@Transactional` — tách phần nặng ra ngoài rồi mới mở transaction ngắn bằng `TransactionTemplate` (như `AuthServiceImpl.login()`).
4. **An toàn Rollback:** Cấm khai báo `throws <CheckedException>` trên chữ ký hàm Service (mọi Checked Exception phải bọc ngay sang `AppException`), cấm dùng `@SneakyThrows` của Lombok, và cấm `try-catch` nuốt lỗi bên trong Transaction.

#### 3.2.3 Quy chuẩn Tìm kiếm Động (`Specification<T>`) & Chiến lược tách 2 bước bỏ lặp `countQuery` (đồng bộ với [JAVA_SPRING_CODE_CONVENTIONS.md](../../tutorials/JAVA_SPRING_CODE_CONVENTIONS.md) Mục 6.2)

- **Nguyên tắc:** **Cấm** tự viết hàm util nối chuỗi SQL bằng `StringBuilder` (rủi ro SQL Injection & dễ hỏng phân trang). Thay vào đó, sử dụng **`JpaSpecificationExecutor<T>`** có sẵn trong Spring Data JPA kết hợp bộ helper dùng chung **`SearchKeywordUtils` + `SpecificationUtils`**:
  - Chuẩn Spring Boot 4.0.7 (Spring Data JPA 4.0): dùng **`Specification.unrestricted()`** *(không dùng `Specification.where(null)` đã cũ)* và **`Specification.allOf(...)` / `anyOf(...)`**.
  - Mọi chi tiết `LOWER`, `LIKE`, escape `!`/`%`/`_` với `ESCAPE '!'` được gói kín bên trong `SpecificationUtils` — Service chỉ cần lắp ghép các tiêu chí, và Spring Data JPA **tự sinh `COUNT` khớp 100% với `SELECT`**, triệt tiêu hoàn toàn việc copy-paste `countQuery`.
- **Chiến lược tách 2 bước với danh sách có đếm bảng con (`GROUP BY`):** Thay vì `LEFT JOIN` cả bảng con + `GROUP BY` + viết tay `countQuery`, tách thành: (1) `Specification` phân trang lấy đúng 10–20 bản ghi trang hiện tại → (2) chạy đúng 1 câu `GROUP BY` với `WHERE parent_id IN (:pageIds)` để lấy số đếm rồi ghép vào DTO trên Java.
- **Phạm vi áp dụng thực chiến (gọn, không phình việc):**
  - **Tuần 2 — `Tenant` (Huy):** Chuyển `TenantRepository.searchTenants` sang `JpaSpecificationExecutor<Tenant>` + `SpecificationUtils` (bỏ hẳn `@Query` tay, làm ví dụ mẫu chuẩn cho cả nhóm).
  - **Tuần 2 — `Branch` & `User` (Anh Giang):** Áp chuẩn `SearchKeywordUtils` (`ESCAPE '!'`) toàn bộ; với `BranchRepository.findBranchesWithFilters`, ưu tiên áp dụng **tách 2 bước** (`Specification<Branch>` + 1 query đếm `vehicles` theo `pageBranchIds`) để bỏ hẳn `nativeQuery` và lặp `countQuery` *(còn `UserRepository.getUserWithFilters` đang join 4 bảng nên giữ JPQL + `SearchKeywordUtils`, chỉ cân nhắc tách 2 bước nếu dư quỹ thời gian)*.
  - **Phase sắp tới (`Vehicle`, `Customer`, `Booking`):** Áp dụng bắt buộc `Specification<T>` + `SpecificationUtils` cho mọi API lọc nhiều tiêu chí động.

#### 3.2.4 Quy chuẩn Quản lý & Tự động Đồng bộ Danh mục Quyền (`PermissionSyncRunner` — đồng bộ với [JAVA_SPRING_CODE_CONVENTIONS.md](../../tutorials/JAVA_SPRING_CODE_CONVENTIONS.md) Mục 10)

Để Code và bảng `permissions` trong PostgreSQL **luôn đồng bộ 100%** mà không phải viết tay SQL migration mỗi khi thêm quyền mới (cũng tránh xung đột số phiên bản Flyway giữa các nhánh song song), hệ thống áp dụng mô hình **Single Source of Truth gồm 3 mảnh ghép**:
1. **`PermissionConstant` (`common/constant/` — `final class`, `public static final String`):** Chứa các hằng số chuỗi tĩnh (như `BRANCH_MANAGE = "branch:manage"`) dùng trực tiếp trong `@PreAuthorize("hasAuthority(...)")` *(Java bắt buộc tham số Annotation là compile-time constant `String`, không dùng được method của `enum`)*.
2. **`SystemPermission` (`common/constant/` — `enum`):** Danh mục quyền nguồn chân lý duy nhất, khai báo đầy đủ 4 cột của bảng `permissions`: `(code tham chiếu từ PermissionConstant, name tiếng Việt, category, description)`. Hiện tại chỉ khai báo đúng **11 quyền đang có** (không tạo trước "quyền ma" cho tính năng chưa làm). Viết 1 Unit Test ngắn khẳng định 100% hằng số trong `PermissionConstant` đều có mặt trong `SystemPermission`.
3. **`PermissionSyncRunner` (implements `ApplicationRunner`):**
   - Tự chạy **đúng 1 lần khi Spring Boot khởi động**, duyệt `SystemPermission.values()` và chạy PostgreSQL Upsert: `INSERT INTO permissions (id, code, name, category, description) VALUES (...) ON CONFLICT (code) DO UPDATE SET name = ..., category = ..., description = ...`.
   - **An toàn đa instance & dữ liệu:** Chạy nhiều lần hoặc nhiều server bật đồng thời đều idempotent 100%; **không tự `DELETE`** quyền cũ khỏi DB để tránh làm vỡ khóa ngoại `role_permissions`.
   - **An toàn cho Test:** Gắn `@ConditionalOnProperty` (mặc định bật `true`, tắt ở các test slice không kết nối DB).
   - **Sẵn sàng cho Dynamic RBAC (Backlog #23):** Sau này khi làm tính năng thêm quyền mới, có thể mở rộng Runner tự gán quyền mới cho mọi Role `TENANT_ADMIN` hiện có; Frontend chỉ cần gọi `GET /api/v1/permissions` là tự hiện checkbox quyền mới mà không cần sửa code FE.
- **Quy tắc phân biệt `Permission` vs `Role`:**
  - `RoleConstant` có `SUPER_ADMIN`, `TENANT_ADMIN`, `STAFF`, `SALE` — nhưng `STAFF`/`SALE` **chỉ dùng làm mã vai trò mặc định lúc khởi tạo/seed** (`DefaultRole`). Mọi API nghiệp vụ nhân viên bắt buộc kiểm tra bằng **`hasAuthority(PermissionConstant.XXX)`**, tuyệt đối không viết cứng `hasRole('STAFF')` hay `hasRole('SALE')` để chủ nhà xe có thể tự tạo Role tùy chỉnh trong DB mà không cần sửa code hay build lại!
  - **Quy trình cho các Sprint sau:** Không cần tạo trước toàn bộ quyền của tương lai. Ai làm nhánh feature phát sinh quyền mới thì thống nhất tên mã `<module>:<action>` lúc chốt Spec, thêm 1 dòng vào `PermissionConstant` + `SystemPermission` ngay trên nhánh feature đó → khởi động app là DB tự đồng bộ.

### 3.3 Lịch chạy Tuần 1 (Ngày 1–5) & Buổi Chia Sẻ #1

| Thời điểm | Hiếu | Anh Giang | Huy |
| :--- | :--- | :--- | :--- |
| **Ngày 1** | Merge `integration/2026-12` → `main`; mở nhánh `chore/common-foundation`. Đổi tên `SessionManagerService` → `UserSessionService`. | Chạy bài test kiểm tra tìm kiếm User với `null`, rỗng, `!`, `%`, `_`. | Rà toàn bộ `flush()` trên Tenant; làm bài so sánh POC **PostgreSQL RLS vs Hibernate Filter** (test trên cả JPQL & Native Query). |
| **Ngày 2** | Rà soát `cutoff` (8→5 / 6 bản ghi) và atomicity trong `createSessionWithLru` (viết test rollback). Đối chiếu tiền tố `/auth`. | Đóng gói `SearchKeywordUtils` + `SpecificationUtils` (chuẩn Spring Data JPA 4 `unrestricted()`/`allOf()`) + `PermissionConstant` + `SystemPermission` + `PermissionSyncRunner` + `RoleConstant` + `ValidationPattern`. | **Họp nhanh 20 phút chốt quyết định RLS vs Hibernate Filter** cùng nhóm; bắt đầu dựng khung Cô lập Tenant. |
| **Ngày 3–4** | Viết `TenantContext.requireTenantId()/requireUserId()`, `AuthTokenUtils`, `SecurityResponseWriter`; cập nhật doc Conventions. | Bổ sung `ErrorCode` + `GlobalExceptionHandler` (`409`/`400`) + dựng **3 lớp cha `BaseAuditEntity` → `BaseVersionedEntity` (chứa `requireVersionMatch`) → `BaseTenantVersionedEntity`** (phối hợp Huy gắn điểm neo Tenant) + viết Unit Test. | Hoàn thiện khung Cô lập Tenant + test mẫu trên 1 bảng (`branches` hoặc `tenant_configs`) + phối hợp chốt `BaseTenantVersionedEntity` + chỉnh `application.yaml` (`open-in-view: false`). |
| **Ngày 5** | **Buổi Chia Sẻ #1 (45–60 phút):** Mỗi người demo 15 phút cách dùng đúng phần `common` của mình → Merge `chore/common-foundation` vào `main`. | Trình bày & demo cách kế thừa 3 lớp `Base*Entity` (cạm bẫy `version = null` & `@SuperBuilder`, gọi `requireVersionMatch` trả `409`), cách ghép `SpecificationUtils` + `SearchKeywordUtils` (bỏ lặp `countQuery`), cơ chế đồng bộ quyền `PermissionConstant`/`SystemPermission`/`PermissionSyncRunner`, `GlobalExceptionHandler`. | Trình bày cơ chế Cô lập Tenant (đặc biệt lưu ý `SUPER_ADMIN` & HikariCP) và quy chuẩn `@Transactional`/`flush()`. |

---

## 4. Thiết kế Tuần 2: Refactor Module, Dọn Lặp Nội Bộ & Nghiên Cứu (Ngày 6–10)

Đầu Ngày 6, cả 3 tách nhánh mới từ `main` (đã có trọn bộ `common`) để chạy song song 100%, không đạp chân nhau.

### 4.1 Luồng của Hiếu — Nhánh `refactor/auth-fe-hardening`
1. **[Bắt buộc — An toàn dữ liệu Form khi thu hồi phiên]:**
   - Bỏ hoàn toàn hướng lưu nháp dữ liệu nhạy cảm khách hàng/booking xuống `localStorage` (tránh người dùng sau đọc trộm trên máy tính quầy dùng chung).
   - Thiết kế & chốt xử lý giữ dữ liệu form hoàn toàn trong bộ nhớ RAM (Angular Form State) kết hợp hướng xác thực lại tại chỗ hoặc thông báo an toàn theo đúng ngữ cảnh tab, đồng bộ tài liệu [2026-11-23-multi-session-device-management-spec.md](../auth-login/2026-11-23-multi-session-device-management-spec.md).
2. **[Bắt buộc — Cảnh báo trước khi tải lại trang bằng F5]:**
   - Bổ sung cơ chế cảnh báo khi người dùng bấm F5 / đóng tab (`window:beforeunload`) và rời route (`CanDeactivate` guard) nếu form đang có dữ liệu chưa lưu (`form.dirty`).
3. **[Kiểm tra — Lỗi `401` xen kẽ khi token hết hạn nhanh]:**
   - Tái hiện và xử lý triệt để lỗi `401` xen kẽ tại `/active`, `/auth/token`, `/session` khi để Access Token hết hạn nhanh (kiểm tra đồng thời cả `authInterceptor` ở FE và `JwtAuthenticationFilter` / đường dẫn API ở BE).
4. **[Dọn lặp nội bộ Nhóm 2 & Tiện tay tối ưu trên Auth]:**
   - Trong `AuthServiceImpl` (đang 628 dòng): gom **9 đoạn copy-paste** dựng `AuthServiceResult`/`UserInfoResponseDTO` thành 1 hàm `private`; gom kiểm tra User/Tenant/Branch lặp giữa `switchBranch` và `refreshToken`; sửa lỗi dùng nhầm `userInfo` cũ thay vì `lockedUserInfo` sau `FOR UPDATE`; bỏ query trùng ở nhánh `>1` tenant; xóa stub `getMe()` chết (hoặc chốt phạm vi).
   - Trong `AuthController`: gom **4 đoạn lặp** dựng response + Cookie; đọc cờ `app.cookie.secure` từ `application.yaml` thay vì viết cứng `.secure(true)`.
   - Trong `JwtProvider`: gộp `validateToken` + `parseClaims` thành 1 lần quét chữ ký JWT (giảm 50% CPU xác thực token).
   - Áp `AuthTokenUtils`, `SecurityResponseWriter` và chuẩn `@Transactional` (sửa `@Transactional` cấp class ở `CustomUserDetailsServiceImpl` sang `readOnly = true`).
5. **[3 Báo cáo Nghiên cứu ngắn (Ngày 8–9) — Chuẩn bị trình bày Buổi Chia Sẻ #2]:**
   - *Nghiên cứu 1 (Index `user_sessions` & Đánh giá Redis):* Chạy `EXPLAIN ANALYZE` trên các query chính (đặc biệt soi câu `DELETE ... WHERE expires_at < ... OR (is_revoked = true AND last_active_at < ...)` xem mệnh đề `OR` có làm Postgres bỏ qua index không), và đưa ra tiêu chí ngưỡng tải nào mới nên chuyển sang `RedisUserSessionServiceImpl`.
   - *Nghiên cứu 2 (Cronjob dọn phiên):* Đánh giá đổi `app.auth.session-cleanup-cron` từ hằng ngày `02:00` sang hằng tuần và nâng thời gian giữ lịch sử kiểm toán (`revoked-audit-retention-days`) từ 7 ngày lên 7–14 ngày.
   - *Nghiên cứu 3 (Đồng bộ đăng nhập/đăng xuất giữa các tab không cần F5 & không polling):* Đề xuất thiết kế dùng `BroadcastChannel` API (fallback `storage` event — **chỉ phát tín hiệu sự kiện như `LOGOUT`/`SESSION_CHANGED`, tuyệt đối không ghi token hay PII vào `localStorage`**).

### 4.2 Luồng của Anh Giang — Nhánh `refactor/user-branch-sync`
1. **[Bắt buộc — P0 Bảo mật] Đồng bộ `user_sessions` & xóa sạch `@Deprecated`:**
   - Thay toàn bộ 3 chỗ `user.setCurrentSessionId(null)` trong `UserServiceImpl` (`updateUser`, `changeUserStatus`, `resetPassword`) bằng khóa dòng `userRepository.findByIdForUpdate(userId)` + gọi `userSessionService.revokeAllByUserId(userId)` (tên mới Hiếu đã chốt ở Tuần 1). Đảm bảo khóa nhân viên là đá văng mọi thiết bị ngay lập tức!
2. **[Kiểm tra] Rà lại ranh giới API Super Admin vs API cấp Tenant (`ACCOUNT_MANAGE`):**
   - Kiểm tra rõ ràng giữa `SuperAdminUserController` và `UserController`, tách trách nhiệm trong Service nếu đang bị trộn lẫn, kiểm tra email `toLowerCase()` đồng nhất ở `spAdCreateUser`.
3. **[Áp bộ `common` & Dọn lặp nội bộ Nhóm 2 trên User & Branch]:**
   - Di chuyển `UserServiceImpl` và `BranchServiceImpl` vào đúng thư mục `service/impl/`.
   - Thay chuỗi cứng quyền ở Controller & `DefaultRole` bằng `PermissionConstant` & `RoleConstant` (kèm test kiểm chứng `PermissionConstant` khớp 100% `SystemPermission` và `PermissionSyncRunner` đồng bộ DB sạch), thay đoạn tự check `version` bằng `user.requireVersionMatch(...)` / `branch.requireVersionMatch(...)` (thống nhất `409`), thay chuẩn hóa keyword bằng `SearchKeywordUtils` (ưu tiên chuyển `BranchRepository.findBranchesWithFilters` sang tách 2 bước: `JpaSpecificationExecutor<Branch>` + `SpecificationUtils` và 1 câu `GROUP BY` đếm xe theo `pageBranchIds` để bỏ hẳn `nativeQuery` + lặp `countQuery`), thay `if (tenantId == null)` bằng `TenantContext.requireTenantId()`, áp 4 luật `@Transactional` đã chốt (bỏ `rollbackFor = Exception.class` dư thừa trên `UserServiceImpl` & `BranchServiceImpl`, tách `passwordEncoder.encode()` ra ngoài Transaction bằng `TransactionTemplate`), sửa khoảng trắng các method `void`.
   - Chuyển `UserController`, `SuperAdminUserController`, `BranchController` từ trả `Page<T>` thô sang `PageResponse.from(page)` *(và cập nhật tương ứng xóa 3 đoạn chuyển đổi lặp trên `branch.service.ts`, `tenant-user.service.ts`, `super-admin-user.service.ts` ở Frontend — phối hợp cùng Hiếu!)*.
   - Gom lặp nội bộ: `buildUserDetailResponse`, `validateAndAssignBranches`, `findModifiableUserOrThrow` trong `UserServiceImpl`; `toResponse` và `findBranchOrThrow` (trả đúng `404`, thêm message lỗi vượt quota rõ ràng) trong `BranchServiceImpl`.
   - Chuyển Entity `User` sang `extends BaseVersionedEntity`, `Role` sang `extends BaseAuditEntity`, `Branch` sang `extends BaseTenantVersionedEntity` (bỏ hẳn cột `createdAt`/`updatedAt`/`version`/`tenantId` & `@PrePersist`/`@PreUpdate` lặp; chạy kiểm chứng `ddl-auto: validate`).
   - Dọn rác & rà soát nhỏ: bỏ `@Valid` thừa trên `@PathVariable UUID`, bỏ các hàm repository nguy hiểm/dư (`RoleRepository.findByCode`, `UserBranchRepository.findByUserIdAndBranchId`).

### 4.3 Luồng của Huy — Nhánh `refactor/tenant-cleanup` & Dẫn dắt Kiểm thử IDOR
1. **[Refactor]** Đưa `@PreAuthorize("hasRole('SUPER_ADMIN')")` lặp 7 lần lên cấp class ở `TenantController`.
2. **[Áp bộ `common` & Dọn gọn Tenant]:**
   - Chuyển Entity `Tenant` sang `extends BaseAuditEntity` và `TenantConfig` sang `extends BaseVersionedEntity` (bỏ đoạn `@PrePersist`/`@PreUpdate` trùng lặp trên `Tenant`, kiểm chứng `ddl-auto: validate` & Unit Test).
   - Áp `config.requireVersionMatch(request.getVersion(), ErrorCode.TENANT_CONFIG_STALE)` cho `TenantConfigServiceImpl`.
   - Chuyển `TenantRepository.searchTenants` sang `JpaSpecificationExecutor<Tenant>` + `SpecificationUtils` (tự gọi `SearchKeywordUtils` xử lý dứt điểm `%`/`_`/`!`, bỏ câu `@Query` tay và làm ví dụ chuẩn cho cả nhóm).
   - Áp `TenantContext.requireTenantId()`, rà gọn các chỗ gọi `flush()` thực sự cần thiết và thống nhất `@Transactional` trên `TenantServiceImpl` & `TenantConfigServiceImpl`.
   - **[Tiện tay vá lỗi Concurrency R7]:** Khóa dòng `Tenant` (`findByIdForUpdate`) trong `removeTenantAdmin` để chặn tình huống 2 Super Admin cùng gỡ 2 chủ khác nhau khiến nhà xe còn 0 chủ.
3. **[Dẫn dắt Kiểm thử Chéo Cô lập Tenant (IDOR Audit) — Ngày 8–9]:**
   - Phối hợp với Hiếu & Anh Giang chạy kịch bản kiểm thử chéo (Tenant A gọi API đọc/sửa/xóa tài nguyên của Tenant B trên User, Branch, TenantConfig, Sessions — ở cả JPQL lẫn Native Query; đồng thời kiểm chứng `SUPER_ADMIN` hoạt động bình thường).

### 4.4 Những thứ CỐ TÌNH KHÔNG gom chung (Nhóm 3 — Giữ code trong sáng)
- **Không viết `BaseCrudService<T, ID>`:** Nghiệp vụ tạo/sửa của Tenant, User, Branch khác nhau hoàn toàn.
- **Không ép 1 lớp Mapper chung toàn hệ thống:** Mỗi Service tự giữ hàm `private static toResponse(...)` tường minh để dễ đọc, dễ debug và tự do che mờ dữ liệu nhạy cảm sau này.

---

## 5. Ma trận Kiểm đếm Đủ 23/23 Đầu việc từ Biên bản [07-12-2026.md](../../meeting-note/07-12-2026.md)

| STT | Nhóm / Người | Đầu việc trong biên bản 07-12 | Loại | Thời điểm | Phụ thuộc chính |
| :-: | :--- | :--- | :---: | :---: | :--- |
| 1 | **Hiếu** | Đổi tên `SessionManagerService` & `DatabaseSessionManagerImpl` | Refactor | **Tuần 1** | Không — làm đầu tiên để gỡ chặn Anh Giang |
| 2 | **Hiếu** | Đảm bảo thu hồi phiên cũ & tạo phiên mới cùng thành công / cùng hoàn tác | Bắt buộc | **Tuần 1** | Mục #1 |
| 3 | **Hiếu** | Rà phép tính `cutoff` khi hạ 8→5 & lý do có thể xuất hiện 6 bản ghi | Kiểm tra | **Tuần 1** | Mục #1, #2 |
| 4 | **Hiếu** | Rà lỗi `401` xen kẽ (`/active`, `/auth/token`, `/session`) & đối chiếu tiền tố `/auth` | Kiểm tra | **Tuần 1 & 2** | Tiền tố `/auth` chốt ở Tuần 1; debug `401` ở Tuần 2 |
| 5 | **Hiếu** | Xử lý lại việc lưu form khi phiên bị thu hồi (không lưu PII vào `localStorage`) | Bắt buộc | **Tuần 2** | Độc lập trên FE + Auth spec |
| 6 | **Hiếu** | Cảnh báo trước khi tải lại trang bằng F5 nếu form có dữ liệu chưa lưu | Bắt buộc | **Tuần 2** | Đi cùng Mục #5 |
| 7 | **Hiếu** | Nghiên cứu đồng bộ đăng nhập/đăng xuất giữa các tab không F5, không polling | Nghiên cứu | **Tuần 2** | Ra báo cáo/ADR (code đầy đủ sau Booking) |
| 8 | **Hiếu** | Nghiên cứu index `user_sessions` & đánh giá Redis | Nghiên cứu | **Tuần 2** | Ra báo cáo `EXPLAIN ANALYZE` + ADR |
| 9 | **Hiếu** | Nghiên cứu Cronjob 02:00 hằng ngày / 7 ngày → cân nhắc hằng tuần & giữ 1–2 tuần | Nghiên cứu | **Tuần 2** | Ra đề xuất cấu hình trong báo cáo |
| 10 | **Hiếu** | Gắn phiên bản cho từng bản build FE & thông báo tải lại khi có bản mới | Bổ sung | **Backlog** | Tách sau khi mở lại Booking |
| 11 | **Anh Giang** | Rà soát tìm kiếm user với `null`, rỗng, `!`, `%`, `_` trước khi chốt `LIKE`/`ESCAPE` | Kiểm tra | **Tuần 1** | Đầu vào bắt buộc cho Mục #22 |
| 12 | **Anh Giang** | Thay chuỗi quyền viết trực tiếp (`ACCOUNT_MANAGE`, `BRANCH_MANAGE`) bằng hằng số *(kèm `SystemPermission` + `PermissionSyncRunner` tự đồng bộ DB)* | Refactor | **Tuần 1 & 2** | Tạo ở Tuần 1, áp dụng ở Tuần 2 |
| 13 | **Anh Giang** | Đồng bộ với `user_sessions` & loại bỏ lời gọi `@Deprecated` của 1 phiên cũ | Bắt buộc | **Tuần 2** | Chờ Mục #1 merge vào `main` |
| 14 | **Anh Giang** | Rà lại ranh giới API Super Admin vs API cấp tenant dùng `ACCOUNT_MANAGE` | Kiểm tra | **Tuần 2** | Độc lập trên nhánh User/Branch |
| 15 | **Anh Giang** | Sửa khoảng trắng ở các method `void` trong module User và Branch | Chỉnh sửa | **Tuần 2** | Làm gọn cùng đợt refactor User/Branch |
| 16 | **Huy** | Rà soát các lệnh `flush()` dùng lấy `updated_at` & xác định chỗ thực sự cần | Kiểm tra | **Tuần 1 & 2** | Đầu vào cho Mục #21; dọn code ở Tuần 2 |
| 17 | **Huy** | Đưa `@PreAuthorize` giống nhau lên cấp class trong `TenantController` | Refactor | **Tuần 2** | Độc lập trên nhánh Tenant |
| 18 | **Chung** | Triển khai cơ chế cô lập dữ liệu theo `tenant_id` (RLS vs Hibernate Filter) | Bắt buộc | **Tuần 1 & 2** | Huy dựng khung Tuần 1; cả 3 test chéo IDOR Tuần 2 |
| 19 | **Chung** | Thống nhất cách bố trí interface & service giữa các module (`service/impl/`) | Chuẩn hóa | **Tuần 1 & 2** | Hiếu chốt chuẩn Tuần 1; Anh Giang dời file Tuần 2 |
| 20 | **Chung** | Đưa `checkVer`/`checkVersion` vào dùng chung; rà CRUD & mapping lặp | Refactor | **Tuần 1 & 2** | Anh Giang tạo `BaseVersionedEntity.requireVersionMatch(...)` + `GlobalExceptionHandler` Tuần 1; cả 3 áp Tuần 2 |
| 21 | **Chung** | Thống nhất ranh giới `@Transactional`, `readOnly`, `rollbackFor` và `flush()` | Chuẩn hóa | **Tuần 1 & 2** | Huy đề xuất sau Mục #16; cả 3 áp Tuần 2 |
| 22 | **Chung** | Thống nhất quy ước tìm kiếm `LIKE` & ký tự đặc biệt cho cả nhóm *(mở rộng dùng chung `SpecificationUtils` bỏ lặp `countQuery`)* | Chuẩn hóa | **Tuần 1 & 2** | Anh Giang tạo `SearchKeywordUtils` + `SpecificationUtils` sau Mục #11; cả 3 áp Tuần 2 |
| 23 | **Chung** | Hoàn thiện quản lý role & permission động (Super Admin + Tenant) | Bổ sung | **Backlog** | Tách spec riêng sau khi mở lại Booking |

---

## 6. Lịch Ôn Kiến Thức Gắn Sát Thực Chiến (Học tới đâu làm chủ tới đó)

| Chủ đề cần ôn (Biên bản 07-12) | Giai đoạn ôn | Thực hành trực tiếp tại | Từ khóa tra cứu gợi ý |
| :--- | :---: | :--- | :--- |
| **Java Core:** `extends`, `implements`, phân cấp `Exception` / `RuntimeException` / `Error` | Tuần 1 | Xây cây kế thừa `BaseAuditEntity` → `BaseVersionedEntity` (`requireVersionMatch`) → `BaseTenantVersionedEntity` (`extends`); rà rollback trong `createSessionWithLru`; bổ sung `GlobalExceptionHandler` | `"Java extends MappedSuperclass Lombok SuperBuilder"`, `"Java checked vs unchecked exception Spring rollback"` |
| **Spring Web & Security:** `@RequestParam` mặc định `required = true`, `@Valid`, `@PreAuthorize`, `ApplicationRunner` | Tuần 1–2 | Bắt `MissingServletRequestParameterException`; gom `@PreAuthorize` cấp class; dựng `PermissionSyncRunner` (Upsert DB); rà `SuperAdminUserController` | `"Spring Security PreAuthorize class level SpEL constants"`, `"Spring Boot ApplicationRunner seed database"`, `"PostgreSQL INSERT ON CONFLICT DO UPDATE upsert"` |
| **Transaction & Hibernate:** Proxy, rollback, `readOnly`, `save`/`flush`/`commit`, dirty checking, `@Version` | Tuần 1 | Rà `flush()` ở Tenant; tắt `open-in-view`; xử lý `ObjectOptimisticLockingFailureException` | `"Hibernate dirty checking flush vs commit open-in-view"` |
| **Dữ liệu & Vận hành:** SQL `LIKE`/`ESCAPE`, `Specification<T>` động, index/partition, cache phiên, cô lập tenant, browser storage | Tuần 1–2 | Dựng PostgreSQL RLS (`SET LOCAL`); test `LIKE ESCAPE '!'` & dựng `SpecificationUtils`; `EXPLAIN ANALYZE` bảng `user_sessions`; bỏ PII khỏi `localStorage` | `"PostgreSQL Row Level Security SET LOCAL HikariCP"`, `"Spring Data JPA 4 Specification unrestricted allOf"`, `"JPA CriteriaBuilder like escape character"`, `"PostgreSQL EXPLAIN ANALYZE OR condition index"` |

---

## 7. Tiêu chí Nghiệm thu Mở lại Booking (Definition of Done) & Quản trị Rủi ro

### 7.1 6 Chốt chặn Bắt buộc cuối Ngày 10
- [ ] **Cô lập Tenant hoạt động thật:** Test chéo IDOR (Tenant A truyền ID của Tenant B) trên toàn bộ API User, Branch, TenantConfig, Sessions (cả JPQL lẫn Native Query) đều bị chặn; `SUPER_ADMIN` vẫn truy cập bình thường; không rò rỉ ngữ cảnh giữa các connection HikariCP.
- [ ] **Không còn cơ chế Single Session `@Deprecated`:** Khóa tài khoản hoặc đặt lại mật khẩu nhân viên ở `UserServiceImpl` lập tức thu hồi toàn bộ phiên trên `user_sessions`, thiết bị cũ nhận `401 AUTH_SESSION_REVOKED`.
- [ ] **An toàn dữ liệu Frontend & Auth:** Không lưu dữ liệu nhạy cảm khách hàng/booking trong `localStorage`; cảnh báo F5 hoạt động với form đang nhập dở; đã giải quyết triệt để `cutoff`, atomicity, lỗi `401` xen kẽ.
- [ ] **Đồng nhất chuẩn toàn dự án:** 100% module dùng `service/impl/`, chuỗi kế thừa `BaseAuditEntity` → `BaseVersionedEntity` (`requireVersionMatch` trả `409`) → `BaseTenantVersionedEntity` pass `ddl-auto: validate`, `PageResponse<T>` (đã dọn code chuyển đổi lặp ở Frontend), `SearchKeywordUtils` + `SpecificationUtils` (bỏ lặp `countQuery` trên `Tenant`/`Branch`), `PermissionConstant` + `SystemPermission` + `PermissionSyncRunner`, `TenantContext.requireTenantId()`, và 4 luật `@Transactional`/`flush()`.
- [ ] **Xanh Build & Test 100%:** Backend (`.\mvnw.cmd test`) và Frontend (`ng build` + `ng test --watch=false`) pass toàn bộ, không có lỗi hồi quy.
- [ ] **Sẵn sàng báo cáo buổi review:** Đủ 3 báo cáo nghiên cứu ngắn (Index/Redis, Cronjob, Sync đa tab) và đã chốt danh sách Backlog Phase tiếp theo (Dynamic RBAC, Build Version FE).

### 7.2 Rủi ro chính & Cách phòng ngừa
| Rủi ro | Ảnh hưởng | Cách xử lý chủ động |
| :--- | :---: | :--- |
| **Cô lập Tenant (RLS/Filter) bị kéo dài quá Tuần 1** do vướng Native Query, `JwtAuthenticationFilter` hoặc transaction `readOnly` | Chậm merge `chore/common-foundation` sang Tuần 2 | Chốt quyết định kiến trúc ngay **Ngày 2**; chậm nhất **Ngày 3** có POC chạy được 1 bảng mẫu. Nếu cần thêm thời gian, tách nhánh `common` nhẹ (Utility + Constants + Đổi tên SessionService) merge vào `main` trước cuối Ngày 4 để Hiếu & Anh Giang không bị đứng chờ. |
| **Đổi `Page<T>` → `PageResponse<T>` làm vỡ Frontend** của User/Branch/SuperAdmin | Lỗi màn hình danh sách lúc chạy thử | Anh Giang & Hiếu phối hợp cập nhật đồng bộ 3 file Service Frontend (`branch.service.ts`, `tenant-user.service.ts`, `super-admin-user.service.ts`) ngay trong cùng lượt test Tuần 2. |
| **Tắt `open-in-view: false` làm lộ hàm quên `@Transactional`** | Lỗi `LazyInitializationException` hoặc entity detached | Chạy toàn bộ test tích hợp & smoke test các màn hình ngay sau khi bật `open-in-view: false` ở Tuần 1 để phát hiện và vá sớm (đây thực chất là lợi ích giúp phát hiện bug ẩn!). |
| **Áp 3 lớp `Base*Entity` vướng `@Builder` hoặc `ddl-auto: validate`** | Lỗi biên dịch Unit Test dựng entity hoặc lỗi lệch cột lúc start app | Dùng `@SuperBuilder` cho các Entity cần build kèm trường lớp cha; giữ `version` mặc định `null`; chạy `.\mvnw.cmd test` kèm DB thật (boot test) ngay sau khi chuyển từng Entity. |
