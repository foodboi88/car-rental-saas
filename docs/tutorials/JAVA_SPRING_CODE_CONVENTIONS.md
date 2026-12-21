# 🏛️ QUY CHUẨN CẤU TRÚC, CÚ PHÁP & DESIGN PATTERN (CODE CONVENTIONS)
## Dự án: Car Rental SaaS (Backend Java 17 / Spring Boot 4.0.7)

> **Mục tiêu:** Đồng bộ hóa 100% phong cách lập trình cho toàn bộ đội ngũ kỹ sư Frontend chuyển dịch sang làm Backend.  
> **Nguyên tắc cốt lõi:** **Tường minh, Trong sáng, Bám sát Java Core, Tránh Trừu tượng hóa Phức tạp (YAGNI & KISS).**

---

## 🧭 MỤC LỤC
- [🏛️ QUY CHUẨN CẤU TRÚC, CÚ PHÁP \& DESIGN PATTERN (CODE CONVENTIONS)](#️-quy-chuẩn-cấu-trúc-cú-pháp--design-pattern-code-conventions)
  - [Dự án: Car Rental SaaS (Backend Java 17 / Spring Boot 4.0.7)](#dự-án-car-rental-saas-backend-java-17--spring-boot-407)
  - [🧭 MỤC LỤC](#-mục-lục)
  - [1. KIẾN TRÚC GÓI (PACKAGE-BY-FEATURE)](#1-kiến-trúc-gói-package-by-feature)
  - [2. PHÂN TẦNG TRÁCH NHIỆM](#2-phân-tầng-trách-nhiệm)
    - [2.1 Controller (Lễ tân tòa nhà)](#21-controller-lễ-tân-tòa-nhà)
    - [2.2 Service (Bộ não nghiệp vụ)](#22-service-bộ-não-nghiệp-vụ)
    - [2.3 Repository (Thủ kho CSDL)](#23-repository-thủ-kho-csdl)
    - [2.4 Entity vs DTO](#24-entity-vs-dto)
  - [3. QUY CHUẨN CÚ PHÁP \& ĐẶT TÊN](#3-quy-chuẩn-cú-pháp--đặt-tên)
    - [3.1 Quy ước đặt URL API \& `@RequestMapping`](#31-quy-ước-đặt-url-api--requestmapping)
  - [4. DESIGN PATTERNS: ĐƯỢC PHÉP DÙNG VS BỊ CẤM](#4-design-patterns-được-phép-dùng-vs-bị-cấm)
    - [✅ CÁC PATTERN BẮT BUỘC \& KHUYÊN DÙNG](#-các-pattern-bắt-buộc--khuyên-dùng)
    - [⛔ CÁC ANTI-PATTERNS BỊ CẤM HOÀN TOÀN](#-các-anti-patterns-bị-cấm-hoàn-toàn)
  - [5. QUY CHUẨN CHUYỂN ĐỔI DỮ LIỆU (OBJECT MAPPING)](#5-quy-chuẩn-chuyển-đổi-dữ-liệu-object-mapping)
  - [6. CHUẨN HÓA PHÂN TRANG \& API RESPONSE](#6-chuẩn-hóa-phân-trang--api-response)
    - [6.1 DTO Phân trang Chuẩn SaaS: `PageResponse<T>`](#61-dto-phân-trang-chuẩn-saas-pageresponset)
    - [6.2 Chuẩn Tìm kiếm Động Nhiều Tiêu chí (`Specification<T>`) \& Chống lặp `countQuery`](#62-chuẩn-tìm-kiếm-động-nhiều-tiêu-chí-specificationt--chống-lặp-countquery)
  - [7. BỐN THIẾT LUẬT GIAO DỊCH (@TRANSACTIONAL)](#7-bốn-thiết-luật-giao-dịch-transactional)
    - [📌 THIẾT LUẬT 1: Đặt đúng tầng \& Đúng import](#-thiết-luật-1-đặt-đúng-tầng--đúng-import)
    - [📌 THIẾT LUẬT 2: Phân định Đọc (`readOnly = true`) vs Ghi (`@Transactional` trơn)](#-thiết-luật-2-phân-định-đọc-readonly--true-vs-ghi-transactional-trơn)
    - [📌 THIẾT LUẬT 3: Cấm ôm Connection "buôn chuyện"](#-thiết-luật-3-cấm-ôm-connection-buôn-chuyện)
    - [📌 THIẾT LUẬT 4: An toàn Rollback (Java Compiler bảo chứng 100%)](#-thiết-luật-4-an-toàn-rollback-java-compiler-bảo-chứng-100)
    - [📌 QUY CHUẨN ĐI KÈM: Dùng `flush()`, Tắt `open-in-view` \& Log SQL chuẩn](#-quy-chuẩn-đi-kèm-dùng-flush-tắt-open-in-view--log-sql-chuẩn)
  - [8. QUY CHUẨN VALIDATION \& BẮT LỖI](#8-quy-chuẩn-validation--bắt-lỗi)
  - [9. AN TOÀN ĐA LUỒNG \& QUẢN LÝ BỘ NHỚ](#9-an-toàn-đa-luồng--quản-lý-bộ-nhớ)
  - [10. QUY CHUẨN PHÂN QUYỀN (`@PREAUTHORIZE`) \& TỰ ĐỘNG ĐỒNG BỘ DANH MỤC QUYỀN](#10-quy-chuẩn-phân-quyền-preauthorize--tự-động-đồng-bộ-danh-mục-quyền)

---

## 1. KIẾN TRÚC GÓI (PACKAGE-BY-FEATURE)

Dự án tổ chức theo **Package-by-Feature (Modular Monolith)**. Mỗi module nghiệp vụ là một "tiểu vương quốc" khép kín, chứa đầy đủ các tầng từ Controller đến Database:

```
com.carrental.car_rental_backend.<module>/
├── controller/                 # Điểm tiếp nhận HTTP Request
│   └── <Module>Controller.java
├── dto/                        # Hợp đồng dữ liệu (Không để lộ Entity)
│   ├── request/                # Các phiếu gửi lên từ Client
│   │   ├── Create<Module>RequestDTO.java
│   │   └── Update<Module>RequestDTO.java
│   └── response/               # Dữ liệu trả về cho Client
│       ├── <Module>ResponseDTO.java
│       └── <Module>DropdownDTO.java
├── entity/                     # Đối tượng tương ứng bảng trong DB
│   └── <Module>.java
├── repository/                 # Giao tiếp DB qua Spring Data JPA
│   └── <Module>Repository.java
└── service/                    # Bộ não nghiệp vụ
    ├── <Module>Service.java    # Interface (Hợp đồng)
    └── impl/
        └── <Module>ServiceImpl.java # Cài đặt thuật toán thực tế
```

> 💡 **Đối chiếu Frontend:** Giống hệt kiến trúc Feature Folders trong Angular hoặc Next.js (`src/features/branch/{components, services, types}`).

---

## 2. PHÂN TẦNG TRÁCH NHIỆM

### 2.1 Controller (Lễ tân tòa nhà)
- **Chỉ làm đúng 3 việc:**
  1. Đón nhận HTTP Request và kích hoạt `@Valid` để kiểm tra định dạng dữ liệu đầu vào.
  2. Ủy quyền trực tiếp cho Service xử lý: `branchService.createBranch(request)`.
  3. Bọc kết quả vào `ApiResponse.success(result)` và trả về HTTP Status phù hợp (`200 OK`, `201 CREATED`).
- **CẤM TUYỆT ĐỐI:**
  - ⛔ Không viết logic nghiệp vụ, tính toán tiền bạc, kiểm tra điều kiện `if/else` tại Controller.
  - ⛔ Không tiêm (`inject`) hoặc gọi trực tiếp `Repository` tại Controller.

### 2.2 Service (Bộ não nghiệp vụ)
- Nơi thực thi 100% logic kinh doanh: kiểm tra phân quyền, cô lập `tenant_id`, validate trùng lặp, tính tiền, gọi Repository.
- Quản lý ranh giới giao dịch CSDL thông qua `@Transactional`.
- Bắt buộc tách thành **`Interface`** và **`Impl`**:
  - `BranchService.java` (Interface): Định nghĩa hợp đồng.
  - `BranchServiceImpl.java` (Class Impl): Cài đặt chi tiết.

### 2.3 Repository (Thủ kho CSDL)
- Kế thừa `JpaRepository<Entity, UUID>` cho các thao tác `SELECT`, `INSERT`, `UPDATE`, `DELETE`.
- Với các bảng có màn hình lọc nhiều tiêu chí động và phân trang, kế thừa thêm **`JpaSpecificationExecutor<Entity>`** để dùng `Specification<Entity>` thay vì tự viết các câu `@Query` dài lặp `countQuery` (chi tiết tại **Mục 6.2**).
- Không chứa logic nghiệp vụ.

### 2.4 Entity vs DTO
- **Entity (`@Entity`):** Tấm gương phản chiếu bảng CSDL vật lý.
- **DTO (`Data Transfer Object`):** Tờ phiếu trao đổi dữ liệu qua mạng.
- **Ranh giới:** **Entity CẤM TUYỆT ĐỐI đi qua Controller để ra ngoài Client.** Mọi dữ liệu trả ra Frontend bắt buộc phải được map sang `ResponseDTO` để che giấu cấu trúc DB nội bộ và bảo vệ các cột nhạy cảm (`password_hash`, `tenant_id`...).

---

## 3. QUY CHUẨN CÚ PHÁP & ĐẶT TÊN

| Thành phần | Quy tắc | Ví dụ chuẩn |
| :--- | :--- | :--- |
| **Package** | `lowercase`, số ít, viết liền | `branch`, `vehicle`, `booking` |
| **Class / Interface** | `PascalCase` | `BranchController`, `BranchService` |
| **Method / Variable** | `camelCase` | `createBranch()`, `activeBranchId` |
| **Constant** | `UPPER_SNAKE_CASE` | `MAX_HOLD_TIMEOUT_MINUTES` |
| **Request DTO** | `[Hành_Động][Tên_Module]RequestDTO` | `CreateBranchRequestDTO`, `UpdateBranchStatusRequestDTO` |
| **Response DTO** | `[Tên_Module]ResponseDTO` | `BranchResponseDTO`, `BranchDropdownDTO` |
| **Repository Method** | Theo chuẩn Spring Data Derived Query | `existsByTenantIdAndNameIgnoreCase()`, `findByIdAndTenantId()` |

### 3.1 Quy ước đặt URL API & `@RequestMapping`
1. **Đặt `@RequestMapping("/api/v1/<resource>")` ở cấp Class Controller:** Không lặp lại tiền tố `/api/v1/...` ở từng hàm `@GetMapping` / `@PostMapping` (như đang gặp trên `UserController`, `BranchController`, `SuperAdminUserController`).
2. **Nhóm xác thực & quản lý phiên dùng chung tiền tố `/api/v1/auth/...`:**
   - `AuthController`: `@RequestMapping("/api/v1/auth")` (`/login`, `/logout`, `/refresh-token`, `/select-tenant`, `/switch-branch`).
   - `SessionController`: `@RequestMapping("/api/v1/auth/sessions")` (`GET ""`, `DELETE "/{sessionId}"`, `POST "/revoke-others"`).
   - *Lý do giữ chung tiền tố `/api/v1/auth`:* (a) Cookie `refreshToken` chỉ nhận 1 giá trị `Path` nên `.path("/api/v1/auth")` là tiền tố chung duy nhất phủ được cả `/refresh-token` lẫn `/logout`; (b) Bộ chặn `authInterceptor` ở Frontend miễn chặn `tabMismatch` cho `/api/v1/auth/**` để người dùng vẫn xem/thu hồi phiên, đổi nhà xe hoặc đăng xuất được khi lệch tab.
3. **Nhóm tài nguyên nghiệp vụ dùng danh từ số nhiều dạng `kebab-case`:** `/api/v1/tenants`, `/api/v1/branches`, `/api/v1/users`, `/api/v1/vehicles`, `/api/v1/bookings` *(tài nguyên đơn theo ngữ cảnh dùng số ít: `/api/v1/tenant-config`, `/api/v1/tenant-profile`; nhóm đặc quyền nền tảng dùng `/api/v1/super-admin/<resource>`)*.

---

## 4. DESIGN PATTERNS: ĐƯỢC PHÉP DÙNG VS BỊ CẤM

### ✅ CÁC PATTERN BẮT BUỘC & KHUYÊN DÙNG
1. **Dependency Inversion Principle (Interface + Impl):**
   - Giúp Spring tạo JDK Dynamic Proxy bọc lấy Service khi dùng `@Transactional`. Dễ dàng Mock khi viết Unit Test.
2. **Constructor Injection (`@RequiredArgsConstructor`):**
   - Luôn khai báo dependency dưới dạng `private final`.
   - Lombok tự tạo constructor nạp bean. Giúp các dependency trở nên **bất biến (Immutable)**.
3. **Builder Pattern (`@Builder`):**
   - Dùng để khởi tạo Entity và DTO trong sáng, tránh nhầm lẫn vị trí tham số.
4. **Guard Clauses (Early Return):**
   - Kiểm tra điều kiện sai $\rightarrow$ `throw new AppException(...)` ngay lập tức ở đầu hàm. Tối đa không lồng quá 3 tầng `if/else`.
5. **Static Factory Method:**
   - Dùng cho các DTO bọc chung như `ApiResponse.success(data)`, `ApiResponse.error(...)`. Không lưu trạng thái (Stateless), an toàn đa luồng 100%.

### ⛔ CÁC ANTI-PATTERNS BỊ CẤM HOÀN TOÀN
1. **⛔ CẤM Field Injection (`@Autowired private Xxx xxx;`):**
   - Làm ẩn giấu sự phụ thuộc, dễ gây `NullPointerException` khi test và vi phạm nguyên tắc đóng gói OOP.
2. **⛔ CẤM Generic Base CRUD ảo ma (`BaseServiceImpl<T, ID>`):**
   - Tránh việc trừu tượng hóa cao siêu làm dev mới học không nhìn thấy được câu truy vấn SQL thực tế và luồng chạy của chương trình.
3. **⛔ CẤM nuốt lỗi (`Exception Swallowing`) & Cấm `@SneakyThrows` của Lombok:**
   - Tuyệt đối không dùng `try { ... } catch (Exception e) {}` rỗng hoặc chỉ `e.printStackTrace()` (đặc biệt bên trong `@Transactional` sẽ làm hỏng cơ chế rollback).
   - Cấm gắn `@SneakyThrows` vì nó lén ném Checked Exception mà không có chữ `throws`, khiến `@Transactional` mặc định bỏ sót rollback.
4. **⛔ CẤM tự viết hàm nối chuỗi SQL động (`StringBuilder` / phép cộng chuỗi):**
   - Nối chuỗi SQL bằng tay cực dễ mở lỗ hổng **SQL Injection**, khó kiểm soát tham số ràng buộc và dễ sinh lỗi cú pháp ở phần `COUNT`/`ORDER BY` phân trang. Khi cần lọc động nhiều tiêu chí, bắt buộc dùng **`Specification<T>`** (Mục 6.2) hoặc `@Query` có tham số ràng buộc (`:param`).

---

## 5. QUY CHUẨN CHUYỂN ĐỔI DỮ LIỆU (OBJECT MAPPING)

Dự án thống nhất **Phương án Manual Mapping (Tự viết tay qua Builder hoặc hàm Mapper tĩnh)**, không dùng MapStruct/ModelMapper:

```java
// ✅ CHUẨN: Viết hàm mapper tường minh (hoặc private method trong Service)
public BranchResponseDTO toDTO(Branch entity) {
    if (entity == null) return null;
    return BranchResponseDTO.builder()
        .id(entity.getId())
        .name(entity.getName())
        .address(entity.getAddress())
        .phone(entity.getPhone())
        .email(entity.getEmail())
        .isActive(entity.isActive())
        .createdAt(entity.getCreatedAt())
        .updatedAt(entity.getUpdatedAt())
        .build();
}
```
* **Lợi ích:** Dev tận mắt thấy vùng nhớ cấp phát trên Heap, tự do tùy biến che mờ dữ liệu (data masking), stacktrace chỉ thẳng dòng lỗi nếu có `null`.

---

## 6. CHUẨN HÓA PHÂN TRANG & API RESPONSE

Mọi API của hệ thống đều được bọc trong vỏ bọc chuẩn `ApiResponse<T>`.

### 6.1 DTO Phân trang Chuẩn SaaS: `PageResponse<T>`
Tạo tại `common/dto/PageResponse.java` để thay thế đối tượng `Page<T>` nặng nề của Spring Data JPA.

> ⛔ **Quy định bắt buộc:** **CẤM trả `Page<T>` thô của Spring Data JPA từ Controller.** Mọi API danh sách có phân trang **bắt buộc** trả về `ApiResponse<PageResponse<T>>` thông qua `PageResponse.from(page)` để đồng nhất hợp đồng JSON toàn hệ thống và tránh lặp code chuyển đổi trên Frontend.

```java
package com.carrental.car_rental_backend.common.dto;

import java.util.List;
import org.springframework.data.domain.Page;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class PageResponse<T> {
    private List<T> items;
    private int pageNumber;
    private int pageSize;
    private long totalElements;
    private int totalPages;
    private boolean isLast;

    public static <T> PageResponse<T> from(Page<T> page) {
        return PageResponse.<T>builder()
            .items(page.getContent())
            .pageNumber(page.getNumber())
            .pageSize(page.getSize())
            .totalElements(page.getTotalElements())
            .totalPages(page.getTotalPages())
            .isLast(page.isLast())
            .build();
    }
}
```

### 6.2 Chuẩn Tìm kiếm Động Nhiều Tiêu chí (`Specification<T>`) & Chống lặp `countQuery`

Để giải quyết đồng thời 2 vấn đề thực tế: (1) lỗi ký tự đại diện `%`, `_` trong SQL `LIKE` và (2) các câu `@Query` dài đầy `(:param IS NULL OR ...)` phải copy-paste thêm 1 đoạn `countQuery` dễ lệch số trang, dự án thống nhất kết hợp **2 lớp tiện ích thuần (stateless)** đặt tại `common/util/`:

1. **`SearchKeywordUtils` — Chuẩn hóa chuỗi & Escape `LIKE` thống nhất 1 chuẩn duy nhất:**
   - **Bản chất SQL:** Trong toán tử `LIKE`, dấu `%` khớp mọi chuỗi và dấu `_` khớp 1 ký tự bất kỳ (tương tự ký tự đại diện trong Regex bên Frontend). Nếu người dùng gõ `%` hoặc `user_01` mà không escape, câu truy vấn sẽ trả sai kết quả hoặc lôi toàn bộ bảng.
   - **Quy ước chung:** Mọi thao tác làm sạch từ khóa đều gọi qua `SearchKeywordUtils`:
     - `blankToNull(value)`: chuyển `null` / chuỗi rỗng / toàn khoảng trắng thành `null`; ngược lại `trim()`.
     - `escapeLike(keyword)` / `toContainsPattern(keyword)`: thay thế đúng thứ tự **`!` → `!!`**, **`%` → `!%`**, **`_` → `!_`** rồi dùng thống nhất mệnh đề **`ESCAPE '!'`** trong SQL/Criteria.
2. **`SpecificationUtils` + `JpaSpecificationExecutor<T>` — Ghép bộ lọc động như xếp hình Lego:**
   - **Khi nào dùng:** Mọi API tìm kiếm nhiều tiêu chí động (như `Tenant`, và bắt buộc cho các module nhiều bộ lọc sắp tới như `Vehicle`, `Customer`, `Booking`).
   - **Lợi ích cốt lõi:**
     - **Tự động sinh `COUNT` khớp 100% với `SELECT`:** Không bao giờ phải viết tay hay copy-paste lại mệnh đề `WHERE` trong `countQuery`.
     - **SQL sạch & thân thiện Index:** Tiêu chí nào client không truyền (`null`/blank) thì tự động biến mất khỏi mệnh đề `WHERE`.
     - **An toàn 100% trước SQL Injection:** Hibernate tự bind toàn bộ tham số qua JDBC `PreparedStatement`.
     - **Giấu kín `LIKE` + `ESCAPE '!'` vào 1 chỗ duy nhất:** Các mảnh ghép dùng chung như `equalIfPresent(fieldName, value)` và `containsIgnoreCaseAny(keyword, fieldNames...)` gọi sẵn `SearchKeywordUtils` bên trong — Service chỉ việc lắp ghép đọc như tiếng Anh.
   - **Chuẩn cú pháp Spring Boot 4.0.7 (Spring Data JPA 4.0):**
     - Luôn dùng **`Specification.unrestricted()`** khi tiêu chí rỗng *(⛔ không dùng `Specification.where(null)` đã lỗi thời ở Spring Data JPA 4)*.
     - Ghép nhiều điều kiện bằng **`Specification.allOf(...)`** *(AND)* hoặc **`Specification.anyOf(...)`** *(OR)*.
3. **Chiến lược tách 2 bước cho danh sách có đếm bảng con (bỏ `LEFT JOIN ... GROUP BY` + lặp `countQuery`):**
   - Với màn hình phân trang vừa lọc bảng chính vừa hiển thị số lượng bản ghi con (ví dụ: danh sách chi nhánh kèm `vehicleCount`), không ép `LEFT JOIN ... GROUP BY` vào cùng 1 câu SQL phân trang nếu không cần thiết:
     - **Bước 1:** Dùng `Specification<Entity>` phân trang lấy đúng **10–20 bản ghi** của trang hiện tại (Spring tự sinh `COUNT`, truy vấn siêu nhẹ).
     - **Bước 2:** Chạy đúng **1 câu query tổng hợp nhỏ** `SELECT parent_id, COUNT(id) ... WHERE parent_id IN (:pageIds) GROUP BY parent_id` rồi ghép số đếm vào DTO trên Java.
4. **3 lưu ý an toàn bắt buộc khi dùng `Specification`:**
   - Tham số tên trường truyền vào `root.get("...")` phải là **tên thuộc tính Java trên Entity** (`isActive`, `createdAt`), không phải tên cột `snake_case` dưới DB → bắt buộc viết test chạy truy vấn thật để bắt ngay lỗi gõ sai tên trường.
   - Khi có `JOIN` quan hệ `1-N`, cân nhắc `query.distinct(true)` để tránh trùng bản ghi.
   - Luôn bảo đảm điều kiện cô lập `tenant_id` (qua cơ chế cô lập tầng dùng chung và/hoặc điều kiện `tenantId`).

> 🔍 **Từ khóa tra cứu:** `"Spring Data JPA 4 Specification unrestricted allOf"`, `"JPA CriteriaBuilder like escape character"`, `"SQL LIKE escape wildcard PostgreSQL"`.

---

## 7. BỐN THIẾT LUẬT GIAO DỊCH (@TRANSACTIONAL)

### 📌 THIẾT LUẬT 1: Đặt đúng tầng & Đúng import
- Luôn import **`org.springframework.transaction.annotation.Transactional`** (⛔ cấm dùng `jakarta.transaction.Transactional` vì không hỗ trợ `readOnly = true`).
- `@Transactional` **BẮT BUỘC** đặt trên method cụ thể tại tầng **Service Impl**. Cấm đặt trên Controller *(chỉ cho phép đặt trên Repository với ngoại lệ đặc biệt như bulk `@Modifying` query hoặc custom read-only query tách biệt khỏi write transaction)*.

### 📌 THIẾT LUẬT 2: Phân định Đọc (`readOnly = true`) vs Ghi (`@Transactional` trơn)
- **Hàm chỉ đọc dữ liệu** (`get...`, `find...`, `list...`, `search...`) **BẮT BUỘC** khai báo:
  ```java
  @Transactional(readOnly = true)
  ```
  - *Ý nghĩa Java Core / Hibernate:* Tắt chế độ Dirty Checking (không chụp snapshot entity để so sánh thay đổi), tiết kiệm RAM Heap và giải phóng Connection HikariCP nhanh nhất.
- **Hàm có ghi DB** (thêm / sửa / xóa) thống nhất dùng **`@Transactional`** trơn — **không cần** ghi dài `rollbackFor = Exception.class`.

### 📌 THIẾT LUẬT 3: Cấm ôm Connection "buôn chuyện"
- **TUYỆT ĐỐI KHÔNG** đặt xử lý **IO / đọc ghi file**, **gọi mạng / API bên thứ ba** (gửi Email, quét OCR, cổng thanh toán, upload S3), hoặc **tác vụ CPU nặng** (như `BCrypt` băm/kiểm tra mật khẩu mất 50–100ms) bên trong `@Transactional`.
- HikariCP pool chỉ có 10 connection. Nếu một luồng giữ connection để chờ mạng hoặc băm mật khẩu, toàn bộ hệ thống sẽ bị nghẽn (`ConnectionTimeoutException`).
- *Cách làm chuẩn:* Chạy phần IO / mạng / `BCrypt` **ngoài Transaction** trước, sau đó mới mở Transaction ngắn cho riêng đoạn đọc/ghi DB bằng `TransactionTemplate` (như `AuthServiceImpl.login()`).

### 📌 THIẾT LUẬT 4: An toàn Rollback (Java Compiler bảo chứng 100%)
Để `@Transactional` trơn tự động rollback an toàn 100% mọi lỗi mà không cần `rollbackFor = Exception.class`, **toàn bộ đội ngũ bắt buộc tuân thủ 3 điều kiện cứng**:
1. **Cấm khai báo `throws <CheckedException>` trên chữ ký hàm Service:** Mọi Checked Exception (ví dụ `IOException`, `GeneralSecurityException` khi mã hóa AES-256) phải được bắt và bọc ngay sang `throw new AppException(...)` (kế thừa `RuntimeException`).
2. **Cấm dùng `@SneakyThrows` của Lombok:** Tránh trường hợp Checked Exception bị lén ném ra ngoài mà không có chữ `throws`, làm Spring bỏ sót rollback.
3. **Cấm `try-catch` nuốt lỗi bên trong `@Transactional`:** Spring AOP Proxy đứng bọc bên ngoài cửa hàm chỉ kích hoạt rollback khi ngoại lệ bay thoát ra ngoài; nếu bắt rồi nuốt đi sẽ khiến transaction `commit()` sai hoặc ném `UnexpectedRollbackException`.

> 💡 **Bản chất Java Core:** `@Transactional` mặc định rollback khi gặp **tất cả `RuntimeException` và `Error`** — tức là tự động bắt trọn vẹn cả **`AppException` nghiệp vụ** lẫn **toàn bộ lỗi DB/Hibernate bắn lên** (`DataAccessException`, `DataIntegrityViolationException`, `ObjectOptimisticLockingFailureException`...). Ngoại lệ duy nhất không tự rollback là **Checked Exception** (ví dụ `IOException` đọc/ghi file) — nhưng các tác vụ đọc/ghi file IO, gọi mạng hay `BCrypt` vốn đã bị **cấm tuyệt đối đặt trong `@Transactional`** theo Thiết luật 3; còn nếu phát sinh Checked Exception nhẹ trên RAM (như mã hóa AES-256) thì bắt buộc `catch` và bọc ngay sang `AppException`. Khi hàm Service không có `throws` và không dùng `@SneakyThrows`, Java Compiler bảo chứng 100% mọi lỗi thoát ra đều tự động rollback!

### 📌 QUY CHUẨN ĐI KÈM: Dùng `flush()`, Tắt `open-in-view` & Log SQL chuẩn
1. **Quy tắc gọi `flush()` / `saveAndFlush()`:**
   - **Chỉ dùng khi thực sự cần:** (a) cần đọc ngay giá trị do Hibernate/DB sinh lúc đẩy SQL (`@CreationTimestamp`, `@UpdateTimestamp`, `@Version` tăng +1) để map DTO trả về trước khi kết thúc `@Transactional`; hoặc (b) sau `DELETE` rồi `INSERT` lại trong cùng 1 transaction dễ đụng ràng buộc `UNIQUE`.
   - **Không gọi `flush()` thừa:** Không tự `flush()` sau mọi lệnh ghi nếu phía sau không đọc trường mới sinh từ DB (hoặc chỉ gọi tiếp truy vấn JPQL liên quan — Hibernate mặc định `FlushModeType.AUTO` đã tự đẩy thay đổi trước khi chạy JPQL), tránh làm mất lợi thế Write-Behind của Hibernate.
2. **Bắt buộc tắt OSIV (`spring.jpa.open-in-view: false`):**
   - Không giữ Persistence Context sống tới lúc trả HTTP response, giúp phát hiện sớm lỗi quên `@Transactional` và tránh nguy cơ giữ kết nối HikariCP kéo dài khi có truy vấn chạy ngoài Transaction.
3. **Chỉ bật 1 kênh log SQL chuẩn Logger — Tắt `show-sql: false`, giữ `logging.level.org.hibernate.SQL: DEBUG`:**
   - **⛔ Không bật `spring.jpa.show-sql: true`** (in thô bằng `System.out.println`, không có timestamp, không có tên Thread, không qua Logger để ghi file hay đẩy về ELK/Loki, và in trùng 2 lần nếu bật kèm Logger).
   - **✅ Dùng `logging.level.org.hibernate.SQL: DEBUG`** qua hệ thống SLF4J/Logback chuẩn (đủ timestamp, tên Thread, dễ tắt sạch khi lên Production bằng cách đổi sang `INFO`; khi cần soi giá trị tham số `?` thì bật thêm `org.hibernate.orm.jdbc.bind: TRACE`).

---

## 8. QUY CHUẨN VALIDATION & BẮT LỖI

```
[ Request từ Client ]
         │
         ▼
[ Controller: @Valid ] ── (Sai format) ──► GlobalExceptionHandler (400 Bad Request)
         │ (Đúng format)
         ▼
[ Service: Guard Clause ] ── (Sai nghiệp vụ) ──► throw new AppException(ErrorCode.XYZ)
```

1. **Validation Định dạng (Format):**
   - Dùng Jakarta Bean Validation trên DTO: `@NotBlank`, `@Size`, `@Email`, `@Pattern`, `@NotNull`, `@Min`.
   - Đặt `@Valid` trước tham số Request DTO ở Controller.
2. **Validation Nghiệp vụ (Business Rule):**
   - Viết Guard Clause ở đầu hàm Service.
   - Khi vi phạm: `throw new AppException(ErrorCode.BRANCH_NAME_ALREADY_EXISTS);`
   - Tuyệt đối không trả về null hoặc boolean `false` để biểu thị lỗi nghiệp vụ.

---

## 9. AN TOÀN ĐA LUỒNG & QUẢN LÝ BỘ NHỚ

1. **Service và Controller là Singleton:**
   - Spring chỉ khởi tạo duy nhất 1 Instance của Controller và Service chạy chung cho hàng triệu request.
   - **CẤM:** Không được khai báo biến có trạng thái (stateful instance variables) trong Service/Controller. Mọi biến xử lý phải là biến cục bộ (Local Variables) nằm trên Stack của từng Thread.
2. **Dọn dẹp `ThreadLocal`:**
   - Khi sử dụng `ThreadLocal` (như `TenantContext`), bắt buộc phải gọi `.remove()` trong khối `finally` của Filter/Interceptor sau khi kết thúc request để chống rò rỉ bộ nhớ (Memory Leak) trong Thread Pool của Tomcat.

---

## 10. QUY CHUẨN PHÂN QUYỀN (`@PREAUTHORIZE`) & TỰ ĐỘNG ĐỒNG BỘ DANH MỤC QUYỀN

Để tương thích hoàn toàn với mô hình **Dynamic RBAC** (chủ nhà xe tự tạo vai trò tùy chỉnh trong DB mà không phải sửa code hay build lại) và tránh lệch giữa Code với bảng `permissions`, dự án áp dụng 3 nguyên tắc:

1. **Phân biệt rõ `hasRole(...)` vs `hasAuthority(...)`:**
   - **`hasRole('SUPER_ADMIN')` / `hasRole('TENANT_ADMIN')`:** Chỉ dùng cho API quản trị nền tảng hoặc đặc quyền cố định của chủ nhà xe (như `TenantController`, `TenantConfigController`, `TenantProfileController`).
   - **`hasAuthority(PermissionConstant.XXX)`:** **Bắt buộc** dùng cho mọi API nghiệp vụ nhân viên (`User`, `Branch`, `Vehicle`, `Customer`, `Booking`, `Report`...). **⛔ CẤM** viết cứng `hasRole('STAFF')` hay `hasRole('SALE')` trên API nghiệp vụ — trong `RoleConstant`, `STAFF` và `SALE` chỉ dùng làm mã vai trò mặc định lúc khởi tạo/seed nhà xe mới.
2. **Mô hình Single Source of Truth 3 mảnh ghép (Tự đồng bộ Code → DB lúc khởi động):**
   - **`PermissionConstant`** (`common/constant/`): Chứa các hằng số `public static final String` (như `BRANCH_MANAGE = "branch:manage"`) để dùng được trong `@PreAuthorize(...)` *(Java yêu cầu tham số Annotation phải là compile-time constant `String`)*.
   - **`SystemPermission`** (`common/constant/`, `enum`): Khai báo đầy đủ 4 cột của bảng `permissions` (`code` tham chiếu từ `PermissionConstant`, `name`, `category`, `description`). Phải có Unit Test bảo đảm 100% hằng số trong `PermissionConstant` đều xuất hiện trong `SystemPermission`.
   - **`PermissionSyncRunner`** (implements `ApplicationRunner`): Tự chạy 1 lần lúc Spring Boot khởi động, duyệt `SystemPermission.values()` và thực thi PostgreSQL Upsert (`INSERT ... ON CONFLICT (code) DO UPDATE SET ...`).
     - An toàn đa instance (idempotent 100%); **không tự `DELETE`** quyền cũ khỏi DB để tránh lỗi khóa ngoại `role_permissions`.
     - Gắn `@ConditionalOnProperty` để có thể tắt ở các test slice không kết nối DB.
3. **Quy trình thêm quyền mới theo Feature (YAGNI):**
   - Chỉ khai báo quyền cho các tính năng thực sự đang triển khai (không tạo trước "quyền ma" cho tương lai).
   - Khi phát triển nhánh feature có phát sinh quyền mới: thống nhất tên mã chuẩn `<module>:<action>` lúc chốt Spec → thêm 1 dòng vào `PermissionConstant` + `SystemPermission` ngay trong nhánh feature đó → bật app là DB tự đồng bộ *(không cần viết thêm file Flyway SQL riêng để tránh trùng số phiên bản migration giữa các nhánh song song)*.

> 🔍 **Từ khóa tra cứu:** `"Spring Boot ApplicationRunner seed database"`, `"PostgreSQL INSERT ON CONFLICT DO UPDATE upsert"`, `"Spring Security PreAuthorize SpEL constant"`.

