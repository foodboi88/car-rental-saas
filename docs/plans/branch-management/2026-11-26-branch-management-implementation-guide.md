# 📘 CẨM NANG HƯỚNG DẪN TỰ CODE: MODULE QUẢN LÝ CHI NHÁNH (`BRANCH`)

> **Tài liệu nguồn:** [`onboarding.md`](../../overviews/onboarding.md) (Mục 9.3), [`Database-Schema.md`](../../overviews/Database-Schema.md), [`JAVA_SPRING_CODE_CONVENTIONS.md`](../../tutorials/JAVA_SPRING_CODE_CONVENTIONS.md)  
> **Quy chuẩn đào tạo:** Không sinh code sẵn — Dev tự đọc bản đồ logic, tra từ khóa và tự gõ từng dòng code để làm chủ Java Core & Spring Boot.

---

## 1. BỨC TRANH TOÀN CẢNH & ẨN DỤ ĐỜI SỐNG

* **Quản lý chuỗi bãi xe (Multi-Branch):** Chủ nhà xe (`TENANT_ADMIN`) cần mở mới, chỉnh sửa thông tin, theo dõi số lượng xe tại từng bãi, tạm ngưng hoạt động hoặc đóng cửa chi nhánh.
* **Quota Gói cước (Chống mở tràn lan theo gói thuê bao):**
  - *Ẩn dụ:* Giống như thuê gian hàng trên Sapo/KiotViet. Gói **Miễn phí (`FREE`)** chỉ cho mở tối đa **1 bãi xe**; gói **Cơ bản (`BASIC`)** tối đa **3 bãi xe**; gói **Nâng cao (`PRO`)** tối đa **10 bãi xe**; gói **Doanh nghiệp (`ENTERPRISE`)** không giới hạn.
  - Phải kiểm tra trần Quota ở **cả 2 cửa**: khi **Tạo mới chi nhánh** VÀ khi **Mở khóa hoạt động trở lại** (`isActive: false -> true`) để tránh chiêu "tắt tạm chi nhánh cũ để tạo chi nhánh mới lách luật".
* **Safety Guard khi Xóa mềm (Soft Delete):**
  - *Ẩn dụ:* Bạn muốn đóng cửa một bãi đỗ xe, nhưng bên trong bãi vẫn còn 5 chiếc xe đang khai thác hoặc 2 hợp đồng khách sắp đến lấy xe (`HOLD`/`CONFIRMED`/`HANDED_OVER`). Không thể "khóa cửa nhốt xe" được!
  - Bắt buộc phải kiểm tra: còn xe đang hoạt động (`vehicles.status != 5`) hoặc còn đơn thuê đang chạy (`bookings.status IN (1, 2, 3)`) $\rightarrow$ Chặn ngay, yêu cầu điều xe/xử lý hết đơn trước khi đóng chi nhánh.

---

## 2. LỘ TRÌNH TRIỂN KHAI & CẤU TRÚC FILE (ENTITY $\rightarrow$ DTO $\rightarrow$ REPO $\rightarrow$ SERVICE $\rightarrow$ CONTROLLER)

### 📁 Cây thư mục mục tiêu (`com.carrental.car_rental_backend.branch`):
```text
branch/
├── controller/
│   └── BranchController.java
├── dto/
│   ├── CreateBranchRequestDTO.java
│   ├── UpdateBranchRequestDTO.java
│   ├── UpdateBranchStatusRequestDTO.java
│   ├── BranchResponseDTO.java
│   └── BranchWithVehicleCountProjection.java   (Interface Projection cho Native Query)
├── entity/
│   └── Branch.java                              (Cập nhật thêm Timestamp annotations)
├── repository/
│   └── BranchRepository.java
└── service/
    ├── BranchService.java
    └── impl/
        └── BranchServiceImpl.java
```

---

### BƯỚC 1: CẬP NHẬT ENTITY (`branch/entity/Branch.java`)
* **Mục tiêu:** Tự động sinh thời gian tạo/sửa khi Hibernate `INSERT`/`UPDATE`.
* **Thay đổi cần làm:**
  - Gắn `@CreationTimestamp` (`org.hibernate.annotations.CreationTimestamp`) lên trường `createdAt`.
  - Gắn `@UpdateTimestamp` (`org.hibernate.annotations.UpdateTimestamp`) lên trường `updatedAt`.
  - Bổ sung `@Builder.Default` và gán `= true;` lên trường `private boolean isActive = true;` để khi dùng `Branch.builder()...build()`, mặc định chi nhánh mới luôn `active = true` nếu không truyền vào.
* **Giải ảo Java Core:** `@CreationTimestamp` là Hibernate Annotation (không phải JPA chuẩn), nó móc vào sự kiện pre-persist của Hibernate Session để tự gọi `Instant.now()` trước khi bắn SQL `INSERT`.

---

### BƯỚC 2: THIẾT KẾ CÁC FILE DTO (`branch/dto/`)

#### 2.1 `CreateBranchRequestDTO.java`
- **Annotations class:** `@Getter`, `@Setter`, `@NoArgsConstructor`, `@AllArgsConstructor`, `@Builder`.
- **Các trường & Validation:**
  - `name` (`String`): `@NotBlank(message = "Tên chi nhánh không được để trống")`, `@Size(max = 255, message = "...")`.
  - `address` (`String`): Không bắt buộc (hoặc `@Size(max = 500)`).
  - `phone` (`String`): `@Pattern(regexp = "^(0|\\+84)[0-9]{8,10}$", message = "Số điện thoại chi nhánh không hợp lệ")` *(lưu ý: số bàn như `0241000001` có 10 số, số di động 10 số, tổng cộng sau `0` là 8–10 chữ số)*.
  - `email` (`String`): `@Email(message = "Email chi nhánh không đúng định dạng")`.
  - `latitude` (`BigDecimal`): `@DecimalMin(value = "-90.0")`, `@DecimalMax(value = "90.0")`.
  - `longitude` (`BigDecimal`): `@DecimalMin(value = "-180.0")`, `@DecimalMax(value = "180.0")`.

#### 2.2 `UpdateBranchRequestDTO.java`
- **Annotations class:** `@Getter`, `@Setter`, `@NoArgsConstructor`, `@AllArgsConstructor`.
- **Các trường & Validation:**
  - Giống `CreateBranchRequestDTO` (`name`, `address`, `phone`, `email`, `latitude`, `longitude`).
  - *(Không cho phép gửi `tenantId` từ client để chống IDOR; không cho đổi `isActive` bừa bãi ở đây nếu muốn tách riêng sang API `PATCH /status`, hoặc nếu cho phép sửa `isActive` thì phải kiểm tra Quota khi đổi từ `false -> true`)*. Khuyến nghị: giữ tách bạch — `PUT` chỉ sửa thông tin hành chính (`name`, `address`, `phone`, `email`, `latitude`, `longitude`), còn bật/tắt trạng thái dùng `PATCH /status`.

#### 2.3 `UpdateBranchStatusRequestDTO.java`
- **Annotations class:** `@Getter`, `@Setter`, `@NoArgsConstructor`, `@AllArgsConstructor`.
- **Thuộc tính:** `private Boolean isActive;` kèm `@NotNull(message = "Trạng thái hoạt động không được để trống")`.
  *(Nhớ dùng `Boolean` viết hoa, không dùng `boolean` thường để `@NotNull` hoạt động đúng khi thiếu field JSON).*

#### 2.4 `BranchResponseDTO.java`
- **Annotations class:** `@Getter`, `@Setter`, `@NoArgsConstructor`, `@AllArgsConstructor`, `@Builder`.
- **Các trường trả về cho Frontend:**
  - `id` (`UUID`), `name` (`String`), `address` (`String`), `phone` (`String`), `email` (`String`), `latitude` (`BigDecimal`), `longitude` (`BigDecimal`), `isActive` (`Boolean`), **`vehicleCount` (`Long`)**, `createdAt` (`Instant`), `updatedAt` (`Instant`).
  - *Lưu ý bảo mật:* **Không** trả `tenantId` nếu không cần thiết, hoặc giữ DTO sạch sẽ đúng danh sách trên.

#### 2.5 `BranchWithVehicleCountProjection.java` (Interface Projection)
- **Bản chất Spring Data JPA:** Khi viết Native SQL Query có `LEFT JOIN` + `COUNT(...) AS vehicleCount`, JPA không tự map thẳng cột đếm vào Entity `Branch` được. Thay vì hứng `Page<Object[]>` (rất dễ sai thứ tự chỉ số mảng `row[0]`, `row[1]`), ta tạo một **Interface** khai báo các hàm getter khớp tên với alias cột trong câu SQL:
  - `UUID getId();`
  - `String getName();`
  - `String getAddress();`
  - `String getPhone();`
  - `String getEmail();`
  - `BigDecimal getLatitude();`
  - `BigDecimal getLongitude();`
  - `Boolean getIsActive();`
  - `Instant getCreatedAt();`
  - `Instant getUpdatedAt();`
  - `Long getVehicleCount();` *(Khớp alias `AS vehicleCount` trong SQL).*

---

### BƯỚC 3: THIẾT KẾ REPOSITORY (`branch/repository/BranchRepository.java`)

Bổ sung các method sau vào `BranchRepository` (giữ nguyên 4 method cũ đang có vì `AuthServiceImpl` và `UserServiceImpl` đang gọi!):

1. **Đếm chi nhánh đang hoạt động (phục vụ kiểm tra Quota):**
   - Signature: `long countByTenantIdAndIsActiveTrue(UUID tenantId);`
2. **Kiểm tra trùng tên khi Tạo mới (không phân biệt hoa/thường):**
   - Signature: `boolean existsByTenantIdAndNameIgnoreCase(UUID tenantId, String name);`
3. **Kiểm tra trùng tên khi Cập nhật (loại trừ chính chi nhánh đang sửa):**
   - Signature: `boolean existsByTenantIdAndNameIgnoreCaseAndIdNot(UUID tenantId, String name, UUID id);`
   - *Ý nghĩa:* Nếu đổi tên từ `"Cầu Giấy"` $\rightarrow$ `"Cầu Giấy"` (giữ nguyên tên cũ của chính nó), vẫn cho qua; nhưng đổi thành `"Đống Đa"` (trùng với chi nhánh khác trong nhà xe) $\rightarrow$ chặn ngay!
4. **Query gom nhóm lấy danh sách phân trang kèm `vehicleCount` (Tránh N+1 Query):**
   - Kiểu trả về: `Page<BranchWithVehicleCountProjection>`
   - Tên hàm gợi ý: `findBranchesWithFilters(@Param("tenantId") UUID tenantId, @Param("keyword") String keyword, @Param("isActive") Boolean isActive, Pageable pageable)`
   - **Cấu trúc SQL cần viết trong `@Query(..., countQuery = ..., nativeQuery = true)`:**
     - `SELECT`: Lấy các cột của bảng `branches` (`b.id`, `b.name`, ..., `b.updated_at`) và `COUNT(v.id) AS vehicleCount`.
     - `FROM branches b LEFT JOIN vehicles v ON v.branch_id = b.id AND v.tenant_id = :tenantId AND v.status != 5`
       *(Tại sao đặt `v.status != 5` ngay trong mệnh đề `ON` của `LEFT JOIN` chứ không đặt trong `WHERE`? Vì nếu đặt trong `WHERE`, các chi nhánh chưa có xe hoặc chỉ có xe `INACTIVE` sẽ bị loại khỏi kết quả luôn! Đặt trong `ON` giúp chi nhánh trống xe vẫn hiện lên với `vehicleCount = 0`).*
     - `WHERE b.tenant_id = :tenantId`
       - Lọc trạng thái: `AND (:isActive IS NULL OR b.is_active = :isActive)`
       - Lọc từ khóa (`name` hoặc `phone`): `AND (CAST(:keyword AS TEXT) IS NULL OR LOWER(b.name) LIKE LOWER(CONCAT('%', CAST(:keyword AS TEXT), '%')) OR b.phone LIKE CONCAT('%', CAST(:keyword AS TEXT), '%'))`
       - **⚠️ Bẫy PostgreSQL:** Luôn bọc `CAST(:keyword AS TEXT)` khi `:keyword` có thể `null`, nếu không PostgreSQL driver sẽ báo lỗi `could not determine data type of parameter`!
     - `GROUP BY b.id`
     - **`countQuery`:** Viết riêng một câu `SELECT COUNT(*) FROM branches b WHERE ...` (bỏ `LEFT JOIN` và `GROUP BY` để đếm tổng số trang siêu nhanh).
5. **Query Safety Guard khi Xóa mềm (`DELETE`):**
   - Đếm xe đang hoạt động tại chi nhánh:
     - `long countActiveVehicles(@Param("branchId") UUID branchId, @Param("tenantId") UUID tenantId);`
     - SQL: `SELECT COUNT(*) FROM vehicles WHERE branch_id = :branchId AND tenant_id = :tenantId AND status != 5`
   - Đếm đơn thuê đang chạy tại chi nhánh:
     - `long countActiveBookings(@Param("branchId") UUID branchId, @Param("tenantId") UUID tenantId);`
     - SQL: `SELECT COUNT(*) FROM bookings WHERE branch_id = :branchId AND tenant_id = :tenantId AND status IN (1, 2, 3)` *(1: HOLD, 2: CONFIRMED, 3: HANDED_OVER)*.

---

### BƯỚC 4: THUẬT TOÁN TẦNG SERVICE (`BranchService` & `BranchServiceImpl`)

Class `BranchServiceImpl` gắn `@Service`, `@RequiredArgsConstructor`, `@Slf4j`, `@Transactional(readOnly = true)` ở mức class. Tiêm (`private final`): `BranchRepository`, `TenantRepository`.

#### 4.1 Private Helper: `validateBranchQuota(UUID tenantId)`
- **Bước 1:** Gọi `tenantRepository.findById(tenantId)` $\rightarrow$ Không thấy ném `AppException(ErrorCode.RESOURCE_NOT_FOUND, "Không tìm thấy thông tin nhà xe")`.
- **Bước 2:** Dùng Java 21 `switch` expression quy đổi `tenant.getPlanTier()` ra hạn mức `int maxBranches`:
  - `FREE` $\rightarrow$ `1`
  - `BASIC` $\rightarrow$ `3`
  - `PRO` $\rightarrow$ `10`
  - `ENTERPRISE` $\rightarrow$ `Integer.MAX_VALUE`
- **Bước 3:** Gọi `long currentActiveCount = branchRepository.countByTenantIdAndIsActiveTrue(tenantId);`.
- **Bước 4:** Nếu `currentActiveCount >= maxBranches` $\rightarrow$ Ném `AppException(ErrorCode.BAD_REQUEST, "Nhà xe đã đạt giới hạn tối đa " + maxBranches + " chi nhánh của gói hiện tại. Vui lòng nâng cấp gói!")`.

#### 4.2 `getBranches(String keyword, Boolean isActive, Pageable pageable)` — `@Transactional(readOnly = true)`
- **Bước 1:** Lấy `tenantId` từ `TenantContext.getTenantId()`, nếu `null` $\rightarrow$ ném `BAD_REQUEST`.
- **Bước 2:** Chuẩn hóa `keyword`: Nếu `keyword != null && keyword.isBlank()` thì gán về `null`, ngược lại `.trim()` để query SQL hoạt động sạch sẽ.
- **Bước 3:** Gọi `branchRepository.findBranchesWithFilters(tenantId, normalizedKeyword, isActive, pageable)`.
- **Bước 4:** Dùng `.map(...)` chuyển từng `BranchWithVehicleCountProjection` sang `BranchResponseDTO` qua `.builder()`.

#### 4.3 `getBranchById(UUID branchId)` — `@Transactional(readOnly = true)`
- **Bước 1:** Lấy `tenantId` từ `TenantContext.getTenantId()`, kiểm tra `null`.
- **Bước 2 (Chống IDOR):** Gọi `branchRepository.findByIdAndTenantId(branchId, tenantId)` $\rightarrow$ Không thấy ném `AppException(ErrorCode.RESOURCE_NOT_FOUND, "Không tìm thấy chi nhánh")`.
- **Bước 3:** Gọi `branchRepository.countActiveVehicles(branchId, tenantId)` để lấy `vehicleCount`.
- **Bước 4:** Map sang `BranchResponseDTO` và trả về.

#### 4.4 `createBranch(CreateBranchRequestDTO request)` — `@Transactional(rollbackFor = Exception.class)`
- **Bước 1:** Lấy `tenantId` từ `TenantContext`, kiểm tra `null`.
- **Bước 2 (Check Quota):** Gọi `validateBranchQuota(tenantId)`.
- **Bước 3 (Check trùng tên):** Chuẩn hóa tên `String trimmedName = request.getName().trim();`. Gọi `branchRepository.existsByTenantIdAndNameIgnoreCase(tenantId, trimmedName)`. Nếu `true` $\rightarrow$ Ném `AppException(ErrorCode.BAD_REQUEST, "Tên chi nhánh đã tồn tại trong nhà xe")`.
- **Bước 4:** Build Entity `Branch` với `tenantId`, thông tin từ `request`, `isActive = true`.
- **Bước 5:** Lưu qua `branchRepository.save(branch)` (hứng lại biến `savedBranch`).
- **Bước 6:** Map sang `BranchResponseDTO` (với `vehicleCount = 0L`) và trả về.

#### 4.5 `updateBranch(UUID branchId, UpdateBranchRequestDTO request)` — `@Transactional(rollbackFor = Exception.class)`
- **Bước 1:** Lấy `tenantId` từ `TenantContext`, kiểm tra `null`.
- **Bước 2 (Chống IDOR):** Tìm chi nhánh qua `branchRepository.findByIdAndTenantId(branchId, tenantId)` $\rightarrow$ Không thấy ném `RESOURCE_NOT_FOUND`.
- **Bước 3 (Check trùng tên với chi nhánh khác):** Gọi `branchRepository.existsByTenantIdAndNameIgnoreCaseAndIdNot(tenantId, request.getName().trim(), branchId)`. Nếu `true` $\rightarrow$ Ném `BAD_REQUEST` (*"Tên chi nhánh đã tồn tại trong nhà xe"*).
- **Bước 4:** Cập nhật `name` (`.trim()`), `address`, `phone`, `email`, `latitude`, `longitude` bằng Setter.
- **Bước 5:** Lưu `branchRepository.save(branch)` $\rightarrow$ Lấy `vehicleCount` $\rightarrow$ Map trả về `BranchResponseDTO`.

#### 4.6 `updateBranchStatus(UUID branchId, Boolean isActive)` — `@Transactional(rollbackFor = Exception.class)`
- **Bước 1:** Lấy `tenantId` từ `TenantContext`, kiểm tra `null`.
- **Bước 2 (Chống IDOR):** Tìm chi nhánh qua `branchRepository.findByIdAndTenantId(branchId, tenantId)` $\rightarrow$ Không thấy ném `RESOURCE_NOT_FOUND`.
- **Bước 3 (Chốt chặn lách Quota khi mở lại):** Nếu `!branch.isActive() && Boolean.TRUE.equals(isActive)` $\rightarrow$ Gọi `validateBranchQuota(tenantId)`!
- **Bước 4 (Chốt chặn an toàn khi tạm ngưng):** Nếu `branch.isActive() && Boolean.FALSE.equals(isActive)`:
  - Kiểm tra nếu còn booking đang chạy (`countActiveBookings(branchId, tenantId) > 0`) $\rightarrow$ Cân nhắc chặn (hoặc cảnh báo tùy nghiệp vụ; khuyến nghị chặn nếu còn đơn `HOLD`/`CONFIRMED`/`HANDED_OVER` để không làm gián đoạn luồng giao nhận xe của nhân viên!).
- **Bước 5:** Gán `branch.setActive(isActive)` và gọi `branchRepository.save(branch)`.

#### 4.7 `deleteBranch(UUID branchId)` (Soft Delete) — `@Transactional(rollbackFor = Exception.class)`
- **Bước 1:** Lấy `tenantId` từ `TenantContext`, kiểm tra `null`.
- **Bước 2 (Chống IDOR):** Tìm chi nhánh qua `branchRepository.findByIdAndTenantId(branchId, tenantId)` $\rightarrow$ Không thấy ném `RESOURCE_NOT_FOUND`.
- **Bước 3 (Nếu đã tắt rồi):** Kiểm tra nếu `!branch.isActive()` thì có thể báo `BAD_REQUEST` (*"Chi nhánh này đã ngừng hoạt động trước đó"*) hoặc return luôn (idempotent).
- **Bước 4 (Safety Guard - Chặn xóa khi còn xe/booking):**
  - Nếu `branchRepository.countActiveVehicles(branchId, tenantId) > 0` $\rightarrow$ Ném `AppException(ErrorCode.BAD_REQUEST, "Không thể xóa chi nhánh đang có xe hoạt động. Vui lòng chuyển xe sang chi nhánh khác trước!")`.
  - Nếu `branchRepository.countActiveBookings(branchId, tenantId) > 0` $\rightarrow$ Ném `AppException(ErrorCode.BAD_REQUEST, "Không thể xóa chi nhánh đang có đơn thuê xe chưa hoàn tất!")`.
- **Bước 5 (Soft Delete):** Set `branch.setActive(false);` và gọi `branchRepository.save(branch);`.

---

### BƯỚC 5: CONTROLLER (`branch/controller/BranchController.java`)
* **Class Annotations:** `@RestController`, `@RequiredArgsConstructor`, `@PreAuthorize("hasAuthority('branch:manage')")`.
* **6 Endpoints chuẩn REST:**
  1. `GET /api/v1/branches`: nhận `keyword`, `isActive`, `@PageableDefault(size = 10, sort = "created_at", direction = Sort.Direction.DESC) Pageable pageable` $\rightarrow$ trả `ResponseEntity<ApiResponse<Page<BranchResponseDTO>>>`.
     - **⚠️ Bẫy Native Query Pagination:** Phải ghi `sort = "created_at"` (tên cột DB snake_case), **KHÔNG** ghi `sort = "createdAt"`, vì Spring Data JPA truyền thẳng tên sort vào câu Native SQL!
  2. `GET /api/v1/branches/{id}`: `@PathVariable UUID id` $\rightarrow$ `200 OK`.
  3. `POST /api/v1/branches`: `@Valid @RequestBody CreateBranchRequestDTO request` $\rightarrow$ `ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(result))` (`201 CREATED`).
  4. `PUT /api/v1/branches/{id}`: `@PathVariable UUID id`, `@Valid @RequestBody UpdateBranchRequestDTO request` $\rightarrow$ `200 OK`.
  5. `PATCH /api/v1/branches/{id}/status`: `@PathVariable UUID id`, `@Valid @RequestBody UpdateBranchStatusRequestDTO request` $\rightarrow$ `ResponseEntity<ApiResponse<Void>>` (`200 OK`).
  6. `DELETE /api/v1/branches/{id}`: `@PathVariable UUID id` $\rightarrow$ `ResponseEntity<ApiResponse<Void>>` (`200 OK`).

---

## 3. TỪ KHÓA GOOGLE HỖ TRỢ (SEARCH KEYWORDS)
- `"Spring Data JPA Interface-based Projection native query Page"`
- `"PostgreSQL LEFT JOIN COUNT GROUP BY primary key"`
- `"PostgreSQL native query null parameter CAST AS TEXT"`
- `"Spring Data JPA Pageable sort column name native query snake_case"`
- `"Spring Data JPA existsByIgnoreCaseAndIdNot"`
- `"Java 21 switch expression enum"`

