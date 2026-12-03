# 📘 CẨM NANG TRIỂN KHAI: TỐI ƯU TÌM NHÂN VIÊN & API LOOKUP CHO SUPER ADMIN

> **Phạm vi:** Module `account` (`UserController`, `SuperAdminUserController`, `UserService`, `UserRepository`, DTOs)  
> **Nguyên tắc:** Không sinh code sẵn — Dev tự đọc bản đồ logic, nắm bản chất SQL/Spring Security và tự gõ từng dòng.

---

## 1. BỨC TRANH TOÀN CẢNH & ẨN DỤ ĐỜI SỐNG

Hệ thống có **2 luồng tìm kiếm tài khoản hoàn toàn tách biệt về quyền hạn và phạm vi dữ liệu**:

1. **Chủ nhà xe (`TENANT_ADMIN`) tìm nhân sự nội bộ:**
   - *Ẩn dụ:* Giám đốc chi nhánh cầm danh bạ nội bộ của công ty mình. Chỉ nhìn thấy nhân viên thuộc `tenant_id` của mình.
   - Gồm 2 API:
     - `GET /api/v1/users`: Bảng quản lý đầy đủ (phân trang, lọc theo role/trạng thái, đếm số chi nhánh).
     - `GET /api/v1/users/options` *(API nhẹ mới)*: Dùng cho ô Dropdown / Autocomplete chọn nhanh nhân viên đang hoạt động (không chạy `COUNT(*)`, không đếm chi nhánh tránh N+1 Query).
2. **Super Admin tìm tài khoản trên toàn hệ thống (`SUPER_ADMIN`):**
   - *Ẩn dụ:* Cục Quản lý Cư dân toàn quốc tìm kiếm người dùng để chỉ định làm Chủ nhà xe mới.
   - **Tách Controller riêng (`SuperAdminUserController`):** Đứng độc lập, khóa bằng `@PreAuthorize("hasRole('SUPER_ADMIN')")`. Không đọc `TenantContext.getTenantId()`, tự động loại bỏ tài khoản `is_super_admin = true` và tài khoản bị khóa `is_active = false`.

---

## 2. LỘ TRÌNH 4 CHẶNG TRIỂN KHAI

### 🔧 CHẶNG 1: SỬA 3 LỖI ĐANG ẨN TRONG `GET /api/v1/users`

1. **[`UserRepository.java`](../../../backend/src/main/java/com/carrental/car_rental_backend/account/repository/UserRepository.java) (Hàm `getUserWithFilters`):**
   - **Lỗi 1 (Sai tên bảng ở `isActive`):** Đổi `ut.is_active = :isActive` (ở cả `value` lẫn `countQuery`) thành **`u.is_active = :isActive`** (vì cột `is_active` nằm trên bảng `users`, không nằm trên `user_tenants`).
   - **Lỗi 2 (Null parameter PostgreSQL):** Ở cả `value` và `countQuery`, thay `:keyword IS NULL OR :keyword = ''` bằng **`CAST(:keyword AS TEXT) IS NULL`** và bọc **`CAST(:keyword AS TEXT)`** trong các hàm `CONCAT('%', CAST(:keyword AS TEXT), '%')`.
2. **[`UserServiceImpl.java`](../../../backend/src/main/java/com/carrental/car_rental_backend/account/service/UserServiceImpl.java) (Hàm `getUsers`):**
   - Chuẩn hóa `keyword` trước khi truyền xuống Repository: Nếu `keyword != null && !keyword.isBlank()` thì `.trim()`, ngược lại gán `null`.
3. **[`UserController.java`](../../../backend/src/main/java/com/carrental/car_rental_backend/account/controller/UserController.java) (Hàm `getListUsers`):**
   - Đổi `@PageableDefault(size = 10, sort = "createdAt")` thành **`@PageableDefault(size = 10, sort = "created_at", direction = Sort.Direction.DESC)`** (vì Native Query yêu cầu tên cột DB `snake_case`, nếu để `createdAt` PostgreSQL sẽ báo lỗi thiếu cột).

---

### 📦 CHẶNG 2: TẠO DTO & PROJECTION (`account/dto/`)

#### 2.1 Cho API nhẹ của Chủ nhà xe (`GET /api/v1/users/options`):
- **`UserOptionResponseDTO.java`:**
  - Annotations: `@Getter`, `@Setter`, `@NoArgsConstructor`, `@AllArgsConstructor`, `@Builder`.
  - Các trường gọn nhẹ: `id` (`UUID`), `fullname` (`String`), `email` (`String`), `phone` (`String`), `avatarUrl` (`String`), `roleCode` (`String`).
- **`UserOptionProjection.java`** *(Interface Projection cho Native Query tránh N+1)*:
  - Các getter khớp cột SQL: `getId()`, `getFullname()`, `getEmail()`, `getPhone()`, `getAvatarUrl()`, `getRoleCode()`.

#### 2.2 Cho API tìm kiếm toàn hệ thống của Super Admin (`GET /api/v1/super-admin/users`):
- **`SuperAdminUserLookupResponseDTO.java`:**
  - Annotations: `@Getter`, `@Setter`, `@NoArgsConstructor`, `@AllArgsConstructor`, `@Builder`.
  - Các trường: `id` (`UUID`), `email` (`String`), `fullname` (`String`), `phone` (`String`), `avatarUrl` (`String`), `createdAt` (`Instant`).
  - *(Cấm tuyệt đối đưa `passwordHash` hoặc `currentSessionId` vào DTO này!).*

---

### 🗄️ CHẶNG 3: BỔ SUNG QUERY TRONG `UserRepository.java`

#### 3.1 Query nhẹ cho Chủ nhà xe (`searchTenantUserOptions`):
- **Signature:** `List<UserOptionProjection> searchTenantUserOptions(@Param("tenantId") UUID tenantId, @Param("keyword") String keyword, @Param("branchId") UUID branchId);`
- **Cấu trúc SQL (`nativeQuery = true`):**
  - `SELECT DISTINCT`: `u.id, u.full_name AS fullname, u.email, u.phone, u.avatar_url, r.code AS role_code`
  - `FROM users u`:
    - `INNER JOIN user_tenants ut ON u.id = ut.user_id`
    - `INNER JOIN roles r ON ut.role_id = r.id`
    - `LEFT JOIN user_branches ub ON ub.user_id = u.id AND ub.tenant_id = :tenantId AND ub.status = 1` *(chỉ dùng nếu có lọc `:branchId`)*
  - `WHERE`:
    - `ut.tenant_id = :tenantId`
    - `AND u.is_active = true` *(chỉ gợi ý nhân viên đang hoạt động)*
    - `AND (:branchId IS NULL OR ub.branch_id = :branchId)`
    - `AND (CAST(:keyword AS TEXT) IS NULL OR u.full_name ILIKE CONCAT('%', CAST(:keyword AS TEXT), '%') OR u.email ILIKE CONCAT('%', CAST(:keyword AS TEXT), '%') OR u.phone LIKE CONCAT('%', CAST(:keyword AS TEXT), '%'))`
  - `ORDER BY u.full_name ASC`
  - `LIMIT 20` *(Khóa trần số lượng trả về ở DB để tìm nhanh siêu nhẹ, không cần `countQuery`).*
  - *(Lưu ý PostgreSQL: Nếu dùng `SELECT DISTINCT` + `ORDER BY u.full_name`, cột `u.full_name` đã nằm trong `SELECT` nên PostgreSQL cho phép bình thường!)*

#### 3.2 Query toàn hệ thống cho Super Admin (`searchGlobalUsersForAdmin`):
- **Signature:** `Page<User> searchGlobalUsersForAdmin(@Param("keyword") String keyword, Pageable pageable);`
- **Cấu trúc SQL (`value` + `countQuery`, `nativeQuery = true`):**
  - `SELECT u.* FROM users u` *(và `SELECT COUNT(*) FROM users u` cho `countQuery`)*
  - `WHERE u.is_active = true` *(loại tài khoản bị khóa/deactive)*
    - `AND COALESCE(u.is_super_admin, false) = false` *(loại bỏ Super Admin khỏi danh sách chọn làm chủ nhà xe!)*
    - `AND (CAST(:keyword AS TEXT) IS NULL OR u.full_name ILIKE CONCAT('%', CAST(:keyword AS TEXT), '%') OR u.email ILIKE CONCAT('%', CAST(:keyword AS TEXT), '%') OR u.phone LIKE CONCAT('%', CAST(:keyword AS TEXT), '%'))`
  - *Giải thích `COALESCE(u.is_super_admin, false) = false`:* Trong `V1__init_schema.sql`, cột `is_super_admin` không có `NOT NULL` (chỉ có `DEFAULT FALSE`), nên dùng `COALESCE` bảo vệ trường hợp bản ghi có giá trị `NULL` vẫn được coi là `false`!

---

### 🧠 CHẶNG 4: SERVICE & CONTROLLER

#### 4.1 Tầng Service (`UserService` & `UserServiceImpl`)
1. **`List<UserOptionResponseDTO> searchUserOptions(String keyword, UUID branchId)`:**
   - Lấy `tenantId` từ `TenantContext.getTenantId()`, kiểm tra `null` $\rightarrow$ ném `BAD_REQUEST`.
   - Chuẩn hóa `keyword` (`trim()` hoặc `null` nếu rỗng).
   - Gọi `userRepository.searchTenantUserOptions(tenantId, normalizedKeyword, branchId)` rồi map `stream().map(...).toList()` sang `UserOptionResponseDTO`.
2. **`Page<SuperAdminUserLookupResponseDTO> searchGlobalUsers(String keyword, Pageable pageable)`:**
   - **KHÔNG lấy `TenantContext.getTenantId()`** (vì Super Admin có `tenantId == null`!).
   - Chuẩn hóa `keyword` (`trim()` hoặc `null` nếu rỗng).
   - Gọi `userRepository.searchGlobalUsersForAdmin(normalizedKeyword, pageable)`.
   - Dùng `Page.map(...)` chuyển từng `User` sang `SuperAdminUserLookupResponseDTO`.

#### 4.2 Tầng Controller
1. **Trong [`UserController.java`](../../../backend/src/main/java/com/carrental/car_rental_backend/account/controller/UserController.java) (vẫn giữ `@PreAuthorize("hasAuthority('account:manage')")`):**
   - Thêm endpoint `@GetMapping("/api/v1/users/options")` nhận `@RequestParam(required = false) String keyword`, `@RequestParam(required = false) UUID branchId` $\rightarrow$ trả `ResponseEntity<ApiResponse<List<UserOptionResponseDTO>>>`.
   - **⚠️ Cạm bẫy Spring MVC Path Conflict:** `/api/v1/users/options` và `/api/v1/users/{id}` — vì `{id}` có kiểu `UUID`, nên nếu không cẩn thận trong các phiên bản Spring cũ, chữ `"options"` có thể bị khớp nhầm vào `{id}` (và ném `MethodArgumentTypeMismatchException`)! Trong Spring Boot 3+/4+, đường dẫn tĩnh `/options` luôn được ưu tiên khớp trước biến `{id}`, nhưng nên đặt hàm `/options` lên **trước** `/{id}` cho dễ đọc và chắc chắn!
2. **Tạo mới `account/controller/SuperAdminUserController.java`:**
   - Annotations class: `@RestController`, `@RequestMapping("/api/v1/super-admin/users")`, `@RequiredArgsConstructor`, **`@PreAuthorize("hasRole('SUPER_ADMIN')")`**.
   - Endpoint `@GetMapping`:
     - Tham số: `@RequestParam(required = false) String keyword`, `@PageableDefault(size = 10, sort = "created_at", direction = Sort.Direction.DESC) Pageable pageable`.
     - Khi `keyword` rỗng/null, mặc định trả về trang 0 gồm **10 user mới nhất theo `created_at DESC`**.
     - Trả về `ResponseEntity<ApiResponse<Page<SuperAdminUserLookupResponseDTO>>>`.

---

## 3. TỪ KHÓA GOOGLE HỖ TRỢ
- `"Spring Security @PreAuthorize hasRole SUPER_ADMIN"`
- `"PostgreSQL COALESCE boolean false null"`
- `"Spring Data JPA native query Page created_at sort"`
- `"PostgreSQL ILIKE CONCAT CAST AS TEXT"`

