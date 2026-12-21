# Đặc tả Phase 1 (`21/12/2026 – 31/12/2026`): Xây dựng Tầng Dùng Chung (`common`)

> **Dự án:** Car Rental SaaS (Java 17 / Spring Boot 4.0.7 / PostgreSQL / Angular 21)  
> **Ngày lập:** 17/12/2026 *(tách gọn Phase 1 & dẫn nối Phase 2: 21/12/2026)*  
> **Tài liệu liên quan (Chuỗi 2 Phase):**  
> - ➡️ **Phase 2 (Áp dụng đồng bộ & Refactor 3 module):** [2026-12-21-phase2-apply-common-and-refactor-spec.md](./2026-12-21-phase2-apply-common-and-refactor-spec.md) (`Đầu tháng 01/2027` — Áp trọn bộ `common`, chuẩn hóa `@Transactional`/`flush()`, vá P0, 3 báo cáo nghiên cứu & IDOR Audit)  
> - 📌 **Nguồn đầu vào:** Biên bản họp [07-12-2026.md](../../meeting-note/07-12-2026.md) & Quy chuẩn [JAVA_SPRING_CODE_CONVENTIONS.md](../../tutorials/JAVA_SPRING_CODE_CONVENTIONS.md)  
> **Phạm vi nhân sự:** Toàn nhóm 3 thành viên — **Hiếu (`hieudvt`)** (Auth, Frontend, Cron Job), **Anh Giang (`giangdt`)** (User, Branch), **Huy (`huynq7`)** (Tenant & Hạ tầng dùng chung)  
> **Khung thời gian Phase 1:** **`21/12/2026 – 31/12/2026`** (part-time ~2–3 giờ/ngày/người), chốt bằng **Buổi Chia Sẻ #1** & **Merge xanh `chore/common-foundation` vào `main`** đón năm mới  
> **Mục tiêu Phase 1:** Dựng chắc nền móng tầng dùng chung (`common/` + `security/rls/` + `UserSessionService`) với 0% Git Conflict, xanh 100% test trên `main` để mở khóa triển khai sạch và nhanh ở [Phase 2](./2026-12-21-phase2-apply-common-and-refactor-spec.md).

---

## 1. Bối cảnh, Phạm vi & Ranh giới "Đủ điều kiện mở lại Booking"

Theo kết luận cuộc họp ngày 07/12/2026 với anh Tuấn Anh:
- **Tạm dừng triển khai Booking** cho đến khi nhóm hoàn tất tối ưu, đưa logic lặp vào tầng dùng chung, khóa chặt cô lập dữ liệu theo `tenant_id` và chuẩn hóa kiểm tra `version`.
- Người cập nhật phần dùng chung bắt buộc **trao đổi & giải thích rõ cách dùng** để cả nhóm đồng bộ, tránh cảnh 1 người viết nhưng 2 người kia dùng sai hoặc viết lại kiểu khác.

### 1.1 Trong phạm vi Phase 1 (`21/12/2026 – 31/12/2026`)
1. **Xây dựng & kiểm chứng 9 hạng mục Gói đồ nghề dùng chung (`chore/common-foundation` — Mục C1 đến C9):** Cô lập Tenant bằng PostgreSQL RLS, tắt `open-in-view` + log SQL 1 kênh, `ErrorCode` & `GlobalExceptionHandler` (`409`/`400`), `SearchKeywordUtils` + `SpecificationUtils`, `PermissionConstant` + `SystemPermission` + `PermissionSyncRunner` + `ValidationPattern`, đổi tên `UserSessionService` + audit `cutoff`/atomicity, `TenantContext.require*` + `AuthTokenUtils` + `SecurityResponseWriter`, chuỗi 2 lớp cha `BaseAuditEntity` → `BaseVersionedEntity`.
2. **Bảo chứng `main` xanh 100% trước năm mới:** Toàn bộ test hiện có phải chạy pass sau khi bật `open-in-view: false`, PostgreSQL RLS và đổi tên `UserSessionService`.
3. **Buổi Chia Sẻ #1 (`30/12 – 31/12`):** Cả 3 demo cách dùng đúng từng đồ nghề `common` để thống nhất trước khi bước sang Phase 2.

### 1.2 Tách sang Phase 2 & Backlog (KHÔNG ôm vào Phase 1)
- **Áp dụng đồng bộ vào 3 module, chuẩn hóa `@Transactional`/`flush()`, vá lỗi bảo mật P0, dọn lặp nội bộ, 3 báo cáo nghiên cứu & Test chéo IDOR:** Toàn bộ được theo dõi chi tiết tại **[Đặc tả Phase 2 (`Đầu tháng 01/2027`)](./2026-12-21-phase2-apply-common-and-refactor-spec.md)**.
- **Backlog sau khi mở khóa Booking** *(xem chi tiết tại [Phase 2 — Mục 1.3](./2026-12-21-phase2-apply-common-and-refactor-spec.md#13-tách-sang-backlog-sau-khi-mở-booking-không-ôm-vào-phase-2))*: Dynamic RBAC, Build Version Frontend, triển khai thực tế Redis & đồng bộ đa tab.

---

## 2. Chiến lược Git Branching & Nhịp Đồng Bộ Nhóm

Để tránh tình trạng 2 nhánh `main` và `common` chạy song song gây phình diff và xung đột Git khi mở Pull Request, nhóm áp dụng luồng **2 Chặng nối tiếp từ `main`**:

```mermaid
flowchart LR
    INT["integration/2026-12"] -->|"21/12: Merge chot moc"| M0["main (Baseline v1)"]
    M0 --> COM["Phase 1: chore/common-foundation (21/12 - 31/12/2026)"]
    COM --> C1["Huy (huynq7): chore/common-rls-and-permissions<br/>RLS + application.yaml + PermissionSyncRunner"]
    COM --> C2["Anh Giang (giangdt): chore/common-entity-search-exception<br/>ErrorCode/Handler + BaseEntity 2 tang + Search/SpecUtils + ValidationPattern"]
    COM --> C3["Hieu (hieudvt): chore/common-session-and-context<br/>UserSessionService + Audit cutoff/atomicity + TenantContext/AuthUtils"]
    C1 & C2 & C3 --> SYNC1["Cuoi 31/12: Buoi chia se #1 (Demo cach dung) -> Merge xanh vao main"]
    SYNC1 --> M1["main (Da co du bo common xanh test)"]
    M1 --> R1["Phase 2: refactor/auth-fe-hardening (Hieu, dau 01/2027)"]
    M1 --> R2["Phase 2: refactor/user-branch-sync (Anh Giang, dau 01/2027)"]
    M1 --> R3["Phase 2: refactor/tenant-cleanup (Huy, dau 01/2027)"]
    R1 & R2 & R3 --> SYNC2["Cuoi Phase 2: Test cheo IDOR + Buoi chia se #2 -> Merge vao main -> Mo Booking"]
```

### Quy tắc Git bắt buộc & Phân vùng File Phase 1 (Bảo chứng 0% Git Conflict — đồng bộ với [22-10-2026.md](../../meeting-note/22-10-2026.md))
- **Tên nhánh thuần theo chức năng**, tuyệt đối không đặt tên cá nhân vào tên nhánh.
- **Tách rạch ròi 2 Phase nối tiếp:**
  - **Phase 1 (`21/12/2026 – 31/12/2026` — nhánh `chore/common-foundation`):** **CHỈ xây dựng & kiểm chứng kỹ Gói đồ nghề dùng chung**, tuyệt đối chưa sửa hàng loạt `@Transactional`, `flush()` hay chuyển đồng loạt các Service/Entity nghiệp vụ (để tránh phình PR và đảm bảo làm thật chắc PostgreSQL RLS + các nền móng). Trước khi merge vào `main`, toàn bộ test hiện có phải chạy xanh 100% cùng `open-in-view: false`, RLS và tên mới `UserSessionService`.
  - **Phase 2 (`Đầu tháng 01/2027` — 3 nhánh `refactor/*` tách từ `main` mới nhất):** Toàn bộ công việc **"Cả ba người"** áp chuẩn `@Transactional`, `flush()`, `Base*Entity`, `SpecificationUtils`, `PermissionConstant`, `PageResponse<T>`, vá P0, dọn lặp nội bộ, 3 báo cáo nghiên cứu và test chéo IDOR được làm **trong đúng 1 lượt duy nhất** trên nhánh riêng của từng người.
- **Chốt cổng cuối `31/12/2026`:** Chỉ merge `chore/common-foundation` vào `main` sau khi cả 3 đã chạy xanh test và demo xong cách dùng trong **Buổi chia sẻ #1**.

#### Ma trận phân vùng file Phase 1 (`21/12 – 31/12/2026`) — Không ai chạm chung file với ai

| Thành viên | Nhánh con tách từ `chore/common-foundation` | Đầu việc sở hữu | Vùng file chạm tới (Độc lập 100%) |
| :---: | :--- | :--- | :--- |
| **Huy** (`huynq7`) | `chore/common-rls-and-permissions` | **C1** (PostgreSQL RLS), **C2** (`application.yaml` + rà danh sách `flush()`), **C5 phần Quyền** (`PermissionConstant`, `SystemPermission`, `RoleConstant` thêm `STAFF`/`SALE`, `PermissionSyncRunner`) | `application.yaml`, `db/migration/V7__*.sql`, `security/rls/*`, `security/config/PermissionSyncRunner.java`, `common/constant/{PermissionConstant, SystemPermission, RoleConstant}.java` |
| **Anh Giang** (`giangdt`) | `chore/common-entity-search-exception` | **C3** (`ErrorCode` + `GlobalExceptionHandler` `409`/`400`), **C9** (2 lớp `BaseAuditEntity` & `BaseVersionedEntity` gọi thẳng `DATA_VERSION_CONFLICT`), **C4** (`SearchKeywordUtils` + `SpecificationUtils`), **C5 phần Regex** (`ValidationPattern`) | `common/exception/{ErrorCode, GlobalExceptionHandler}.java`, `common/entity/{BaseAuditEntity, BaseVersionedEntity}.java`, `common/util/{SearchKeywordUtils, SpecificationUtils}.java`, `common/constant/ValidationPattern.java` |
| **Hiếu** (`hieudvt`) | `chore/common-session-and-context` | **C6** (Đổi tên `UserSessionService` + Audit `cutoff`/atomicity), **C7** (`TenantContext.require*` + `AuthTokenUtils` + `SecurityResponseWriter`), **C8** (Chủ trì chốt quy ước `service/impl/`, `PageResponse<T>`, URL API ở Buổi chia sẻ #1) | `auth/service/UserSessionService.java`, `auth/service/impl/DatabaseUserSessionServiceImpl.java` (+ caller trong `auth/` & `JwtAuthenticationFilter.java`), `security/context/TenantContext.java`, `security/util/AuthTokenUtils.java`, `security/auth_filter_level_exception/*` |

> 💡 **3 Tip sống còn để 3 nhánh con merge về `chore/common-foundation` đạt 0% Conflict:**
> 1. **RLS KHÔNG đặt trong `JwtAuthenticationFilter`:** Huy đặt logic `SET LOCAL app.current_tenant` ở **tầng mở Transaction / DataSource / AOP Aspect** trong package mới `security/rls/` (vì Filter chạy *trước* khi `@Transactional` mượn Connection từ HikariCP). Nhờ đó nhánh Huy hoàn toàn không chạm `JwtAuthenticationFilter.java` của Hiếu!
> 2. **1 file nhạy cảm = đúng 1 chủ sở hữu:** Trong Phase 1, **chỉ Huy** sửa `application.yaml`; **chỉ Anh Giang** sửa `ErrorCode.java` *(nhờ gộp C3 + C9 về Anh Giang, còn `TenantContext.requireTenantId()/requireUserId()` của Hiếu dùng sẵn mã `ErrorCode` hiện có nên không chạm `ErrorCode.java`)*.
> 3. **Giữ sạch Phase 1 khỏi việc áp hàng loạt trên Service nghiệp vụ:** Toàn bộ việc **"Cả ba người"** áp chuẩn `@Transactional`, `flush()`, `Base*Entity`, `SpecificationUtils`, `PermissionConstant` thực hiện trọn gói ở **Phase 2 (`Đầu tháng 01/2027`)** trên 3 nhánh module riêng biệt.

---

## 3. Thiết kế Phase 1 (`21/12/2026 – 31/12/2026`): Gói Đồ Nghề Dùng Chung (`chore/common-foundation`)

> **🏠 Ẩn dụ đời sống:** Trước khi 3 thợ cùng vào sửa 3 căn phòng (Auth, User/Branch, Tenant), cả nhóm thống nhất trước hệ thống điện nước chung, kích thước gạch và bộ dụng cụ dùng chung để không phải đục tường làm lại 2 lần.

### 3.1 Nguyên tắc phân loại đồ nghề chuẩn Java/Spring (Né bẫy Over-Engineering)

Theo [JAVA_SPRING_CODE_CONVENTIONS.md](../../tutorials/JAVA_SPRING_CODE_CONVENTIONS.md), dự án **cấm tạo Generic `BaseCrudService<T, ID>` ảo ma** vì che mất luồng SQL và nghiệp vụ riêng của từng bảng. Thay vào đó, toàn bộ phần lặp xuyên suốt nhiều module (**Nhóm 1**) được tách tường minh thành **4 loại**:

1. **Hạ tầng Bảo mật & Ngữ cảnh (`security/`):** Spring Bean / Interceptor / Context quản lý cô lập dữ liệu và đọc ngữ cảnh request.
2. **Lớp cha Entity dùng chung (`common/entity/` — `@MappedSuperclass`):** Gom các cột kỹ thuật lặp lại ở hầu hết bảng (`createdAt`/`updatedAt`, `@Version`) bằng kế thừa `extends` chuẩn Java Core. Khác với `BaseCrudService`, `@MappedSuperclass` không giấu logic nghiệp vụ hay truy vấn SQL mà chỉ chuẩn hóa cấu trúc dữ liệu và bảo vệ toàn vẹn ở tầng Entity.
3. **Tiện ích thuần không giữ trạng thái (`common/util/` — `final class`, `private constructor`, hàm `static`):**
   - *Bản chất Java Core:* Giống `Math.max()` hay `ApiResponse.success()`, hàm `static` không dùng biến toàn cục nên **an toàn đa luồng 100%** (Thread-safe), không làm phình constructor DI của các Service nghiệp vụ, viết Unit Test không cần mock.
4. **Hằng số, Vỏ Response & Bắt lỗi tập trung (`common/constant/`, `common/dto/`, `common/exception/`):** Dùng 1 nơi, sửa 1 chỗ, ăn toàn dự án.

### 3.2 Chi tiết 9 hạng mục trong Gói Đồ Nghề Chung (Phase 1: `21/12 – 31/12/2026`)

| # | Thành phần & Vị trí dự kiến | Vấn đề hiện tại trong codebase | Thiết kế dùng chung & Ghi chú kỹ thuật | Người phụ trách |
| :-: | :--- | :--- | :--- | :---: |
| **C1** | **Cô lập dữ liệu theo `tenant_id` bằng PostgreSQL RLS**<br>`security/rls/` + Flyway migration + `application.yaml` | Mọi query phải tự gắn `WHERE tenant_id = :tenantId` bằng tay → rất dễ bỏ sót gây lộ dữ liệu chéo giữa 2 nhà xe (IDOR), đặc biệt khi sắp viết Booking. | **Chốt cứng PostgreSQL Row Level Security (RLS)** *(loại hẳn Hibernate `@Filter` — không tốn thời gian nghiên cứu so sánh vì `BranchRepository`, `UserRepository` và sắp tới Booking dùng nhiều `nativeQuery = true` mà Hibernate `@Filter` không thể lọc được)*.<br>⚠️ **4 điểm sống còn khi triển khai RLS:**<br>1. **Tạo DB role không phải `SUPERUSER`** (VD: `car_rental_app` với `NOSUPERUSER NOBYPASSRLS`) cho Spring Boot kết nối — vì user `postgres` mặc định là `SUPERUSER` sẽ **âm thầm bỏ qua mọi policy RLS** kể cả khi bật `FORCE ROW LEVEL SECURITY`!<br>2. Đặt **`SET LOCAL app.current_tenant`** ở **tầng mở Transaction / DataSource / AOP Aspect (`security/rls/`)** — **KHÔNG** đặt trong `JwtAuthenticationFilter` (vì Filter chạy trước khi `@Transactional` mở kết nối DB) để vừa đúng vòng đời Transaction, tự hủy trên HikariCP, vừa không conflict file với Hiếu.<br>3. Thiết kế cờ bypass có kiểm soát (`SET LOCAL app.bypass_rls = 'true'`) cho `SUPER_ADMIN` và luồng login/refresh trước khi xác định `tenant_id`.<br>4. Kiểm chứng chạy thông suốt trên cả `readOnly = true`, write transaction, JPQL, `Specification` lẫn `nativeQuery = true`. | **Huy** *(chính)*<br>Nhóm review |
| **C2** | **Chuẩn hóa Transaction, `flush()` & `application.yaml`**<br>`application.yaml` + [JAVA_SPRING_CODE_CONVENTIONS.md — Mục 7](../../tutorials/JAVA_SPRING_CODE_CONVENTIONS.md#7-bốn-thiết-luật-giao-dịch-transactional) | 3 module đặt `@Transactional` khác nhau (`readOnly`, `rollbackFor = Exception.class`, `flush()`); `application.yaml` chưa tắt `open-in-view` (giữ Persistence Context sống tới hết HTTP request — dễ che giấu lỗi quên `@Transactional`, giữ entity trên RAM và **khiến HikariCP Connection bị giữ tới cuối request nếu có query chạy ngoài `@Transactional`**); đồng thời bật song song `show-sql: true` + `org.hibernate.SQL: DEBUG` làm in trùng log SQL 2 lần. | Huy rà toàn bộ các lệnh `flush()` ở `TenantServiceImpl` & `TenantConfigServiceImpl` (chỉ giữ nơi thực sự cần đọc giá trị DB/Hibernate sinh như `@UpdateTimestamp`/`@Version` trước khi map DTO). Áp dụng **4 luật `@Transactional` đã chốt** tại **Mục 3.2.2** (chi tiết ở [JAVA_SPRING_CODE_CONVENTIONS.md — Mục 7](../../tutorials/JAVA_SPRING_CODE_CONVENTIONS.md#7-bốn-thiết-luật-giao-dịch-transactional)). Đặt `spring.jpa.open-in-view: false` và giữ 1 kênh log SQL duy nhất trong `application.yaml` (**đặt `show-sql: false`, chỉ giữ logger `org.hibernate.SQL: DEBUG`**). | **Huy** |
| **C3** | **Bắt lỗi chung (`ErrorCode` & `GlobalExceptionHandler`)**<br>`common/exception/ErrorCode.java`, `GlobalExceptionHandler.java` | Hiện kiểm tra `@Version` ở 3 module trả 3 HTTP status khác nhau (`500`/`400`/`409`); khi 2 request (dù bấm Lưu cùng lúc hay lệch thời điểm) **cùng `SELECT` từ DB lên 1 `version`**, **luôn có 1 người lưu thành công (tăng `version` +1) và 1 người thất bại** — người không lưu được sẽ nhận `ObjectOptimisticLockingFailureException` từ Hibernate, nhưng `GlobalExceptionHandler` hiện chưa bắt lỗi này (cũng như chưa bắt `MissingServletRequestParameterException` khi quên truyền `@RequestParam` bắt buộc) nên đều rớt về lỗi **`500`**; chuỗi `"DATA_INTEGRITY_CONFLICT"` viết cứng ngoài `ErrorCode`. | Thêm mã lỗi chuẩn vào `ErrorCode` (gồm mã **`DATA_VERSION_CONFLICT` (`409`)** làm mặc định cho `BaseVersionedEntity.requireVersionMatch(...)` ở mục **C9**, và đưa `DATA_INTEGRITY_CONFLICT` vào enum). Bổ sung 2 `@ExceptionHandler` trong `GlobalExceptionHandler`: xung đột version Hibernate (`ObjectOptimisticLockingFailureException` / `OptimisticLockException`) → **`409 Conflict`**, và thiếu tham số URL (`MissingServletRequestParameterException` / `ConstraintViolationException`) → **`400 Bad Request`**. | **Anh Giang** |
| **C4** | **Kiểm chứng & Đóng gói `SearchKeywordUtils` + `SpecificationUtils`**<br>`common/util/SearchKeywordUtils.java`, `common/util/SpecificationUtils.java` | 3 module xử lý `%`/`_`/`!` theo 3 kiểu khác nhau (`User` escape `!`, `Branch` chỉ `trim()`, `Tenant` chưa escape); hàm `blankToNull` lặp lại; các câu `@Query` tìm kiếm nhiều tiêu chí dài ngoằng và phải copy-paste lặp lại toàn bộ mệnh đề `WHERE` trong `countQuery` (`UserRepository`, `BranchRepository`). | **Bước 1 (Kiểm tra):** Anh Giang test toàn bộ ca `null`, rỗng, toàn khoảng trắng, `!`, `%`, `_` trên truy vấn User.<br>**Bước 2 (`SearchKeywordUtils`):** Chốt 1 quy ước `ESCAPE '!'` thống nhất + `blankToNull()` + chuẩn hóa `trim().toLowerCase()`.<br>**Bước 3 (`SpecificationUtils`):** Đóng gói các mảnh lọc `Specification<T>` dùng chung (`equalIfPresent`, `containsIgnoreCaseAny` tự gọi `SearchKeywordUtils` + `ESCAPE '!'`) theo chuẩn Spring Data JPA 4.0 (`Specification.unrestricted()` + `allOf(...)`) để **bỏ lặp `countQuery`** và làm chuẩn lọc nhiều tiêu chí (chi tiết tại **Mục 3.2.3**). | **Anh Giang** |
| **C5** | **Hằng số quyền, Tự đồng bộ `permissions` DB & Regex validation**<br>`common/constant/{PermissionConstant, SystemPermission, RoleConstant, ValidationPattern}.java` & `security/config/PermissionSyncRunner.java` | Chuỗi quyền `'account:manage'`, `'branch:manage'` viết cứng ở Controller & `DefaultRole`; thiếu hằng số `STAFF`, `SALE` trong `RoleConstant`; danh mục quyền phải sửa tay 2 nơi (Code + SQL Flyway) dễ lệch và dễ xung đột version Flyway khi làm song song; regex SĐT viết lặp và lệch nhau giữa User (`9` số sau đầu số) và Branch (`8–10` số). | **Huy (`huynq7`) làm cụm Quyền & SyncRunner** (đồng bộ với `DefaultRole` & `application.yaml`): áp dụng **Single Source of Truth 3 mảnh ghép** (chi tiết tại **Mục 3.2.4**) gồm `PermissionConstant`, `SystemPermission` (đúng 11 quyền hiện có), `PermissionSyncRunner` (`ApplicationRunner` + PostgreSQL Upsert `ON CONFLICT DO UPDATE`, có `@ConditionalOnProperty` tắt ở test slice) và bổ sung `STAFF`/`SALE` vào `RoleConstant`.<br>**Anh Giang (`giangdt`) làm `ValidationPattern.java`** (tạo file độc lập, không đụng nhánh Huy): gom regex SĐT/email chuẩn dùng chung trong `@Pattern`. | **Huy** *(Quyền & SyncRunner)*<br>**Anh Giang** *(ValidationPattern)* |
| **C6** | **Đổi tên `SessionService` & Audit 2 lỗi lõi Session**<br>`auth/service/` & `auth/service/impl/` | Tên `SessionManagerService` / `DatabaseSessionManagerImpl` dùng từ `Manager` chưa phản ánh đúng chức năng; cần làm rõ tính nguyên tử (atomicity khi thu hồi phiên cũ + tạo mới) và phép tính `cutoff` khi hạ giới hạn 8→5 / vì sao có thể xuất hiện 6 bản ghi. | Đổi tên sang **`UserSessionService`** & **`DatabaseUserSessionServiceImpl`** *(hoặc tên tương đương cả nhóm chốt)* **ngay Phase 1** để Anh Giang kéo về gọi ở Phase 2 không phải sửa 2 lần. Kiểm chứng tính nguyên tử (đảm bảo tuân thủ 4 luật `@Transactional` ở Mục 3.2.2) + hành vi `nativeQuery` + dirty checking trong `createSessionWithLru`, viết test tái hiện và chứng minh rollback hoàn toàn nếu tạo phiên mới thất bại. | **Hiếu** |
| **C7** | **Mở rộng `TenantContext` & Gom hàm đọc Token/Header bị trùng**<br>`security/context/TenantContext.java`, `security/util/AuthTokenUtils.java`, `SecurityResponseWriter.java` | Đoạn `if (tenantId == null) throw ...` lặp **17 lần** ở 4 Service với 3 mã lỗi lệch nhau (`500`/`400`/`404`). Hai hàm `parseBearerToken()` và `parseUuidOrUnauthorized()` bị copy-paste y hệt giữa `JwtAuthenticationFilter` và `AuthServiceImpl`. Hai class `JwtAuthenticationEntryPoint` và `CustomAccessDeniedHandler` lặp 90% code ghi JSON. | Thêm `TenantContext.requireTenantId()` & `TenantContext.requireUserId()` *(tái sử dụng mã `ErrorCode` có sẵn như `BAD_REQUEST`/`UNAUTHORIZED` để không chạm `ErrorCode.java` của Anh Giang trong Phase 1)*. Tách `parseBearerToken` & `parseUuidOrUnauthorized` vào `AuthTokenUtils`. Tách helper ghi JSON lỗi filter thành `SecurityResponseWriter`. | **Hiếu** |
| **C8** | **Chốt Quy ước Cấu trúc Module, Phân trang `PageResponse<T>` & URL API `/auth`**<br>[JAVA_SPRING_CODE_CONVENTIONS.md — Mục 1, 3.1, 6.1](../../tutorials/JAVA_SPRING_CODE_CONVENTIONS.md) | `UserServiceImpl` & `BranchServiceImpl` nằm ở `service/` còn `Auth`/`Tenant` nằm ở `service/impl/`. Ba API danh sách của User/SuperAdmin/Branch đang trả `Page<T>` thô thay vì `PageResponse<T>` có sẵn, làm **3 file Service ở Frontend phải copy-paste code chuyển đổi trang giống hệt nhau**. Riêng các route Auth/Sessions đã quét đối chiếu toàn bộ FE/BE: 100% đang khớp `/api/v1/auth/...` và `/api/v1/auth/sessions` (không có lỗi route lệch). | **Đã cập nhật sẵn vào `JAVA_SPRING_CODE_CONVENTIONS.md`:** (1) mọi Service Impl đặt trong `service/impl/`; (2) cấm trả `Page<T>` thô — mọi API phân trang bắt buộc trả `PageResponse.from(page)`; (3) chuẩn đặt `@RequestMapping("/api/v1/<resource>")` cấp class và giữ nguyên tiền tố `/api/v1/auth/...` cho Auth & Sessions. **Việc còn lại ở Phase 1:** thống nhất trong Buổi chia sẻ #1 để sang Phase 2 Anh Giang dời `service/impl/`, gom `@RequestMapping` và đổi 3 Controller sang `PageResponse<T>` đồng bộ cùng FE. | **Hiếu** |
| **C9** | **Chuỗi 2 lớp cha Entity dùng chung (`@MappedSuperclass`)**<br>`common/entity/BaseAuditEntity.java`, `BaseVersionedEntity.java` | Các Entity (`Tenant`, `Branch`, `User`, `TenantConfig`) lặp lại cột `createdAt`/`updatedAt`, gắn trùng cả `@CreationTimestamp`/`@UpdateTimestamp` lẫn `@PrePersist`/`@PreUpdate`, và khởi tạo `@Version` không đồng nhất (`0L` vs `null`). | Thiết kế cây kế thừa **2 tầng gọn nhẹ** (chi tiết tại **Mục 3.2.1** bên dưới): `BaseAuditEntity` (`createdAt`/`updatedAt`) → `BaseVersionedEntity` (`@Version` + `requireVersionMatch` trả `409`). Không tách tầng 3 cho `tenantId` vì đã dùng PostgreSQL RLS ở DB và gán `tenantId` tường minh ở Service dễ hiểu, dễ Unit Test hơn. | **Anh Giang** |

#### 3.2.1 Thiết kế chi tiết Chuỗi 2 Lớp cha Entity (`common/entity/`)

```mermaid
flowchart TD
    A["BaseAuditEntity (@MappedSuperclass)<br/>createdAt, updatedAt (chi 1 co che timestamp)"]
    B["BaseVersionedEntity extends BaseAuditEntity<br/>+ @Version Long version (mac dinh null)<br/>+ requireVersionMatch(expectedVersion, errorCode?) -> 409"]

    A -->|"extends"| B

    A -.->|"Tenant, Role, VehicleType"| E1["Bang co ngay tao/sua, KHONG co version"]
    B -.->|"User, TenantConfig, Branch, Vehicle, Customer, Booking"| E2["Bang co ngay tao/sua + khoa lac quan @Version"]
```

- **Quy tắc phân loại theo Schema thực tế (để không sập Hibernate `ddl-auto: validate`):**
  - Kế thừa **`BaseAuditEntity`**: `Tenant`, `Role` *(bổ sung map 2 cột `created_at`/`updated_at` vốn đã có trong V1)*, và sắp tới là `VehicleType`.
  - Kế thừa **`BaseVersionedEntity`**: `User`, `TenantConfig`, `Branch`, và toàn bộ 3 bảng sắp làm ở Phase Booking là **`Vehicle`, `Customer`, `Booking`**.
  - **Không kế thừa (giữ độc lập):** `Permission` (danh mục tĩnh không timestamp), `UserSession` (chỉ có `created_at`, append-only), và các bảng liên kết N-N (`UserTenant`, `UserBranch`, `RolePermission`).
  - **Lý do dừng ở 2 tầng (không tách thêm `BaseTenantVersionedEntity` cho `tenantId`):** Dự án đã chốt **PostgreSQL RLS** bảo vệ `tenant_id` ở tầng DB (không dùng Hibernate `@Filter`); nhiều bảng có `tenant_id` như `Role`, `TenantConfig`, `UserBranch` cũng không khớp cùng một lớp cha; và gán tường minh `.tenantId(TenantContext.requireTenantId())` ở Service sáng rõ, không bị bẫy `@PrePersist` không chạy trong Unit Test thuần.
- **2 lớp bảo vệ chống sửa đồng thời (bắt buộc hiểu rõ để không dính bẫy):**
  1. *2 Transaction cùng `SELECT` từ DB lên 1 `version` (dù bấm Lưu cùng lúc hay lệch thời điểm trước khi bên kia kịp `COMMIT`):* `@Version` trên `BaseVersionedEntity` khiến Hibernate tự thêm `WHERE version = ?` → **luôn có 1 người lưu thành công** (tăng `version` lên +1), còn **người không lưu được** (cập nhật 0 dòng) sẽ nhận **`ObjectOptimisticLockingFailureException`** từ Hibernate → `GlobalExceptionHandler` bắt lỗi này và trả **`409 Conflict`** (thay vì rớt về `500` như hiện tại).
  2. *2 người cùng mở form thấy `version = 1`, nhưng người 1 đã Lưu & `COMMIT` xong lên `version = 2` rồi người 2 mới bấm Lưu sau đó:* Lúc này Transaction của người 2 `SELECT` từ DB lên đã là `version = 2` (không còn cùng `version` với người 1 nữa nên Hibernate **không** tự ném `ObjectOptimisticLockingFailureException`). Service gọi thẳng **`entity.requireVersionMatch(request.getVersion())`** (hoặc bản 2 tham số truyền `ErrorCode` riêng như `TENANT_CONFIG_STALE`) kế thừa sẵn từ `BaseVersionedEntity` → so khớp `2 != 1`, ném **`AppException` (`409 Conflict`)**, `@Transactional` Proxy tự rollback!
- **3 lưu ý kỹ thuật sống còn khi triển khai:**
  1. **Để `private Long version;` mặc định là `null` (KHÔNG gán `= 0L`):** Đảm bảo Spring Data JPA nhận diện đúng bản ghi mới (`persist` thay vì `merge` sinh thừa `SELECT`), đặc biệt với bảng tự gán ID như `TenantConfig`. Khi `INSERT`, Hibernate tự gán `0` xuống DB.
  2. **Bẫy Lombok `@Builder` với kế thừa:** Nếu lớp con cần build kèm trường của lớp cha (ví dụ trong Unit Test), chuyển sang `@SuperBuilder` ở cả lớp cha và lớp con; bỏ hoàn toàn các hàm `@PrePersist`/`@PreUpdate` gán `createdAt`/`updatedAt` bị trùng với `@CreationTimestamp`/`@UpdateTimestamp`.
  3. **Quy ước cột `tenantId` trên các bảng multi-tenant (`Role`, `Branch`, `Vehicle`, `Customer`, `Booking`):** Khai báo tường minh `@Column(name = "tenant_id", nullable = false, updatable = false) private UUID tenantId;` (luôn giữ đúng tên thuộc tính Java `tenantId` để dùng đồng bộ với `SpecificationUtils`) và gán tường minh `TenantContext.requireTenantId()` trong Service.

#### 3.2.2 Quy chuẩn `@Transactional`, Rà `flush()` & Cấu hình `application.yaml` (đồng bộ với [JAVA_SPRING_CODE_CONVENTIONS.md — Mục 7](../../tutorials/JAVA_SPRING_CODE_CONVENTIONS.md#7-bốn-thiết-luật-giao-dịch-transactional))

**A. 4 luật `@Transactional` bắt buộc (dùng `org.springframework.transaction.annotation.Transactional`):**
1. **Đúng tầng & đúng import:** Đặt trên method cụ thể ở tầng Service Impl; tuyệt đối không dùng `jakarta.transaction.Transactional`.
2. **Đọc vs Ghi:** Chỉ đọc → gắn `@Transactional(readOnly = true)`; có ghi DB → gắn `@Transactional` trơn *(không cần ghi dài `rollbackFor = Exception.class`; ở Phase 2 gỡ đồng bộ các chỗ `rollbackFor = Exception.class` dư thừa trên User & Branch)*.
3. **Không ôm kết nối:** Tuyệt đối không đặt xử lý IO / đọc ghi file / gọi mạng / `BCrypt` nặng CPU bên trong `@Transactional` — tách phần nặng ra ngoài rồi mới mở transaction ngắn bằng `TransactionTemplate` (như `AuthServiceImpl.login()`).
4. **An toàn Rollback:** Cấm khai báo `throws <CheckedException>` trên chữ ký hàm Service (mọi Checked Exception phải bọc ngay sang `AppException`), cấm dùng `@SneakyThrows` của Lombok, và cấm `try-catch` nuốt lỗi bên trong Transaction.
   - *Phạm vi tự động rollback của `@Transactional` trơn:* Mặc định Spring bắt và rollback **tất cả `RuntimeException` và `Error`** — tức là bao phủ trọn vẹn **toàn bộ `AppException` nghiệp vụ** lẫn **toàn bộ lỗi do DB/Hibernate bắn lên** (`DataAccessException`, `DataIntegrityViolationException`, `ObjectOptimisticLockingFailureException`...). Loại duy nhất không tự rollback là **Checked Exception** (như lỗi đọc/ghi file `IOException`), nhưng các tác vụ đọc/ghi file IO, gọi mạng hay `BCrypt` vốn **tuyệt đối cấm đặt bên trong `@Transactional`** (Luật 3); còn nếu có Checked Exception nhẹ không thể tách (như mã hóa AES-256 trên RAM) thì bắt buộc `catch` và bọc ngay thành `AppException` để Transaction rollback 100%.

**B. Tiêu chí rà soát `flush()` / `saveAndFlush()`** *(rà 6 chỗ trong `TenantServiceImpl` dòng 138, 207, 221, 246, 266 & `TenantConfigServiceImpl` dòng 42; đối chiếu với `UserServiceImpl` dòng 302, 308 & `BranchServiceImpl` dòng 180)*:
- **Chỗ GIỮ LẠI (thực sự cần):**
  - Sau khi thêm/sửa Entity, cần đọc ngay các trường chỉ được Hibernate/DB sinh ra lúc đẩy SQL (như `@CreationTimestamp`, `@UpdateTimestamp`, `@Version` tăng +1) để map vào DTO trả về trước khi hàm `@Transactional` kết thúc (nếu không `flush()`, Hibernate đợi tới lúc `commit` mới chạy `UPDATE` nên đọc trên Entity vẫn ra giá trị cũ).
  - Sau lệnh `DELETE` rồi `INSERT` lại dữ liệu trong cùng 1 transaction dễ đụng ràng buộc duy nhất (`UNIQUE`), ví dụ `userBranchRepository.flush()` khi gán lại danh sách chi nhánh.
- **Chỗ GỠ BỎ (thừa — phải kiểm chứng lại bằng test sau khi gỡ):**
  - Những chỗ vừa `INSERT`/`UPDATE`/`DELETE` bảng trung gian rồi gọi tiếp truy vấn JPQL/derived query đọc lại trên bảng đó (ví dụ `addTenantAdmin` dòng 246, `removeTenantAdmin` dòng 266 trước `getTenantDetail(id)` — Hibernate mặc định `FlushModeType.AUTO` đã tự đẩy thay đổi trước khi chạy truy vấn JPQL liên quan), hoặc những chỗ không cần đọc giá trị mới sinh từ DB. Tránh gọi `flush()` tràn lan làm ép DB nhận nhiều lượt ghi nhỏ lẻ (mất lợi thế Write-Behind).

**C. Chuẩn hóa cấu hình `application.yaml`:**
- **Tắt OSIV (`spring.jpa.open-in-view: false`):** Bỏ việc giữ Persistence Context sống tới khi trả HTTP response. **Bắt buộc** chạy lại toàn bộ bộ test & smoke test các API ngay sau khi bật ở Phase 1 để phát hiện sớm mọi hàm trước đây quên `@Transactional` mà bị OSIV che giấu.
- **Giữ duy nhất 1 kênh log SQL — TẮT `show-sql: false`, GIỮ `logging.level.org.hibernate.SQL: DEBUG`:** Hiện `application.yaml` bật song song cả hai (dòng 27 và dòng 60) khiến mỗi câu SQL bị in trùng 2 lần.
  - Phải tắt `show-sql: true` vì nó in thô bằng `System.out.println` *(không có timestamp, không có tên Thread, không đi qua Logger nên không đẩy ra file log hay ELK/Loki được)*.
  - Giữ `org.hibernate.SQL: DEBUG` vì đi qua hệ thống Logger chuẩn (SLF4J/Logback): có đủ ngày giờ, tên luồng (`http-nio-8080-exec-1`), dễ lọc/ghi file, lên Production chỉ cần đổi sang `INFO` là tắt sạch, và lúc cần soi giá trị tham số `?` chỉ cần bật thêm `org.hibernate.orm.jdbc.bind: TRACE` chung 1 hệ thống Logger.

#### 3.2.3 Quy chuẩn Tìm kiếm Động (`Specification<T>`) & Chiến lược tách 2 bước bỏ lặp `countQuery` (đồng bộ với [JAVA_SPRING_CODE_CONVENTIONS.md — Mục 6.2](../../tutorials/JAVA_SPRING_CODE_CONVENTIONS.md#62-chuẩn-tìm-kiếm-động-nhiều-tiêu-chí-specificationt--chống-lặp-countquery))

- **Nguyên tắc:** **Cấm** tự viết hàm util nối chuỗi SQL bằng `StringBuilder` (rủi ro SQL Injection & dễ hỏng phân trang). Thay vào đó, sử dụng **`JpaSpecificationExecutor<T>`** có sẵn trong Spring Data JPA kết hợp bộ helper dùng chung **`SearchKeywordUtils` + `SpecificationUtils`**:
  - Chuẩn Spring Boot 4.0.7 (Spring Data JPA 4.0): dùng **`Specification.unrestricted()`** *(không dùng `Specification.where(null)` đã cũ)* và **`Specification.allOf(...)` / `anyOf(...)`**.
  - Mọi chi tiết `LOWER`, `LIKE`, escape `!`/`%`/`_` với `ESCAPE '!'` được gói kín bên trong `SpecificationUtils` — Service chỉ cần lắp ghép các tiêu chí, và Spring Data JPA **tự sinh `COUNT` khớp 100% với `SELECT`**, triệt tiêu hoàn toàn việc copy-paste `countQuery`.
- **Chiến lược tách 2 bước với danh sách có đếm bảng con (`GROUP BY`):** Thay vì `LEFT JOIN` cả bảng con + `GROUP BY` + viết tay `countQuery`, tách thành: (1) `Specification` phân trang lấy đúng 10–20 bản ghi trang hiện tại → (2) chạy đúng 1 câu `GROUP BY` với `WHERE parent_id IN (:pageIds)` để lấy số đếm rồi ghép vào DTO trên Java.
- **Phạm vi áp dụng thực chiến (gọn, không phình việc):**
  - **Phase 2 — `Tenant` (Huy):** Chuyển `TenantRepository.searchTenants` sang `JpaSpecificationExecutor<Tenant>` + `SpecificationUtils` (bỏ hẳn `@Query` tay, làm ví dụ mẫu chuẩn cho cả nhóm).
  - **Phase 2 — `Branch` & `User` (Anh Giang):** Áp chuẩn `SearchKeywordUtils` (`ESCAPE '!'`) toàn bộ; với `BranchRepository.findBranchesWithFilters`, ưu tiên áp dụng **tách 2 bước** (`Specification<Branch>` + 1 query đếm `vehicles` theo `pageBranchIds`) để bỏ hẳn `nativeQuery` và lặp `countQuery` *(còn `UserRepository.getUserWithFilters` đang join 4 bảng nên giữ JPQL + `SearchKeywordUtils`, chỉ cân nhắc tách 2 bước nếu dư quỹ thời gian)*.
  - **Phase sắp tới (`Vehicle`, `Customer`, `Booking`):** Áp dụng bắt buộc `Specification<T>` + `SpecificationUtils` cho mọi API lọc nhiều tiêu chí động.

#### 3.2.4 Quy chuẩn Quản lý & Tự động Đồng bộ Danh mục Quyền (`PermissionSyncRunner` — đồng bộ với [JAVA_SPRING_CODE_CONVENTIONS.md — Mục 10](../../tutorials/JAVA_SPRING_CODE_CONVENTIONS.md#10-quy-chuẩn-phân-quyền-preauthorize--tự-động-đồng-bộ-danh-mục-quyền))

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

### 3.3 Lịch chạy Phase 1 (`21/12/2026 – 31/12/2026`) & Buổi Chia Sẻ #1

| Thời điểm | Hiếu (`hieudvt`) | Anh Giang (`giangdt`) | Huy (`huynq7`) |
| :--- | :--- | :--- | :--- |
| **`21/12 – 22/12`** | Merge `integration/2026-12` → `main`; mở nhánh `chore/common-foundation`. Tách `chore/common-session-and-context`, đổi tên `SessionManagerService` → `UserSessionService` & cập nhật caller trong `auth/` + `JwtAuthenticationFilter`. | Tách `chore/common-entity-search-exception`; chạy bài test kiểm tra tìm kiếm User với `null`, rỗng, `!`, `%`, `_`. | Tách `chore/common-rls-and-permissions`; rà danh sách 6 chỗ `flush()` trên Tenant; tạo DB role non-superuser & chạy thẳng POC **PostgreSQL RLS (`SET LOCAL` ở tầng Transaction/AOP)** trên 1 bảng mẫu (`branches`) với cả JPQL & Native Query. |
| **`23/12 – 25/12`** | Rà soát `cutoff` (8→5 / 6 bản ghi) và atomicity trong `createSessionWithLru` (viết test tái hiện & chứng minh rollback hoàn toàn). | Đóng gói `SearchKeywordUtils` + `SpecificationUtils` (chuẩn Spring Data JPA 4 `unrestricted()`/`allOf()`) + `ValidationPattern` + Unit Test. | **Họp nhanh 15 phút duyệt thiết kế policy RLS** (bypass `SUPER_ADMIN` / luồng login + `SET LOCAL` trên HikariCP); hoàn thiện khung RLS cho các bảng có `tenant_id` + chỉnh `application.yaml` (`open-in-view: false`, `show-sql: false`, giữ `org.hibernate.SQL: DEBUG`). |
| **`26/12 – 29/12`** | Viết `TenantContext.requireTenantId()/requireUserId()` (dùng `ErrorCode` có sẵn), `AuthTokenUtils`, `SecurityResponseWriter` + Unit Test. | Bổ sung `ErrorCode` (`DATA_VERSION_CONFLICT` 409...) + `GlobalExceptionHandler` (`409`/`400`) + dựng **2 lớp cha `BaseAuditEntity` → `BaseVersionedEntity` (chứa `requireVersionMatch`)** + Unit Test. | Dựng cụm **C5 Quyền**: `PermissionConstant` + `SystemPermission` (11 quyền) + `RoleConstant` (`STAFF`/`SALE`) + `PermissionSyncRunner` (Upsert DB + `@ConditionalOnProperty`) + test kiểm chứng toàn bộ suite xanh với RLS & `open-in-view: false`. |
| **`30/12 – 31/12`** | **Buổi Chia Sẻ #1 (45–60 phút):** Chủ trì chốt quy ước C8 (`service/impl/`, `PageResponse<T>`, URL API) + demo `UserSessionService`, `TenantContext.require*`, `AuthTokenUtils` → Merge 3 nhánh con về `chore/common-foundation` → **Chạy full test xanh 100% → Merge vào `main` đón năm mới!** | Demo cách kế thừa 2 lớp `BaseAuditEntity` → `BaseVersionedEntity` (cạm bẫy `version = null` & `@SuperBuilder`, gọi `requireVersionMatch` trả `409`), cách ghép `SpecificationUtils` + `SearchKeywordUtils` (bỏ lặp `countQuery`), `ValidationPattern`, `GlobalExceptionHandler`. | Demo cơ chế **PostgreSQL RLS** (DB role non-superuser, `SET LOCAL` ở tầng Transaction/AOP, bypass `SUPER_ADMIN`), cơ chế đồng bộ quyền `PermissionConstant`/`SystemPermission`/`PermissionSyncRunner`, và kết quả rà `flush()` / `application.yaml`. |

---

## 4. Điểm Bàn giao sang Phase 2 & Những thứ CỐ TÌNH KHÔNG gom chung

### 4.1 Chuyển tiếp sang Phase 2 (`Đầu tháng 01/2027`)
Ngay khi `chore/common-foundation` vượt qua **Buổi Chia Sẻ #1** và merge xanh vào `main` cuối `31/12/2026`, cả 3 thành viên tách nhánh song song (`refactor/auth-fe-hardening`, `refactor/user-branch-sync`, `refactor/tenant-cleanup`) để thực hiện toàn bộ đợt áp dụng `common`, chuẩn hóa 4 luật `@Transactional` & `flush()`, vá P0 `user_sessions`, dọn lặp nội bộ, 3 báo cáo nghiên cứu và kiểm thử chéo IDOR theo tài liệu riêng:
- 👉 **Chi tiết toàn bộ đầu việc Phase 2:** [2026-12-21-phase2-apply-common-and-refactor-spec.md](./2026-12-21-phase2-apply-common-and-refactor-spec.md)

### 4.2 Những thứ CỐ TÌNH KHÔNG gom chung (Giữ code trong sáng)
- **Không viết `BaseCrudService<T, ID>`:** Nghiệp vụ tạo/sửa của Tenant, User, Branch khác nhau hoàn toàn.
- **Không ép 1 lớp Mapper chung toàn hệ thống:** Mỗi Service tự giữ hàm `private static toResponse(...)` tường minh để dễ đọc, dễ debug và tự do che mờ dữ liệu nhạy cảm sau này.

---

## 5. Ma trận Các Đầu việc Phase 1 trong Biên bản [07-12-2026.md](../../meeting-note/07-12-2026.md)

*(Bảng kiểm đếm đầy đủ **23/23 đầu việc** xuyên suốt cả Phase 1, Phase 2 và Backlog được theo dõi tập trung tại [Phase 2 — Mục 4](./2026-12-21-phase2-apply-common-and-refactor-spec.md#4-ma-trận-kiểm-đếm-đủ-2323-đầu-việc-từ-biên-bản-07-12-2026md-tổng-hợp-phase-1--phase-2).)*

| STT (07-12) | Người phụ trách | Đầu việc hoàn tất / dựng nền trong Phase 1 | Hạng mục | Đầu ra bàn giao sang Phase 2 |
| :-: | :--- | :--- | :---: | :--- |
| 1 | **Hiếu** | Đổi tên `SessionManagerService` & `DatabaseSessionManagerImpl` → `UserSessionService` & `DatabaseUserSessionServiceImpl` | **C6** | Gỡ chặn Anh Giang gọi `revokeAllByUserId` ở Phase 2 |
| 2 | **Hiếu** | Đảm bảo thu hồi phiên cũ & tạo phiên mới cùng thành công / cùng hoàn tác | **C6** | Test chứng minh rollback hoàn toàn trong `createSessionWithLru` |
| 3 | **Hiếu** | Rà phép tính `cutoff` khi hạ 8→5 & lý do có thể xuất hiện 6 bản ghi | **C6** | Test tái hiện & chốt sửa phép tính `cutoff` |
| 4 *(phần 1)* | **Hiếu** | Đối chiếu tiền tố `/auth` với quy ước API chung | **C8** | Đã xác nhận 100% khớp & ghi vào Conventions *(debug `401` sang [Phase 2](./2026-12-21-phase2-apply-common-and-refactor-spec.md#31-nhánh-refactorauth-fe-hardening--hiếu-hieudvt))* |
| 11 | **Anh Giang** | Rà soát tìm kiếm user với `null`, rỗng, `!`, `%`, `_` trước khi chốt `LIKE`/`ESCAPE` | **C4** | Đầu vào chốt `SearchKeywordUtils` + `SpecificationUtils` |
| 12 *(phần 1)* | **Huy** | Tạo hằng số quyền (`PermissionConstant`, `SystemPermission`, `RoleConstant`, `PermissionSyncRunner`) | **C5** | Sẵn sàng để cả 3 thay chuỗi cứng ở [Phase 2](./2026-12-21-phase2-apply-common-and-refactor-spec.md) |
| 16 *(phần 1)* | **Huy** | Rà soát các lệnh `flush()` trên Tenant & chốt tiêu chí giữ/gỡ | **C2** | Danh sách cụ thể để dọn code ở [Phase 2](./2026-12-21-phase2-apply-common-and-refactor-spec.md#33-nhánh-refactortenant-cleanup--huy-huynq7) |
| 18 *(phần 1)* | **Huy** | Dựng khung cô lập dữ liệu theo `tenant_id` bằng **PostgreSQL RLS** | **C1** | Khung RLS chạy thật trên DB role non-superuser → IDOR Audit ở Phase 2 |
| 19 *(phần 1)* | **Hiếu** | Thống nhất cách bố trí `service/impl/` & `PageResponse<T>` | **C8** | Chốt trong Conventions & Buổi Chia Sẻ #1 → áp ở Phase 2 |
| 20 *(phần 1)* | **Anh Giang** | Tạo 2 lớp cha `BaseAuditEntity` → `BaseVersionedEntity` (`requireVersionMatch`) + `GlobalExceptionHandler` (`409`/`400`) | **C3, C9** | Sẵn sàng để 3 module `extends` ở Phase 2 |
| 21 *(phần 1)* | **Huy** | Chốt 4 luật `@Transactional`, tắt `open-in-view: false`, 1 kênh log SQL `org.hibernate.SQL: DEBUG` | **C2** | Đã ghi Conventions & chỉnh `application.yaml` → 3 module áp ở Phase 2 |
| 22 *(phần 1)* | **Anh Giang** | Đóng gói `SearchKeywordUtils` + `SpecificationUtils` (bỏ lặp `countQuery`) | **C4** | Sẵn sàng để `Tenant`/`Branch` áp ở Phase 2 & `Vehicle`/`Booking` dùng về sau |

---

## 6. Lịch Ôn Kiến Thức Phase 1

*(Phần ôn kiến thức thực chiến Phase 2 xem tại [Phase 2 — Mục 5](./2026-12-21-phase2-apply-common-and-refactor-spec.md#5-lịch-ôn-kiến-thức-gắn-sát-phase-2).)*

| Chủ đề cần ôn trong Phase 1 | Thực hành trực tiếp tại | Từ khóa tra cứu gợi ý |
| :--- | :--- | :--- |
| **Java Core:** `extends`, `implements`, phân cấp `Exception` / `RuntimeException` / `Error` | Xây cây kế thừa 2 tầng `BaseAuditEntity` → `BaseVersionedEntity` (`requireVersionMatch`, `extends`); rà rollback trong `createSessionWithLru`; bổ sung `GlobalExceptionHandler` | `"Java extends MappedSuperclass Lombok SuperBuilder"`, `"Java checked vs unchecked exception Spring rollback"` |
| **Spring Web & Boot:** `@RequestParam` mặc định `required = true`, `ApplicationRunner`, `@ConditionalOnProperty` | Bắt `MissingServletRequestParameterException`; dựng `PermissionSyncRunner` (Upsert DB tắt được ở test slice) | `"Spring Boot ApplicationRunner seed database"`, `"PostgreSQL INSERT ON CONFLICT DO UPDATE upsert"` |
| **Transaction & Hibernate:** Proxy, rollback, `readOnly`, `save`/`flush`/`commit`, dirty checking, `@Version`, OSIV | Rà `flush()` ở Tenant; tắt `open-in-view: false`; xử lý `ObjectOptimisticLockingFailureException` | `"Hibernate dirty checking flush vs commit open-in-view"` |
| **PostgreSQL & Tìm kiếm động:** PostgreSQL RLS (`SET LOCAL`, non-superuser role), SQL `LIKE`/`ESCAPE`, `Specification<T>` | Dựng PostgreSQL RLS ở tầng Transaction/AOP (`security/rls/`); test `LIKE ESCAPE '!'` & dựng `SpecificationUtils` | `"PostgreSQL Row Level Security SET LOCAL HikariCP"`, `"Spring Data JPA 4 Specification unrestricted allOf"`, `"JPA CriteriaBuilder like escape character"` |

---

## 7. Tiêu chí Nghiệm thu Phase 1 (Cổng Merge `chore/common-foundation` → `main` cuối `31/12/2026`) & Rủi ro

### 7.1 5 Chốt chặn Bắt buộc để đóng Phase 1
- [ ] **Đủ 9 hạng mục `common` (C1–C9) có Unit Test / Integration Test xanh:** PostgreSQL RLS (trên DB role non-superuser, có bypass `SUPER_ADMIN` & login), `application.yaml` (`open-in-view: false`, `show-sql: false`), `ErrorCode`/`GlobalExceptionHandler` (`409`/`400`), `BaseAuditEntity`/`BaseVersionedEntity` (`requireVersionMatch`), `SearchKeywordUtils`/`SpecificationUtils`, `PermissionConstant`/`SystemPermission`/`PermissionSyncRunner` + `ValidationPattern`, `UserSessionService` (đã audit `cutoff` & atomicity), `TenantContext.require*`/`AuthTokenUtils`/`SecurityResponseWriter`.
- [ ] **0% Git Conflict khi ghép 3 nhánh con** (`chore/common-rls-and-permissions`, `chore/common-entity-search-exception`, `chore/common-session-and-context`) về `chore/common-foundation`.
- [ ] **`main` xanh 100% đón năm mới:** Chạy `.\mvnw.cmd test` (với `open-in-view: false`, DB role non-superuser RLS & `ddl-auto: validate`) pass 100%, không làm vỡ bất kỳ tính năng hiện có nào.
- [ ] **Hoàn tất Buổi Chia Sẻ #1 (`30/12 – 31/12`):** Cả 3 thành viên đã demo trực tiếp cách dùng phần `common` của mình và nắm rõ mọi cạm bẫy (`version = null`, `@SuperBuilder`, `SET LOCAL`, `unrestricted()`/`allOf()`, `PermissionSyncRunner`).
- [ ] **Sẵn sàng bước sang Phase 2:** Chốt ngày khởi chạy 3 nhánh `refactor/*` theo [Đặc tả Phase 2](./2026-12-21-phase2-apply-common-and-refactor-spec.md).

### 7.2 Rủi ro chính trong Phase 1 & Cách phòng ngừa

| Rủi ro | Ảnh hưởng | Cách xử lý chủ động |
| :--- | :---: | :--- |
| **Cô lập Tenant (PostgreSQL RLS) kéo dài cuối Phase 1** do vướng DB role non-superuser, luồng login (chưa có `tenantId`) hoặc transaction `readOnly` | Chậm merge `chore/common-foundation` trước `31/12` | Đi thẳng vào POC **PostgreSQL RLS** ngay **`21/12 – 22/12`**; chậm nhất **`23/12`** có POC chạy thật trên 1 bảng mẫu (`branches`). Nếu vẫn cần thêm đệm, tách 2 nhánh nhẹ của Anh Giang & Hiếu merge vào `main` trước, còn RLS chốt gọn rồi merge ngay sau để không làm nghẽn cả nhóm. |
| **Tắt `open-in-view: false` làm lộ hàm quên `@Transactional`** | Lỗi `LazyInitializationException` hoặc entity detached lúc chạy test cuối Phase 1 | Chạy toàn bộ bộ test & smoke test ngay sau khi Huy bật `open-in-view: false` ở **`23/12 – 25/12`** để phát hiện và vá sớm (đây chính là lợi ích bắt bug ẩn!). |
| **`PermissionSyncRunner` chạy trong test slice không có DB (`@WebMvcTest`)** | Gãy các bài test controller nhẹ | Bắt buộc gắn `@ConditionalOnProperty` (mặc định `true`) để tắt Runner ở các test slice không kết nối DB; chỉ chạy thật khi boot app và Integration Test. |
