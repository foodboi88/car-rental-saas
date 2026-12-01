# Hướng dẫn triển khai module Tenant

Khởi tạo ngày 20/11/2026, cập nhật ngày 29/11/2026. Module Tenant quản lý hồ sơ nhà xe trên Car Rental SaaS. Mục tiêu là tự triển khai từng API và giải thích được luồng HTTP → Service → Repository, phạm vi quyền, dữ liệu được ghi và cách kiểm chứng.

## Tiến độ và lộ trình

| Chức năng | Trạng thái và phạm vi |
|---|---|
| `POST /api/v1/tenants` | Đã triển khai ở commit `fe5f153` trên `feature/huynq7`. Super Admin tạo nhà xe, bộ cấu hình, role, quyền và gán chủ từ các tài khoản có sẵn. Ngày 26–27/11 đã refactor: dùng `@Transactional` của Spring, rút gọn kiểm tra tài khoản tồn tại, tách `validateAdminUsers`, `loadRequiredPermissions` và `toResponse`. Hành vi và hợp đồng lỗi không đổi. Ngày 29/11 (`e82d15b`): chuẩn hóa domain bằng `trim()` + chữ thường, chặn tài khoản Super Admin làm chủ. Đã smoke test trên Swagger. |
| `GET /api/v1/tenants` | Đã triển khai: `PageResponse` ở `c81562a`, Service ở `f96eacd`, Controller ở `aa9798c`. Đã smoke test trên Swagger ngày 28/11. Ngày 29/11 (`1128807`): thêm lọc tùy chọn theo `keyword` (khớp một phần `name`/`domain`, không phân biệt hoa thường) và `isActive`, đã smoke test. |
| `GET /api/v1/tenants/{id}` | Đã triển khai ở `035d961` (29/11), đã smoke test. Chỉ Super Admin. Trả `tenant` (dùng lại `TenantResponseDTO`) và `tenantAdmins` gồm `userId`, `fullName`, `email`, `isActive`. Xem mục "Chi tiết nhà xe". |
| `PUT /api/v1/tenants/{id}` | Đã triển khai ngày 30/11/2026, đã smoke test và có unit test. Super Admin sửa hồ sơ (`name`, `logoUrl`, `contactEmail`, `contactPhone`), thay toàn bộ; không sửa `domain`. Xem mục "Sửa hồ sơ nhà xe". |
| `PATCH /api/v1/tenants/{id}/status` | Đã triển khai ngày 30/11/2026, đã smoke test và có unit test. Super Admin khóa hoặc mở khóa bằng body `{ "isActive": ... }`; gửi trạng thái trùng trả `200` mà không ghi DB. Xem mục "Khóa và mở nhà xe". |
| `POST /api/v1/tenants/{id}/admins` | Đã triển khai ngày 01/12/2026, đã smoke test và có unit test. Super Admin thêm một `TENANT_ADMIN` cho nhà xe đã có; người đang là `STAFF`/`SALE` thì được nâng role. Trưởng nhóm chốt Super Admin phụ trách thêm/bớt `TENANT_ADMIN`; việc đặt ở module Tenant vẫn cần xác nhận. Xem mục "Thêm chủ nhà xe". |
| `DELETE /api/v1/tenants/{id}/admins/{userId}` | Đã triển khai ngày 01/12/2026, đã smoke test và có unit test. Super Admin xóa membership `TENANT_ADMIN`, chặn gỡ admin cuối cùng; người bị gỡ mất quyền ở request kế tiếp. Xem mục "Gỡ chủ nhà xe". |
| Sửa `keyword` chứa `%`/`_` | Có hướng dẫn ngày 01/12/2026, chưa triển khai. Đổi `LIKE` sang `LOCATE`. Xem "Bước 5. Sửa ký tự đại diện trong keyword" của mục "Danh sách nhà xe". |
| Tìm và tạo tài khoản cho Super Admin | Chưa có API ở module nào. Màn tạo nhà xe cần để lấy `adminUserIds`. Chờ phân công (Q6 trong ghi chú bàn giao). |
| Gói cước, cấu hình vận hành, role và permission | Cần đặc tả riêng cho từng luồng và quyền gọi. |

Car Rental SaaS là modular monolith cho nhiều nhà xe và chi nhánh. `SUPER_ADMIN` quản trị toàn hệ thống. `TENANT_ADMIN`, `STAFF` và `SALE` có vai trò theo từng nhà xe. Auth phụ trách phiên và Tenant Picker, còn Account phụ trách tài khoản. Luồng Tenant Picker đọc các nhà xe được gán cho người đăng nhập. API danh sách quản trị phục vụ Super Admin trên toàn hệ thống. [Kiến trúc](../../overviews/Architecture-Diagram.md) · [Phân quyền theo tenant và chi nhánh](../../overviews/Multi-Tenant-Multi-Branch.md)

Bản build tại mốc đối chiếu dùng Java 17 và Spring Boot 4.0.7. Flyway quản lý schema và Hibernate dùng `ddl-auto: validate` để kiểm tra mapping khi khởi động. [POM](../../../backend/pom.xml) · [Cấu hình backend](../../../backend/src/main/resources/application.yaml) · [Hướng dẫn chạy và Swagger](../../../README.md)

## Thứ tự đọc và cách học

1. Đọc quy tắc học và review của repo, rồi xem phần quy chuẩn Controller, Service, Repository, DTO, phân trang và transaction. [AGENTS.md](../../../AGENTS.md) · [CLAUDE.md](../../../CLAUDE.md) · [Quy chuẩn Java/Spring](../../tutorials/JAVA_SPRING_CODE_CONVENTIONS.md)
2. Đọc nghiệp vụ từ onboarding, đối chiếu ràng buộc với schema và migration đang dùng. Xem phần transaction, Hibernate write-behind và `Pageable` trong ghi chú kỹ thuật ngày 22/10. [Onboarding](../../overviews/onboarding.md) · [Schema](../../overviews/Database-Schema.md) · [Ghi chú kỹ thuật](../../meeting-note/22-10-2026.md)
3. Đọc phần API đang làm trong guide này, sau đó xem source ở mục review. Nếu có sổ tay cá nhân trong workspace, mục B1.0 của `docs/local/so-tay-du-an.md` ghi tiến độ lần làm lại, mục A3 ghi các bài học Java, debugging và phân trang.

Mỗi lần chọn một bước nhỏ để tự viết, giải thích lý do rồi kiểm chứng. Khi review chéo, giữ review ở chế độ chỉ đọc và để người học tự sửa. Với mỗi phát hiện, nêu `file:dòng`, tình huống cụ thể, hành vi hiện tại, hành vi mong đợi và cách kiểm chứng. Phân biệt kết quả đọc source với giả thiết về chức năng còn ở mức thiết kế.

## Tạo nhà xe

**Bằng chứng hiện có.** Lần thử Swagger ngày 24/11 trả `201`, `planTier` là `FREE` và có hai timestamp. Response khi đó dùng `active`. Thử riêng với Jackson đã xác nhận annotation trên getter cho ra `isActive`. Các ca cần xác nhận trên endpoint sau commit gồm JSON `isActive`, ID lặp `400`, domain trùng `409` và phân quyền `401/403`. Rollback và hai request cùng domain cần kiểm tra với PostgreSQL. Thư mục test hiện chỉ có `CarRentalBackendApplicationTests.java`.

### 🏛️ BỨC TRANH TOÀN CẢNH (MỞ NHÀ XE VÀ CẤP QUYỀN QUẢN LÝ)

Hình dung Super Admin là bộ phận tiếp nhận doanh nghiệp mới vào nền tảng:

- Hồ sơ doanh nghiệp nằm trong `tenants`.
- Nội quy vận hành riêng nằm trong `tenant_configs`.
- Ba nhóm chức vụ của doanh nghiệp nằm trong `roles`.
- Các hành động mỗi nhóm được phép làm nằm trong quan hệ `role_permissions`.
- Danh sách ai thuộc doanh nghiệp, giữ chức vụ nào nằm trong `user_tenants`.

Tài khoản người dùng là hồ sơ định danh chung do **Account** phụ trách. Khi một người làm chủ thêm nhà xe Y, bổ sung quan hệ với Y; không tạo lại tài khoản hay thay đổi quyền của người đó ở nhà xe X.

```text
Frontend: nhập thông tin nhà xe và chọn các tài khoản chủ có sẵn
       ↓
Spring Security: xác thực người gọi, kiểm tra quyền SUPER_ADMIN
       ↓
TenantController: nhận và kiểm tra request
       ↓
TenantServiceImpl: kiểm tra nghiệp vụ, điều phối một giao dịch
       ↓
Repository → PostgreSQL
  tenants → tenant_configs
          → roles → role_permissions
          → user_tenants dùng role TENANT_ADMIN của nhà xe mới
       ↓
TenantResponseDTO → ApiResponse → Frontend
```

**Liên hệ frontend:** Request DTO giống hợp đồng dữ liệu của form; Service là nơi thực hiện quy tắc nghiệp vụ phía server. Validation trên form không thay thế kiểm tra backend.

#### Các quyết định nghiệp vụ đã chốt

| Nội dung | Quy tắc |
|---|---|
| Người tạo | Chỉ Super Admin đã xác thực |
| Số chủ | Ít nhất một, cho phép nhiều chủ trong cùng request |
| Tài khoản chủ | Đã tồn tại, đang hoạt động và không phải Super Admin; dùng danh sách userId (chốt 28/11) |
| Domain | Service bỏ khoảng trắng hai đầu và chuyển chữ thường trước khi kiểm tra trùng và lưu. Chưa giới hạn định dạng bằng regex (chốt 28/11) |
| Tạo tài khoản | Account thực hiện độc lập trước khi gọi API Tenant |
| Gói ban đầu | Luôn `FREE` |
| Trạng thái ban đầu | `isActive = true` |
| Settings ban đầu | JSON rỗng `{}` |
| Cấu hình vận hành | Giữ chỗ 30 phút, phạt trả trễ 100.000 đồng/giờ, hoa hồng 5% |
| Role ban đầu | Tạo đủ `TENANT_ADMIN`, `STAFF`, `SALE` riêng cho nhà xe mới |
| Quyền | Liên kết với permission dùng chung đã có; không tạo permission mới |
| Tính toàn vẹn | Tạo Tenant/config/role/quyền/membership thành công cùng nhau hoặc hoàn tác toàn bộ |

Nếu API Account đã tạo tài khoản thành công trước đó nhưng API Tenant thất bại, **giữ tài khoản**. Giao dịch tạo Tenant chỉ hoàn tác dữ liệu do chính thao tác tạo Tenant ghi vào.

---

### 🗺️ MỤC LỤC LỘ TRÌNH 5 GIAI ĐOẠN

1. **DTO Request & Response:** xác định dữ liệu nhận vào và trả ra.
2. **Entity & Repository:** ánh xạ đúng schema, dùng lại dữ liệu phục vụ Auth.
3. **Phân quyền & Mã lỗi:** sử dụng hạ tầng Security và xử lý lỗi hiện có.
4. **Service:** viết thuật toán tạo nhà xe trong một giao dịch.
5. **Controller:** nối hợp đồng HTTP với Service.

Sau đó kiểm tra phối hợp frontend/Account và checklist nghiệm thu. Đây là thứ tự đọc hướng dẫn; khi thực hiện từng hành vi, áp dụng **test thất bại → code đủ để test thành công → refactor**, theo mục 8.2 onboarding.

---

### 📦 GIAI ĐOẠN 1: XÂY DỰNG CÁC DTO NHẬN & TRẢ DỮ LIỆU (`tenant/dto/`)

#### 1. File `CreateTenantRequestDTO.java`

- **Đường dẫn:** `backend/src/main/java/com/carrental/car_rental_backend/tenant/dto/request/CreateTenantRequestDTO.java`.
- **💡 Vai trò thực tế:** Tờ phiếu tạo nhà xe; chứa dữ liệu client được phép cung cấp.
- **Annotations cho class:** `@Data`, `@NoArgsConstructor`, `@AllArgsConstructor`, `@Builder` theo cách trình bày của guide Auth.
- **Bản chất:** Lombok sinh constructor, getter/setter và builder lúc biên dịch. DTO không phải Entity và không tự lưu DB.

| Thuộc tính | Kiểu | Validation và ý nghĩa |
|---|---|---|
| `name` | `String` | `@NotBlank`, `@Size(max = 255)`; tên nhà xe |
| `domain` | `String` | `@NotBlank`, `@Size(max = 255)`; Service kiểm tra trùng trong DB |
| `adminUserIds` | `List<UUID>` | `@NotEmpty`; từng phần tử không được null; Service kiểm tra tài khoản |
| `logoUrl` | `String` | Tùy chọn, `@Size(max = 500)` |
| `contactEmail` | `String` | Tùy chọn, `@Email`, `@Size(max = 255)` |
| `contactPhone` | `String` | Tùy chọn, `@Size(max = 20)` |

- Không thêm `password`, email dùng để tạo tài khoản, `tenantId`, `roleId`, `planTier`, `isActive`, `settings` hoặc ba cấu hình vận hành vào DTO tạo nhà xe.
- Các giới hạn độ dài theo schema. Không tự áp giới hạn 10 chủ của bản cũ khi chưa có yêu cầu.
- Dùng thông báo validation tiếng Việt. Client không cần biết tên bảng hoặc câu SQL để sửa lỗi.
- Với danh sách UUID, ràng buộc phần tử là `@NotNull` ở kiểu phần tử; đây không phải danh sách DTO con cần cascade validation. `@Valid` trên request ở Controller kích hoạt Bean Validation.
- Service từ chối danh sách lặp userId bằng HTTP 400 trước khi tra tài khoản. So kích thước danh sách với tập UUID duy nhất để phát hiện lặp.
- **Domain (chốt 28/11):** DTO chỉ giữ `@NotBlank` và `@Size`. Service tự chuẩn hóa bằng `trim()` và `toLowerCase(Locale.ROOT)`, chưa thêm `@Pattern`, nên chuỗi có khoảng trắng ở giữa vẫn được lưu. Onboarding dùng Single Domain + Tenant Picker, không yêu cầu tạo routing subdomain. Không tự đổi dữ liệu tenant có sẵn.

**Từ khóa tra cứu:** `Jakarta Bean Validation container element constraints`, `Spring MVC request body validation`.

#### 2. File `TenantResponseDTO.java`

- **Đường dẫn:** `backend/src/main/java/com/carrental/car_rental_backend/tenant/dto/response/TenantResponseDTO.java`.
- **💡 Vai trò thực tế:** Bì thư kết quả tạo nhà xe; không trả Entity ra client.
- **Annotations cho class:** `@Data`, `@NoArgsConstructor`, `@AllArgsConstructor`, `@Builder`.
- **Hợp đồng hiện tại:**

| Thuộc tính | Kiểu Java |
|---|---|
| `id` | `UUID` |
| `name`, `domain`, `logoUrl`, `contactEmail`, `contactPhone` | `String` |
| `planTier` | `PlanTierTenant` |
| `isActive` | `boolean` |
| `createdAt`, `updatedAt` | `Instant` |

Map thủ công qua builder hoặc hàm chuyển đổi nhỏ theo quy chuẩn. Jackson dùng `@JsonProperty("isActive")` trên getter để trả đúng tên JSON `isActive`. Enum và timestamp theo cấu hình Jackson của dự án.

**Từ khóa tra cứu:** `Java DTO manual mapping builder`, `Jackson enum serialization`.

---

### 🗄️ GIAI ĐOẠN 2: ENTITY & REPOSITORY (SỔ SÁCH DỮ LIỆU)

#### 1. Entity `Tenant.java` và `TenantRepository.java`

- **Đường dẫn Entity:** `backend/src/main/java/com/carrental/car_rental_backend/tenant/entity/Tenant.java`.
- **Đường dẫn Repository:** `backend/src/main/java/com/carrental/car_rental_backend/tenant/repository/TenantRepository.java`.
- Dùng lại hai file nền đang phục vụ Auth; giữ truy vấn lấy danh sách nhà xe được phân công.
- Đối chiếu từng cột với V1: UUID tự sinh, chiều dài chuỗi, `plan_tier` qua converter, JSONB cho `settings`, trạng thái và timestamp.
- `@Entity`, `@Table`, `@Id`, `@Column` cung cấp metadata để JPA ánh xạ đối tượng Java vào bảng/cột. `@GeneratedValue` khai báo cách cấp ID; `@JdbcTypeCode(SqlTypes.JSON)` chỉ định cách Hibernate làm việc với cột JSON.
- `ddl-auto: validate` không tạo/sửa bảng; annotation Entity không thay thế constraint trong migration.
- **Timestamp:** lựa chọn phù hợp với User là `@CreationTimestamp` và `@UpdateTimestamp` do Hibernate cấp khi thực hiện INSERT/UPDATE. Hiểu thời điểm giá trị được gán trước khi đưa chúng vào response.
- **Truy vấn cần bổ sung:** `existsByDomain(String domain)` trả boolean để kiểm tra trùng sớm. Spring Data phân tích tên method để tạo truy vấn; không cần tự viết SQL cho kiểm tra này.
- Khi tạo, chủ động gán `FREE`, `true`, `{}`. DEFAULT của DB chỉ có tác dụng khi câu INSERT dùng default hoặc bỏ cột đó, không tự sửa NULL/false do ORM gửi xuống.

**Từ khóa tra cứu:** `Spring Data JPA derived query existsBy`, `Hibernate CreationTimestamp UpdateTimestamp`, `JPA flush vs commit`.

#### 2. Entity `TenantConfig.java`

- **Đường dẫn:** `backend/src/main/java/com/carrental/car_rental_backend/tenant/entity/TenantConfig.java`.
- **💡 Vai trò thực tế:** Nội quy vận hành riêng của nhà xe.
- **Annotations:** `@Entity`, `@Table(name = "tenant_configs")`, `@Id`, `@Column`, `@Getter`, `@NoArgsConstructor`, `@AllArgsConstructor`, `@Builder`; dùng timestamp theo cùng chiến lược với Tenant.

| Thuộc tính | Kiểu Java | Ý nghĩa |
|---|---|---|
| `tenantId` | `UUID` | Vừa PK, vừa FK đến tenants; lấy ID nhà xe mới, không tự sinh ID khác |
| `holdTimeoutMinutes` | `Integer` | Khởi tạo 30 phút |
| `lateHourlyPrice` | `BigDecimal` | Khởi tạo 100.000 đồng; precision 12, scale 2 |
| `defaultCommissionRate` | `BigDecimal` | Khởi tạo 5%; precision 5, scale 2 |
| `createdAt`, `updatedAt` | `Instant` | Thời điểm tạo/cập nhật |

Để bắt đầu, ánh xạ FK bằng UUID tường minh; chưa cần thêm quan hệ `@OneToOne` nếu luồng không dùng điều hướng đối tượng. DB bảo vệ PK/FK, thời gian giữ chỗ lớn hơn 0, giá không âm và hoa hồng từ 0 đến 100.

**Repository:** `tenant/repository/TenantConfigRepository.java`, quản lý `TenantConfig` với khóa `UUID`. Không cần repository tùy biến cho thao tác lưu thông thường.

**Từ khóa tra cứu:** `JPA shared primary key UUID column`, `Java BigDecimal monetary values`.

#### 3. Dùng lại dữ liệu `account`

- `UserRepository`: dùng `findAllById(...)` để đọc nhóm tài khoản; không đọc từng chủ bằng một query nếu không cần.
- `RoleRepository`: lưu ba role của nhà xe mới. Giữ các đối tượng/ID vừa tạo để gán membership và permission.
- `PermissionRepository`: bổ sung truy vấn theo danh sách code nếu cần; kiểm tra đủ các permission dự kiến.
- `UserTenantRepository`: lưu membership với `tenantId`, `userId`, `roleId`, `joinedAt`. Dùng lại Entity `UserTenant` và khóa `UserTenantId` hiện có.
- Không tạo thêm Entity User hoặc bộ repository thứ hai cho cùng bảng chỉ để mang tên Tenant. Việc bổ sung hợp đồng dùng chung cần phối hợp người phụ trách Account.
- Không dùng `RoleRepository.findByCode("TENANT_ADMIN")` để lấy role của nhà xe mới: nhiều tenant có cùng code. Dùng role vừa tạo, hoặc truy vấn có cả tenantId và code.
- **Phạm vi mã role.** DB ràng buộc duy nhất theo `(tenant_id, code)`. Entity hiện phản ánh phạm vi này bằng cách bỏ `unique=true` ở cột `code`.

`UserTenant` dùng `@IdClass`: JPA ghép `userId` và `tenantId` thành định danh. Một người có thể thuộc nhiều nhà xe nhưng mỗi cặp người–nhà xe chỉ có một membership, giữ một role tại một thời điểm. FK `(role_id, tenant_id)` buộc role thuộc đúng nhà xe.

#### 4. Ánh xạ `role_permissions`

Mapping và repository hiện có trong Account gồm các file sau.

- `account/entity/RolePermissionId.java`: hai trường UUID `roleId`, `permissionId`; khóa phải có constructor phù hợp, `equals/hashCode` và đáp ứng yêu cầu khóa ghép của JPA, tương tự `UserTenantId`.
- `account/entity/RolePermission.java`: ánh xạ bảng `role_permissions`, dùng `@IdClass`, hai trường `@Id` tương ứng. Không sinh một ID thứ ba.
- `account/repository/RolePermissionRepository.java`: thao tác lưu các liên kết bằng khóa ghép đó.

Chọn cách ánh xạ tường minh để thấy rõ dữ liệu cần ghi, chưa cần thêm quan hệ `@ManyToMany` hoặc native INSERT. `saveAll` không đồng nghĩa một câu INSERT duy nhất; kiểm chứng SQL thực tế khi học đến phần này.

**Từ khóa tra cứu:** `JPA IdClass composite primary key`, `Spring Data JPA saveAll SQL statements`.

---

### 🛡️ GIAI ĐOẠN 3: PHÂN QUYỀN & HỢP ĐỒNG LỖI

#### 1. Dùng hạ tầng Security hiện có

- JWT filter xác thực và nạp `UserPrincipal`/authorities vào SecurityContext.
- Dùng `@PreAuthorize` để yêu cầu role `SUPER_ADMIN` tại điểm vào nghiệp vụ phù hợp, nhất quán với conventions.
- `@PreAuthorize` được thực hiện qua method interceptor/proxy của Spring Security, kiểm tra người gọi trước khi chạy method. Tên class hay tham số client không tự chứng minh quyền.
- Không lấy tenantId từ TenantContext làm đích tạo: Super Admin có thể chưa chọn tenant; ID đích là ID nhà xe vừa tạo.
- Không viết lại SecurityConfig/JWT chỉ để thêm chức năng này. Kiểm chứng 401/403 bằng request thật hoặc kiểm thử Security.

**Từ khóa tra cứu:** `Spring Security method security PreAuthorize hasRole`.

#### 2. Các lỗi cần thể hiện

| Tình huống | HTTP | Mã lỗi nghiệp vụ |
|---|---|---|
| Chưa xác thực | 401 | Dùng `UNAUTHORIZED` hiện có |
| Không phải Super Admin | 403 | Dùng `FORBIDDEN` hiện có |
| Request sai định dạng/thiếu trường | 400 | Dùng validation/JSON handler hiện có |
| Danh sách có userId lặp | 400 | `TENANT_ADMIN_IDS_DUPLICATED` |
| Chủ không tồn tại | 404 | `TENANT_ADMIN_NOT_FOUND` |
| Chủ bị khóa | 400 | `TENANT_ADMIN_INACTIVE` |
| Chủ là tài khoản Super Admin | 400 | `TENANT_ADMIN_IS_SUPER_ADMIN` |
| Domain đã tồn tại | 409 | `TENANT_DOMAIN_ALREADY_EXISTS` |
| Thiếu permission để khởi tạo | 500 | `TENANT_DEFAULT_PERMISSION_MISSING` |

Các mã lỗi nghiệp vụ trong bảng đã được khai báo trong ErrorCode. Trạng thái HTTP được GlobalExceptionHandler lấy từ AppException.

Không sửa GlobalExceptionHandler trong phạm vi này. Handler hiện có xử lý DataIntegrityViolationException bằng 409 và thông báo chung; lỗi UNIQUE khi hai request cùng domain có thể đi qua nhánh đó. Không cam kết mọi lỗi 409 đều có mã Tenant riêng nếu chưa thiết kế việc chuyển đổi lỗi cụ thể.

---

### 💼 GIAI ĐOẠN 4: LOGIC NGHIỆP VỤ (`tenant/service/`)

#### 1. File `TenantService.java` & `TenantServiceImpl.java`

- **Đường dẫn Interface:** `backend/src/main/java/com/carrental/car_rental_backend/tenant/service/TenantService.java`.
- **Đường dẫn Implementation:** `backend/src/main/java/com/carrental/car_rental_backend/tenant/service/impl/TenantServiceImpl.java`.
- **Hợp đồng:** `createTenant` nhận `CreateTenantRequestDTO`, trả `TenantResponseDTO`.
- **Annotations cho class Impl:** `@Service`, `@RequiredArgsConstructor`.
- **Dependencies:** các repository của Tenant, TenantConfig, User, Role, Permission, RolePermission và UserTenant đã xác định ở giai đoạn 2.
- Khai báo dependency `private final`; Lombok sinh constructor, Spring cung cấp bean qua constructor. `final` giữ tham chiếu không bị gán lại, không tự làm đối tượng được tham chiếu bất biến.
- Chỉ dùng biến cục bộ cho dữ liệu của một request; không giữ danh sách chủ hoặc tenant đang tạo trong field của Service.

#### 2. Quy trình xử lý `createTenant`

1. **Kiểm tra danh sách chủ:** So kích thước danh sách với tập UUID duy nhất. Nếu có ID lặp, trả lỗi TENANT_ADMIN_IDS_DUPLICATED.
2. **Kiểm tra domain:** chuẩn hóa domain một lần (bỏ khoảng trắng hai đầu, chữ thường với `Locale.ROOT`) và dùng chính giá trị đó cho cả bước kiểm tra trùng lẫn bước lưu. Gọi truy vấn kiểm tra trùng để trả thông báo dễ hiểu. UNIQUE của DB vẫn là lớp bảo vệ cuối cùng.
3. **Kiểm tra tài khoản:** lấy nhóm User theo ID. Nếu số User tìm được ít hơn số ID gửi lên thì có tài khoản không tồn tại. Phép so kích thước này chỉ đúng khi bước 1 đã chạy trước. Sau đó kiểm tra từng tài khoản: phải đang hoạt động và không phải Super Admin. Hai cờ `isActive` và `isSuperAdmin` có kiểu `Boolean`, nên so sánh bằng `Boolean.TRUE.equals(...)` để không bị `NullPointerException` khi unbox. Cờ hoạt động mang giá trị `null` thì coi như không hoạt động. Có bất kỳ tài khoản không hợp lệ thì dừng cả thao tác. Lỗi hiện báo chung, chưa chỉ ra ID cụ thể.
4. **Kiểm tra bộ permission khởi tạo:** tra permission từ danh mục chung; thiếu mã cần thiết thì báo lỗi hệ thống, không tạo role với bộ quyền thiếu.

Bước 1 và 2 độc lập nên đổi thứ tự cũng được. Code hiện kiểm tra domain trước, rồi gom bước 1 và 3 vào `validateAdminUsers` để giữ ràng buộc thứ tự giữa chúng. Bước 4 nằm trong `loadRequiredPermissions`. Hai method này trả kết quả qua giá trị trả về, không lưu vào field của Service.
5. **Tạo Tenant:** gán `name`, `domain`, `logoUrl`, `contactEmail`, `contactPhone` và các mặc định `FREE`, `true`, JSON `{}`. Từ 30/11: `name` được `trim()`, ba trường liên hệ qua `blankToNull` (rỗng hoặc toàn khoảng trắng thành `null`; riêng `contactEmail` toàn khoảng trắng bị `@Email` trả `400` trước khi vào Service), giống API sửa hồ sơ. Lưu để lấy ID dùng cho dữ liệu phụ thuộc. `adminUserIds` được dùng ở bước gán chủ.
6. **Tạo TenantConfig:** dùng đúng ID đó, gán 30 phút, 100.000 đồng và 5%.
7. **Tạo ba role:** cùng tenantId mới, code TENANT_ADMIN/STAFF/SALE; đánh dấu role mặc định theo thiết kế, giữ lại ID từng role.
8. **Tạo role_permissions:** ghép ID role mới với ID permission đã có theo bộ quyền tương ứng.
9. **Gán chủ:** với từng tài khoản hợp lệ, tạo UserTenant dùng tenantId mới và ID role TENANT_ADMIN vừa tạo; gán joinedAt. Không thay đổi User hoặc membership của người đó ở tenant khác.
10. **Đồng bộ và trả kết quả:** nếu dùng timestamp do Hibernate sinh, flush trước khi map các giá trị đó vào DTO. Map tường minh qua method `toResponse` và trả TenantResponseDTO; transaction proxy hoàn tất commit trước khi kết quả đi tiếp tới Controller. `toResponse` là `private static` vì không dùng field nào của Service, và sẽ được `listTenants` dùng lại.

Hai request cùng domain có thể cùng vượt qua bước 2; một request phải bị DB từ chối. Không bắt lỗi ghi rồi tiếp tục lưu để cố trả thành công.

Không cần logic “đã thuộc nhà xe thì đổi role” trong luồng này: tenant là bản ghi mới, danh sách chủ phải hợp lệ và không lặp. Lưu membership tường minh trước khi cân nhắc native SQL/ON CONFLICT cho một bài toán khác.

#### 3. Transaction và Persistence Context cần hiểu

- Đặt `@Transactional` trên method ghi cụ thể của Service Impl theo conventions, không đặt ở Controller. Dùng `org.springframework.transaction.annotation.Transactional`. Bản `jakarta.transaction.Transactional` vẫn được Spring xử lý nhưng không có `readOnly`.
- Không đặt `@Transactional` trên các method `private` tách ra từ `createTenant`. Lời gọi nội bộ không đi qua proxy, và proxy dạng class con không override được method `private`. Các method này vẫn chạy trong giao dịch của `createTenant` vì cùng thread.
- Khi gọi qua bean được Spring quản lý, transaction interceptor/proxy mở hoặc tham gia giao dịch, gọi method, rồi commit/rollback theo kết quả. Các repository tham gia cùng giao dịch khi dùng chung transaction manager.
- AppException hiện kế thừa RuntimeException, phù hợp rollback mặc định. Không nuốt exception; nếu chọn checked exception phải hiểu và khai báo quy tắc rollback tương ứng.
- Persistence Context quản lý các Entity trong giao dịch; Hibernate có thể trì hoãn SQL tới lúc flush. UUID đã được cấp không tự chứng minh INSERT đã chạy hoặc giao dịch đã commit.
- Flush đồng bộ thay đổi đang chờ xuống DB; commit kết thúc giao dịch. Sau flush, lỗi ở bước sau vẫn có thể làm toàn bộ giao dịch rollback.
- Không thêm flushAutomatically/clearAutomatically khi đang dùng các thao tác JPA thông thường và chưa có bài toán bulk query. Cần giải thích được hành vi trước khi chọn kỹ thuật.
- Không gọi API Account, email hoặc dịch vụ ngoài trong giao dịch tạo Tenant. Việc tạo tài khoản là request riêng trước đó.
- Giao dịch không tự chứng minh tài khoản không thể bị khóa đồng thời sau bước kiểm tra. Nếu yêu cầu phải bảo đảm trạng thái chủ tới đúng thời điểm commit, cần phân tích concurrency cùng luồng khóa tài khoản; chưa tự thêm cơ chế khóa khi chưa có yêu cầu.

**Liên hệ frontend:** frontend gọi hai API không tạo thành một giao dịch DB chung; nếu API thứ hai thất bại thì dữ liệu API thứ nhất không tự biến mất.

**Từ khóa tra cứu:** `Spring transaction proxy self invocation`, `Hibernate persistence context flush commit`, `Spring transaction rollback RuntimeException`.

#### 4. Bộ permission khởi tạo

Dùng bộ quyền trong V2 làm mẫu nghiệp vụ, không copy role đã được tenant khác tùy chỉnh:

- **TENANT_ADMIN:** đủ 11 permission nghiệp vụ hiện tại trong V2.
- **STAFF:** booking:read, booking:create, booking:confirm_deposit, booking:handover, booking:return, booking:cancel, vehicle:read.
- **SALE:** booking:read, booking:create, booking:cancel, vehicle:read.

Không hardcode UUID role/permission của dữ liệu demo. Mã quyền ban đầu dùng để khởi tạo liên kết DB; khi phân quyền request phải đọc quyền thực tế, không dùng bộ mặc định để ghi đè tùy chỉnh của nhà xe. Khi danh mục thêm quyền mới, rà soát bộ khởi tạo thay vì mặc nhiên cấp quyền mới cho mọi role. Chốt bộ quyền chi tiết trước khi viết phần này.

---

### 🌐 GIAI ĐOẠN 5: REST API CONTROLLER (`tenant/controller/`)

#### File `TenantController.java`

- **Đường dẫn:** `backend/src/main/java/com/carrental/car_rental_backend/tenant/controller/TenantController.java`.
- **Annotations:** `@RestController`, `@RequestMapping`, `@RequiredArgsConstructor`; endpoint dùng `@PostMapping`, `@RequestBody`, `@Valid` và kiểm tra quyền đã xác định.
- **Endpoint:** `POST /api/v1/tenants`.
- **Đầu vào:** CreateTenantRequestDTO.
- **Đầu ra:** `201 Created`, dữ liệu bọc trong `ApiResponse<TenantResponseDTO>`.
- Controller chỉ nhận request, kích hoạt validation, gọi Service và bọc response. Không inject repository, không viết vòng lặp tạo role/gán chủ tại Controller.

`@RestController` giúp Spring MVC đăng ký handler HTTP và chuyển kết quả thành response body. `@RequestBody` dùng bộ chuyển đổi JSON để đọc request; `@Valid` kích hoạt Bean Validation. Sai UUID có thể bị từ chối khi đọc JSON trước khi Service được gọi.

---

### 📱 PHỐI HỢP FRONTEND VÀ MODULE ACCOUNT

1. Nhập thông tin nhà xe và tìm/chọn các tài khoản làm chủ.
2. Nếu chưa có tài khoản, tạo qua API do Account cung cấp, nhận userId rồi bổ sung vào danh sách chọn.
3. Gọi API Tenant với sáu trường đã thống nhất; không gửi thông tin tạo tài khoản.
4. Nếu tạo Tenant thất bại, giữ thông tin form và các tài khoản đã tạo để thử lại; không tạo lại tài khoản chỉ vì Tenant chưa được tạo.

**Phụ thuộc cần phối hợp:** mục 9.2 onboarding hiện mô tả API Account cho TENANT_ADMIN tạo/gán STAFF hoặc SALE trong tenant hiện tại. Chưa có đặc tả API Super Admin tạo tài khoản độc lập trước khi có tenant. Không dùng nguyên API đó để chuẩn bị chủ nhà xe; thống nhất hợp đồng tìm/tạo tài khoản với người phụ trách Account trước khi tích hợp. Chưa có API frontend không ngăn việc viết và kiểm thử Tenant với userId của các tài khoản có sẵn.

---

### Kiểm thử API tạo nhà xe

#### 1. Kiểm thử theo từng hành vi

Viết test mong đợi trước phần code tương ứng. Dùng Arrange–Act–Assert: chuẩn bị dữ liệu, thực hiện thao tác, kiểm tra kết quả. Không đánh dấu đã đạt chỉ vì code biên dịch thành công.

| Ca kiểm thử | Kết quả cần chứng minh |
|---|---|
| Một hoặc nhiều chủ hợp lệ | 201; một Tenant, một config, ba role, đúng quyền và membership |
| Thiếu tên/domain/danh sách chủ; phần tử chủ null; chuỗi quá dài; email sai | 400; không tạo dữ liệu |
| userId sai định dạng UUID | 400; không chạy nghiệp vụ tạo |
| userId lặp | 400 TENANT_ADMIN_IDS_DUPLICATED; không ghi dữ liệu |
| Một userId không tồn tại hoặc đang bị khóa | Từ chối toàn bộ với `TENANT_ADMIN_NOT_FOUND` hoặc `TENANT_ADMIN_INACTIVE`. Phản hồi hiện chưa chỉ ra ID cụ thể |
| Một userId là tài khoản Super Admin | 400 `TENANT_ADMIN_IS_SUPER_ADMIN`; từ chối toàn bộ, kể cả khi danh sách có thêm chủ hợp lệ |
| Domain đã tồn tại | 409; không thêm nhà xe |
| Domain khác chữ hoa thường hoặc có khoảng trắng hai đầu so với domain đã có | 409; giá trị đã chuẩn hóa trùng nhau |
| Domain mới có chữ hoa và khoảng trắng hai đầu | 201; response và DB lưu bản chữ thường đã bỏ khoảng trắng |
| Không có xác thực hoặc sai quyền | 401/403; không có dữ liệu mới |
| Thiếu permission khởi tạo | Báo lỗi cấu hình; không lưu nhà xe với bộ quyền thiếu |
| Ghi config/role/permission/membership thất bại | Không còn dữ liệu của thao tác tạo Tenant trong cả năm bảng |
| User đang thuộc tenant X được gán vào Y | Giữ nguyên User và membership ở X; thêm đúng membership ở Y |
| Hai request đồng thời cùng domain | Một thành công, một xung đột; chỉ một nhà xe và bộ dữ liệu phụ thuộc được lưu |
| Tạo Account trước, sau đó Tenant thất bại | Tài khoản được giữ; chỉ dữ liệu tạo Tenant bị rollback |

**Nhóm file test dự kiến:** TenantServiceImplTest cho logic; TenantControllerTest cho hợp đồng HTTP/validation/phân quyền; TenantCreationIntegrationTest với PostgreSQL cho ràng buộc, rollback và concurrency. Đặt dưới `backend/src/test/java/com/carrental/car_rental_backend/tenant/` theo tầng phù hợp.

Mock không chứng minh transaction hoặc FK/UNIQUE thật. Integration test rollback cần kiểm tra dữ liệu sau khi giao dịch nghiệp vụ đã kết thúc, không chỉ dựa vào việc transaction của test tự rollback. Không dùng tài khoản hay DB thật ngoài môi trường kiểm thử để thử lỗi ghi.

#### 2. Tự giải thích trước khi báo cáo

- Vì sao Tenant chỉ nhận userId, không nhận mật khẩu?
- Vì sao tạo role và gán role_permissions là hai việc khác nhau?
- Vì sao nhiều chủ cùng dùng một role TENANT_ADMIN của nhà xe?
- Vì sao tenantId phải là ID nhà xe mới, không lấy từ ngữ cảnh Super Admin?
- Vì sao kiểm tra domain trước vẫn cần UNIQUE ở DB?
- Vì sao có UUID chưa chứng minh dữ liệu đã commit? Flush khác commit thế nào?
- Khi gán một chủ thất bại, dữ liệu nào rollback và dữ liệu nào phải giữ?
- Unit test và integration test chứng minh được những điều gì khác nhau?

#### 3. Các điểm cần chốt khi mở rộng

- Có giới hạn định dạng domain bằng `@Pattern` không (đang cho phép khoảng trắng ở giữa, scheme `http://`, cổng). Có thêm unique index theo `lower(domain)` bằng một migration mới không. Không sửa V1 đã chạy.
- Cách xử lý chuỗi tùy chọn rỗng như `logoUrl`, `contactEmail`, `contactPhone`.
- Phản hồi lỗi tài khoản chủ có cần chỉ ra ID cụ thể cho frontend không.
- Cách cập nhật permission mặc định cho các nhà xe đã tồn tại nếu danh mục quyền thay đổi.
- API Account phục vụ Super Admin chuẩn bị/chọn tài khoản chủ.

---

### 📚 TÀI LIỆU ĐỐI CHIẾU

- [AGENTS.md](../../../AGENTS.md), [CLAUDE.md](../../../CLAUDE.md) và [quy chuẩn Java/Spring](../../tutorials/JAVA_SPRING_CODE_CONVENTIONS.md).
- [Onboarding](../../overviews/onboarding.md): nghiệp vụ tập trung, TDD, phân quyền, Account và Single Domain/Tenant Picker.
- [Database Schema](../../overviews/Database-Schema.md): cột, kiểu, default, index và composite FK.
- [Multi-Tenant / Multi-Branch](../../overviews/Multi-Tenant-Multi-Branch.md): User dùng chung và role theo tenant.
- [V1 — schema](../../../backend/src/main/resources/db/migration/V1__init_schema.sql), [V2 — seed](../../../backend/src/main/resources/db/migration/V2__seed_system_data.sql).
- [Guide Auth làm mẫu trình bày](../auth-login/2026-08-28-auth-jwt-implementation-guide.md).

## Danh sách nhà xe

Phương án đã chọn là dùng lại `TenantResponseDTO`, giữ `Page` ở Service và chuyển sang `PageResponse` tại Controller. Các giá trị mặc định và hành vi phân trang trong phần này là đề xuất cho bản đầu.

### Chốt màn hình và hợp đồng HTTP

Hình dung bảng quản trị giống màn hình xem sổ đăng ký nhà xe. Mỗi lần mở, lễ tân xem một trang, thấy tên, domain, gói và trạng thái, rồi dùng ID để mở hồ sơ chi tiết. Cả nhà xe đang hoạt động và nhà xe đã khóa đều có mặt trong sổ.

| Nội dung | Đề xuất cho bản đầu |
|---|---|
| Quyền truy cập | `SUPER_ADMIN`, xem nhà xe toàn hệ thống |
| Query params | `page` mặc định `0`, `size` mặc định `20` |
| Giới hạn | `page >= 0`, `1 <= size <= 100`. Sai kiểu hoặc ngoài giới hạn trả `400` |
| Thứ tự | `createdAt` giảm dần, sau đó `id` giảm dần để thứ tự ổn định khi thời điểm tạo giống nhau |
| Dữ liệu mỗi dòng | Dùng `TenantResponseDTO` hiện có. Bảng hiển thị `id`, `name`, `domain`, `planTier`, `isActive`. API cũng trả các trường logo, liên hệ và thời điểm tạo/cập nhật của DTO |
| Thành công | `200 OK`, dữ liệu nằm trong `ApiResponse<PageResponse<TenantResponseDTO>>` |
| Trang không có bản ghi | `200 OK`, `data.items` là mảng rỗng, metadata vẫn phản ánh tổng theo truy vấn |
| Lỗi quyền | `401` khi chưa xác thực, `403` khi tài khoản đã xác thực thiếu quyền Super Admin |

Ví dụ `GET /api/v1/tenants?page=1&size=10` lấy trang thứ hai. Với 25 nhà xe, trang đó có 10 dòng, `totalElements` là 25 và `totalPages` là 3. Trang có chỉ số 2 có 5 dòng, `pageSize` vẫn là 10, `isLast` là `true`.

Danh sách chủ (`tenantAdmins`) chỉ có ở API chi tiết `GET /api/v1/tenants/{id}`, xem mục "Chi tiết nhà xe". Mỗi dòng của trang danh sách dùng dữ liệu từ `tenants`.

### Tự viết theo thứ tự file

#### Bước 1. `common/dto/PageResponse.java`

Tạo lớp generic dùng chung theo mục 6.1 của quy chuẩn. `T` là kiểu của từng phần tử trong `items`. Ở API này, dùng lại [TenantResponseDTO](../../../backend/src/main/java/com/carrental/car_rental_backend/tenant/dto/response/TenantResponseDTO.java), gồm cả cách cố định tên JSON `isActive` trên getter.

| Thuộc tính | Kiểu | Lấy từ `Page<T>` |
|---|---|---|
| `items` | `List<T>` | `getContent()` |
| `pageNumber` | `int` | `getNumber()` |
| `pageSize` | `int` | `getSize()` |
| `totalElements` | `long` | `getTotalElements()` |
| `totalPages` | `int` | `getTotalPages()` |
| `isLast` | `boolean` | `isLast()` |

Method `from` nhận `Page<T>` và tạo `PageResponse<T>` từ sáu giá trị trên. Có thể hình dung `PageResponse<T>` giống kiểu generic của frontend chứa một mảng dữ liệu và metadata cho nút chuyển trang. Kiểm tra tên JSON của `isLast` giống bài học về `isActive` và khai báo tên tường minh trên getter nếu cần giữ đúng hợp đồng.

#### Bước 2. `TenantService` và `TenantServiceImpl`

Khai báo method `listTenants` nhận `page` và `size` kiểu `int`, trả `Page<TenantResponseDTO>`. Trong implementation, tự triển khai theo thứ tự sau.

1. Kiểm tra giới hạn `page` và `size`. Nếu sai, dùng `AppException` và `ErrorCode.BAD_REQUEST` có sẵn, kèm thông báo chỉ rõ tham số cần sửa. Kiểm tra trước khi tạo `PageRequest` để API dùng hợp đồng lỗi `400` của dự án.
2. Tạo `PageRequest` từ `page`, `size` và `Sort` theo hai thuộc tính Java `createdAt`, `id`. `PageRequest` là một implementation của `Pageable`, mang số trang, kích thước và thứ tự cho Spring Data.
3. Gọi `tenantRepository.findAll(pageable)`, nhận `Page<Tenant>`. `TenantRepository` đã kế thừa method này từ `JpaRepository`. Spring Data truyền phần sắp xếp và giới hạn trang xuống DB. Khi cần tính tổng, nó thực hiện thêm truy vấn đếm.
4. Dùng `Page.map` để chuyển từng `Tenant` thành `TenantResponseDTO`, rồi trả trang DTO. Cách nghĩ giống `Array.map` trong TypeScript, đồng thời `Page.map` giữ metadata của trang. Dùng lại method `toResponse` đã tách từ `createTenant`, truyền vào `Page.map` dưới dạng method reference.

Đặt `@Transactional(readOnly = true)` trực tiếp trên method đọc của `TenantServiceImpl`. File đã dùng import `org.springframework.transaction.annotation.Transactional` nên có thuộc tính `readOnly`. Annotation được Spring đọc để thiết lập interceptor quanh lời gọi qua bean, tạo ranh giới giao dịch và cung cấp gợi ý read-only cho tầng JPA/Hibernate. Method `createTenant` tiếp tục dùng giao dịch ghi mặc định.

#### Bước 3. `TenantController.java`

Thêm một method GET vào Controller đang có base path `/api/v1/tenants`.

1. Dùng `@GetMapping` để Spring MVC đăng ký method cho HTTP GET tại base path.
2. Dùng `@RequestParam` để Spring MVC đọc `page`, `size` từ query string, áp dụng giá trị mặc định và chuyển sang `int`. Lỗi chuyển kiểu đi qua handler `MethodArgumentTypeMismatchException` hiện có.
3. Áp dụng `@PreAuthorize` với điều kiện Super Admin như `createTenant`. Spring Security dùng method interceptor để kiểm tra quyền trước khi gọi method. Phạm vi toàn hệ thống đến từ quyền của người gọi đã xác thực.
4. Gọi Service để nhận `Page<TenantResponseDTO>`, chuyển trang sang `PageResponse<TenantResponseDTO>` bằng `PageResponse.from`, rồi bọc bằng `ApiResponse.success` và trả `200 OK`. Bước chuyển đổi này đặt danh sách tại `data.items` theo hợp đồng JSON của dự án.

Nguồn đối chiếu gồm [TenantController](../../../backend/src/main/java/com/carrental/car_rental_backend/tenant/controller/TenantController.java), [TenantRepository](../../../backend/src/main/java/com/carrental/car_rental_backend/tenant/repository/TenantRepository.java) và [GlobalExceptionHandler](../../../backend/src/main/java/com/carrental/car_rental_backend/common/exception/GlobalExceptionHandler.java).

### Tự kiểm chứng

| Ca thử | Kết quả cần kiểm tra |
|---|---|
| Super Admin gọi GET thiếu query params | `200`, `pageNumber=0`, `pageSize=20`, tên JSON là `isActive` và `isLast` |
| Có ít nhất hai nhà xe, gọi trang 0 và trang 1 với `size=1` | Mỗi trang có một nhà xe, ID khác nhau, tổng bản ghi giống nhau khi dữ liệu đứng yên |
| Trang cuối chỉ có một phần dữ liệu | `pageSize` bằng kích thước yêu cầu, `items` có số dòng thực tế, `isLast=true` |
| Trang nằm ngoài dữ liệu | `200`, `items=[]`, giữ tổng bản ghi và tổng trang của truy vấn |
| `page=-1`, `size=0`, `size=101` hoặc `page=abc` | `400`, lỗi chỉ ra tham số cần sửa |
| Chưa xác thực hoặc dùng tài khoản `TENANT_ADMIN` | `401` hoặc `403` tương ứng |

Ca test đầu theo Arrange–Act–Assert có thể chuẩn bị hai nhà xe trong một `Page` với metadata đã biết, gọi Service, rồi kiểm tra trường của từng DTO cùng số trang và tổng bản ghi. Ca phân quyền thực hiện ở lớp kiểm thử HTTP hoặc qua Swagger.

**Câu tự kiểm tra:** Vì sao trang cuối có thể chỉ có 5 `items` mà `pageSize` vẫn bằng 10? Khi frontend cần biết có bao nhiêu trang, con số nào cho biết tổng số dòng trong DB?

Từ khóa tra cứu gồm `Spring Data JpaRepository findAll Pageable`, `Spring Data Page map preserve pagination`, `Spring MVC RequestParam defaultValue` và `Spring transactional readOnly`.

### Bước 4. Tìm kiếm và lọc

Thêm ngày 29/11/2026. Hình dung sổ đăng ký có thêm ô tra cứu và nút gạt trạng thái. Không gõ gì, không gạt gì thì vẫn xem cả sổ như cũ.

#### Quyết định đã chốt

| Nội dung | Quy tắc |
|---|---|
| Query params mới | `keyword` (chuỗi) và `isActive` (`true`/`false`), đều tùy chọn. Không gửi thì không lọc theo tham số đó. Frontend cũ không gửi hai tham số này vẫn chạy như trước |
| Cột tìm theo `keyword` | `name` và `domain` |
| Kiểu khớp | Khớp một phần, không phân biệt hoa thường |
| `keyword` rỗng hoặc toàn khoảng trắng | Coi như không lọc, không báo lỗi |
| `isActive` rỗng | Spring đổi thành `null`, coi như không lọc. Giá trị sai kiểu như `abc` trả `400` qua handler type mismatch |
| Kết hợp với phân trang | Thứ tự, giới hạn `page`/`size` và hợp đồng `PageResponse` giữ nguyên. `totalElements` tính theo kết quả đã lọc |

#### Cách làm

1. **Repository.** Thêm `searchTenants(String keywordPattern, Boolean isActive, Pageable pageable)` trả `Page<Tenant>`, dùng `@Query` JPQL (không bật `nativeQuery`). Mỗi bộ lọc viết theo dạng `(:thamSo IS NULL OR <điều kiện>)`: tham số `null` làm cả cụm luôn đúng nên không lọc. Cụm keyword so `LOWER(t.name)` và `LOWER(t.domain)` với `LIKE :keywordPattern`, ba vế đặt chung một cặp ngoặc trước khi `AND` với cụm `isActive`. Không viết `ORDER BY`; Spring Data gắn sắp xếp và `LIMIT/OFFSET` từ `Pageable`, đồng thời tự sinh câu đếm. Hai tham số lọc gắn `@Param`, riêng `Pageable` thì không.
2. **Service.** `listTenants` nhận thêm `String keyword`, `Boolean isActive`. Sau bước kiểm tra `page`/`size`, khai báo `keywordPattern` bằng `null`; nếu `keyword` khác `null` và không rỗng thì gán chuỗi đã bỏ khoảng trắng hai đầu, chữ thường với `Locale.ROOT`, bọc `%` hai đầu. Gọi `searchTenants` thay cho `findAll`.
3. **Controller.** Thêm `@RequestParam(name = "keyword", required = false) String` và `@RequestParam(name = "isActive", required = false) Boolean`, không đặt `defaultValue`. Dùng kiểu `Boolean` vì `boolean` không biểu diễn được trạng thái "không lọc".

**Những lỗi đã gặp khi tự viết:** viết tham số JPQL thiếu dấu `:`; dùng `= null` thay `IS NULL` (so sánh với `NULL` không bao giờ ra `true`); bật `nativeQuery` cho câu JPQL; thiếu ngoặc nên `AND` chỉ gắn với vế `OR` cuối; gọi `isBlank()` khi `keyword` có thể `null`; chuỗi format thiếu hoặc thừa `%`; khai báo biến trong khối `if` rồi dùng bên ngoài; import nhầm `Pageable` của springdoc.

#### Tự kiểm chứng

Kết quả smoke test ngày 29/11 với 4 nhà xe đang hoạt động:

| Ca thử | Kết quả |
|---|---|
| Không param | 4 nhà xe như trước |
| `keyword=rentcar` / `keyword=EXAMPLE.COM` | Khớp theo `name` / theo `domain`, không phân biệt hoa thường |
| `keyword` rỗng hoặc toàn khoảng trắng | 4, không lọc |
| `isActive=false` | 0 |
| `keyword=rentcar&isActive=false` | 0, hai bộ lọc kết hợp bằng `AND` |
| `keyword=test&size=1&page=1` | 1 item, `totalElements=2` |
| `keyword=Hà Nội` | Khớp; `keyword=ha noi` không khớp |
| `isActive=abc` | `400` |

**Giới hạn đã biết, chưa xử lý:**
- Không bỏ dấu tiếng Việt: `ha noi` không ra "Hà Nội". Hướng xử lý: extension `unaccent` của PostgreSQL.
- `%` và `_` trong `keyword` là ký tự đại diện của `LIKE`, nên `keyword=%` hoặc `keyword=_` trả mọi nhà xe. Hướng đã chọn ngày 30/11: đổi sang `LOCATE`, xem Bước 5 bên dưới.
- `LIKE '%x%'` không dùng được index B-tree. Bảng `tenants` nhỏ nên chấp nhận; bảng lớn cần index `pg_trgm`.
- Controller đã có bốn `@RequestParam`. Khi thêm bộ lọc tiếp theo như `planTier`, cân nhắc gom vào DTO và nhận bằng `@ModelAttribute`.

**Câu tự kiểm tra:** Nếu bỏ phần `:isActive IS NULL OR` trong query, gọi GET không có `isActive` sẽ trả gì, và vì sao? Nếu Service quên đổi `keyword` rỗng thành `null`, `LIKE '%%'` khớp những dòng nào?

Từ khóa tra cứu gồm `Spring Data JPA @Query JPQL optional parameter IS NULL`, `SQL NULL comparison IS NULL`, `SQL AND OR operator precedence`, `Java String.format percent escape` và `Spring RequestParam required false Boolean`.

### Bước 5. Sửa ký tự đại diện trong keyword

Thêm ngày 01/12/2026, chưa triển khai. `LOCATE(chuỗi_con, chuỗi)` là hàm chuẩn JPQL, trả vị trí xuất hiện (đếm từ 1) hoặc `0` nếu không có. Hàm không có ký tự đại diện nên `%` và `_` chỉ là ký tự thường, không cần escape. Hibernate dịch sang hàm tương đương của PostgreSQL (`position`/`strpos`).

| File | Hiện tại | Đổi thành |
|---|---|---|
| `TenantRepository.searchTenants`, điều kiện null | `:keywordPattern IS NULL` | `:keyword IS NULL` |
| `TenantRepository.searchTenants`, khớp `name` | `LOWER(t.name) LIKE :keywordPattern` | `LOCATE(:keyword, LOWER(t.name)) > 0` |
| `TenantRepository.searchTenants`, khớp `domain` | `LOWER(t.domain) LIKE :keywordPattern` | `LOCATE(:keyword, LOWER(t.domain)) > 0` |
| `TenantRepository.searchTenants`, tham số | `@Param("keywordPattern") String keywordPattern` | `@Param("keyword") String keyword` |
| `TenantServiceImpl.listTenants`, khai báo | `String keywordPattern = null;` | `String normalizedKeyword = null;` |
| `TenantServiceImpl.listTenants`, gán | `String.format("%%%s%%", keyword.trim().toLowerCase(Locale.ROOT))` | `keyword.trim().toLowerCase(Locale.ROOT)` |
| `TenantServiceImpl.listTenants`, gọi | `searchTenants(keywordPattern, ...)` | `searchTenants(normalizedKeyword, ...)` |

Giữ nguyên cặp ngoặc bao cụm keyword và cụm `isActive`. Thứ tự tham số là `LOCATE(cái cần tìm, chỗ để tìm)`. Keyword vẫn phải đổi sang chữ thường ở Java vì `LOCATE` phân biệt hoa thường. Unit test `should_search_with_trimmed_lowercase_contains_pattern` sẽ đỏ vì còn chờ `"%rentcar hn%"`; đó là dấu hiệu code đã đổi, test sửa theo sau.

| Smoke test | Mong đợi |
|---|---|
| `keyword=%` / `keyword=_` | `items: []` |
| `keyword=rentcar` / `keyword=EXAMPLE.COM` | Khớp theo `name` / theo `domain` như trước |
| `keyword` toàn khoảng trắng | Không lọc |
| `keyword=rentcar&isActive=false` | `items: []` |

**Câu tự kiểm tra:** Đổi `> 0` thành `>= 0` thì `keyword=abcxyz` trả gì, vì sao?

## Chi tiết nhà xe

Thêm ngày 29/11/2026. Từ sổ đăng ký, lễ tân bấm vào một dòng để mở hồ sơ chi tiết: thông tin quán kèm danh sách người đang đứng tên chủ. Hồ sơ không tồn tại thì báo không tìm thấy.

### Quyết định đã chốt

| Nội dung | Quy tắc |
|---|---|
| Quyền | Chỉ `SUPER_ADMIN`, kể cả chủ nhà xe cũng không xem qua API này |
| Đường dẫn | `GET /api/v1/tenants/{id}`, `id` là UUID |
| Thành công | `200`, `ApiResponse<TenantDetailResponseDTO>` gồm `tenant` và `tenantAdmins` |
| Không tìm thấy | `404 TENANT_NOT_FOUND` |
| `id` sai định dạng | `400` qua handler type mismatch, chưa vào Service |
| Nhà xe không có role `TENANT_ADMIN` | Vẫn trả hồ sơ, `tenantAdmins` rỗng |
| Chưa trả | Cấu hình vận hành (`tenant_configs`) |

Response lồng `tenant` để dùng lại `TenantResponseDTO` và `toResponse`, kể cả cách cố định key `isActive`. Đổi lại frontend đọc `data.tenant.name` thay vì `data.name`.

### Cấu trúc file

| File | Nội dung |
|---|---|
| `ErrorCode` | Thêm `TENANT_NOT_FOUND` (404) |
| `tenant/dto/response/TenantAdminSummaryDTO.java` | `userId` (`UUID`), `fullName`, `email`, `isActive` (`Boolean`). Hậu tố `Summary` theo tiền lệ `TenantSummaryDTO` của Auth: chỉ lấy 4 trong khoảng 10 field của `User` |
| `tenant/dto/response/TenantDetailResponseDTO.java` | `tenant` (`TenantResponseDTO`), `tenantAdmins` (`List<TenantAdminSummaryDTO>`) |
| `RoleRepository` | `Optional<Role> findByTenantIdAndCode(UUID, String)` |
| `UserTenantRepository` | `List<UserTenant> findAllByTenantIdAndRoleId(UUID, UUID)` |
| `TenantService` / `Impl` | `TenantDetailResponseDTO getTenantDetail(UUID id)`, `@Transactional(readOnly = true)` |
| `TenantController` | `@GetMapping("/{id}")`, `@PreAuthorize("hasRole('SUPER_ADMIN')")`, `@PathVariable(name = "id") UUID id` |

Hai method repository thuộc module Account; báo người phụ trách Account khi thêm. Không dùng `RoleRepository.findByCode` đang có: mỗi nhà xe có role `TENANT_ADMIN` riêng nên tìm theo `code` mà thiếu `tenantId` sẽ ra nhiều dòng hoặc lấy nhầm role của nhà xe khác.

**Bẫy tên và kiểu:** field của `User` là `fullname`, getter là `getFullname()`; DTO đặt `fullName`. `isActive` trong DTO dùng `Boolean`: Lombok sinh `getIsActive()` nên Jackson ra key `isActive` mà không cần `@JsonProperty`. Với `boolean`, getter là `isActive()` và key bị cắt thành `active`.

### Thuật toán Service

1. `findById(id)`, không có thì ném `AppException(ErrorCode.TENANT_NOT_FOUND)` qua `orElseThrow`.
2. `findByTenantIdAndCode(id, RoleConstant.TENANT_ADMIN)` trả `Optional<Role>`.
3. Khai báo `tenantAdmins` bằng `List.of()` bên ngoài `if`. Nếu có role thì làm tiếp và gán lại.
4. `findAllByTenantIdAndRoleId(id, roleId)` lấy các membership.
5. Gom `userId` bằng Stream (`map(UserTenant::getUserId).toList()`), gọi `userRepository.findAllById` một lần.
6. Map từng `User` qua method `private static toAdminSummary`.
7. Build `TenantDetailResponseDTO` với `toResponse(tenant)` và `tenantAdmins`.

Service luôn chạy 4 câu `SELECT` (tenant, role, membership, users), không phụ thuộc số chủ. Gọi `findById` cho từng chủ trong vòng lặp sẽ thành lỗi N+1. `findAllById` nhận list rỗng thì trả list rỗng mà không chạy query.

### Tự kiểm chứng

Smoke test ngày 29/11:

| Ca thử | Kết quả |
|---|---|
| Super Admin xem RentCar Hà Nội | `200`, `tenantAdmins` có `admin@rentcarhanoi.vn`, key `fullName`, `isActive` |
| UUID không tồn tại | `404 TENANT_NOT_FOUND` |
| `/tenants/abc` | `400` |
| Không token | `401` |
| `TENANT_ADMIN` trước và sau `select-tenant`, xem nhà xe của mình hoặc nhà xe khác; `STAFF` | `403` |
| Số câu SQL cho một request | 6: 2 của JWT filter (`users`), 4 của Service |

**Lỗi đã gặp khi tự viết:** Controller thiếu `@PreAuthorize` trên method mới. `SecurityConfig` chỉ yêu cầu đã đăng nhập, nên mọi tài khoản của mọi nhà xe xem được hồ sơ và email chủ của nhà xe khác. Code vẫn biên dịch và ca Super Admin vẫn `200`; chỉ ca kiểm thử sai quyền mới lộ lỗi. Mỗi endpoint mới cần có ca `403` trong bảng kiểm thử.

**Câu tự kiểm tra:** Nếu đặt `@PreAuthorize` ở mức class thay vì từng method, endpoint thêm sau này an toàn hơn hay dễ lỗi hơn? `findAllById` có giữ thứ tự theo list ID truyền vào không?

Từ khóa tra cứu gồm `Java Optional orElseThrow`, `Spring Data derived query findByAnd`, `Java Stream map toList`, `N+1 query problem JPA`, `Spring PathVariable UUID` và `Lombok Boolean getter Jackson`.

## Khóa và mở nhà xe

Thêm ngày 30/11/2026. Super Admin tạm ngưng một nhà xe (ví dụ quá hạn thanh toán) hoặc cho hoạt động lại. Giống bấm nút thang máy lên tầng 5 khi đèn đã sáng: bấm thêm không báo lỗi, thang vẫn lên tầng 5.

### Quyết định đã chốt

| Nội dung | Quy tắc |
|---|---|
| Quyền | Chỉ `SUPER_ADMIN` |
| Đường dẫn | `PATCH /api/v1/tenants/{id}/status`, body `{ "isActive": true/false }` |
| Thành công | `200`, `ApiResponse<TenantResponseDTO>` với trạng thái sau khi cập nhật |
| Trạng thái gửi lên trùng trạng thái hiện tại | `200`, không ghi DB, `updatedAt` giữ nguyên (idempotent) |
| Thiếu `isActive` / sai kiểu | `400 VALIDATION_ERROR` / `400 MALFORMED_JSON` |
| Không tìm thấy | `404 TENANT_NOT_FOUND` |
| Lý do khóa | Không nhận. Bảng `tenants` không có cột lưu, chưa có yêu cầu (YAGNI) |
| Người đang làm việc trong nhà xe bị khóa | Không cần code thêm: filter JWT nạp lại nhà xe mỗi request và trả `403` ([CustomUserDetailsServiceImpl.java:55](../../../backend/src/main/java/com/carrental/car_rental_backend/auth/service/impl/CustomUserDetailsServiceImpl.java#L55)); `select-tenant` cũng chặn |

### Cấu trúc file

| File | Nội dung |
|---|---|
| `tenant/dto/request/UpdateTenantStatusRequestDTO.java` | `@NotNull Boolean isActive`. Phải dùng `Boolean`: với `boolean`, body `{}` thành `false` và nhà xe bị khóa im lặng; `@NotNull` trên kiểu nguyên thủy không có tác dụng |
| `Tenant` (entity) | `public void changeActiveStatus(boolean isActive)`. Không thêm `@Setter` cho cả class vì sẽ mở quyền sửa `id`, `domain`, `planTier` |
| `TenantService` / `Impl` | `TenantResponseDTO updateTenantStatus(UUID id, boolean isActive)`, `@Transactional` (không `readOnly`) |
| `TenantController` | `@PatchMapping("/{id}/status")`, `@PreAuthorize("hasRole('SUPER_ADMIN')")`, `@Valid @RequestBody`, truyền `request.getIsActive()` xuống Service |

### Thuật toán Service

1. `findById(id)`, không có thì ném `AppException(ErrorCode.TENANT_NOT_FOUND)`.
2. Nếu `tenant.isActive() == isActive` thì trả `toResponse(tenant)` ngay.
3. `tenant.changeActiveStatus(isActive)`. Không gọi `save`: entity đang được quản lý trong transaction, Hibernate tự sinh `UPDATE` (dirty checking).
4. `tenantRepository.flush()` rồi `toResponse(tenant)`. `@UpdateTimestamp` chỉ gán `updatedAt` lúc flush; map trước flush thì response mang giờ cũ.

### Tự kiểm chứng

Smoke test ngày 30/11 trên nhà xe thử, chủ là `admin@rentcarhanoi.vn`:

| Ca thử | Kết quả |
|---|---|
| Khóa | `200`, `isActive: false`, `updatedAt` mới |
| Khóa lần nữa | `200`, `updatedAt` giữ nguyên |
| Chủ dùng token đã chọn nhà xe từ trước khi khóa | `403 "Nhà xe của bạn đang chọn đã bị khóa"` |
| Chủ chọn lại nhà xe đang khóa | `403` |
| Mở khóa, chủ chọn lại nhà xe | `200`, `200` |
| Body `{}` | `400 VALIDATION_ERROR`, DB không đổi |
| `{"isActive": "abc"}` | `400 MALFORMED_JSON` |
| UUID không tồn tại / `abc` | `404 TENANT_NOT_FOUND` / `400` |
| Token `TENANT_ADMIN` / không token | `403` / `401`, DB không đổi |

Unit test trong `TenantServiceImplTest`: khóa, mở, trạng thái trùng không gọi `flush`, không tìm thấy nhà xe.

**Lỗi đã gặp khi tự viết:** thiếu `@Transactional` trên method mới. API vẫn chạy đúng vì `open-in-view` mặc định giữ persistence context suốt request, và `flush()` của repository tự mở transaction riêng. Tắt `open-in-view` thì entity bị detached, API trả `200` nhưng DB không đổi. Unit test dùng mock không bắt được lỗi này; chỉ đọc code hoặc integration test mới thấy.

**Câu tự kiểm tra:** Nếu bỏ bước 2, gửi trạng thái trùng có sinh câu `UPDATE` không, và `updatedAt` có đổi không?

Từ khóa tra cứu gồm `idempotent HTTP PATCH`, `Hibernate dirty checking managed entity`, `Spring open-in-view detached entity`, `Hibernate UpdateTimestamp flush` và `JPA entity setter vs domain method`.

## Sửa hồ sơ nhà xe

Thêm ngày 30/11/2026. Super Admin sửa thông tin hiển thị và liên hệ của một nhà xe: tên, logo, email, số điện thoại. Giống viết lại tấm danh thiếp: in lại cả tấm, ô nào để trống thì tấm mới không có ô đó.

### Quyết định đã chốt

| Nội dung | Quy tắc |
|---|---|
| Quyền | Chỉ `SUPER_ADMIN` |
| Đường dẫn | `PUT /api/v1/tenants/{id}`, thay toàn bộ 4 trường hồ sơ |
| Trường được sửa | `name` (bắt buộc), `logoUrl`, `contactEmail`, `contactPhone` |
| Không sửa | `domain` (định danh, tài liệu còn mâu thuẫn subdomain/domain riêng), `planTier`, `settings`, `isActive` (luồng riêng). Gửi kèm trong body thì bị bỏ qua |
| Giá trị rỗng | `name` được `trim()`; trường tùy chọn thiếu, `""` hoặc toàn khoảng trắng lưu `null`, có nội dung thì `trim()`. Ngoại lệ: `contactEmail` toàn khoảng trắng bị `@Email` trả `400 VALIDATION_ERROR` |
| Thành công | `200`, `ApiResponse<TenantResponseDTO>` |
| Nhà xe đang khóa | Vẫn sửa được: khóa chỉ chặn người dùng của nhà xe, Super Admin cần cập nhật liên hệ trước khi mở |
| Gửi lại y hệt dữ liệu cũ | `200`, không sinh `UPDATE`, `updatedAt` giữ nguyên nhờ dirty checking; không cần nhánh so sánh riêng |
| Không tìm thấy / sai dữ liệu | `404 TENANT_NOT_FOUND` / `400 VALIDATION_ERROR` hoặc `400 MALFORMED_JSON` |
| Danh sách chủ | Không thuộc API này. Thêm/gỡ chủ là câu hỏi mở Q9, chờ trưởng nhóm chốt |

### Cấu trúc file

| File | Nội dung |
|---|---|
| `tenant/dto/request/UpdateTenantRequestDTO.java` | 4 field, validation và message giống `CreateTenantRequestDTO`. DTO riêng vì DTO tạo mới bắt buộc `domain` và `adminUserIds` |
| `Tenant` (entity) | `public void updateProfile(String name, String logoUrl, String contactEmail, String contactPhone)`. Nhận chuỗi, không nhận DTO, để entity không phụ thuộc tầng request |
| `TenantService` / `Impl` | `TenantResponseDTO updateTenant(UUID id, UpdateTenantRequestDTO request)`, `@Transactional` (không `readOnly`). Thêm `findTenantOrThrow(UUID id)` dùng chung cho 3 method và `blankToNull(String value)` |
| `TenantController` | `@PutMapping("/{id}")`, `@PreAuthorize("hasRole('SUPER_ADMIN')")`, `@Valid @RequestBody UpdateTenantRequestDTO` |

### Thuật toán Service

1. `findTenantOrThrow(id)`.
2. `tenant.updateProfile(request.getName().trim(), blankToNull(logoUrl), blankToNull(contactEmail), blankToNull(contactPhone))`. `trim()` trực tiếp an toàn vì `@NotBlank` đã chặn `null`. `blankToNull` cần thiết vì `@Email` coi `""` là hợp lệ.
3. `tenantRepository.flush()` rồi `toResponse(tenant)`, cùng lý do `@UpdateTimestamp` như mục khóa/mở.

### Tự kiểm chứng

Smoke test ngày 30/11 trên nhà xe thử:

| Ca thử | Kết quả |
|---|---|
| Sửa đủ 4 trường, body kèm `"domain"` lạ | `200`, domain trong DB không đổi |
| Gửi lại y hệt | `200`, `updated_at` giữ nguyên |
| `name` có khoảng trắng; `logoUrl: ""`, `contactPhone: "   "`, thiếu email | `name` được trim, 3 trường tùy chọn là `NULL` |
| `name` toàn khoảng trắng / 256 ký tự / email sai | `400 VALIDATION_ERROR` kèm lỗi theo trường |
| Body không phải JSON | `400 MALFORMED_JSON` |
| UUID không tồn tại | `404 TENANT_NOT_FOUND` |
| Nhà xe đang khóa | `200`, sửa được, trạng thái vẫn khóa |
| Token `TENANT_ADMIN` / không token | `403` / `401` |

Unit test trong `TenantServiceImplTest` (5 ca): sửa và trim tên kèm `flush`, trường tùy chọn rỗng thành `null`, trường tùy chọn có nội dung được trim, nhà xe khóa sửa được mà không đổi domain/gói/trạng thái, không tìm thấy nhà xe.

**Lỗi đã gặp khi tự viết:** dùng `@PostMapping("/{id}")` thay cho `@PutMapping`. Code vẫn compile vì `PostMapping` đã import sẵn cho API tạo, nên chỉ review hoặc gọi thử mới thấy. Khi đổi sang `@PutMapping` lại quên import; `mvnw compile` báo `BUILD SUCCESS` vì bỏ qua biên dịch ("Nothing to compile"), lỗi chỉ hiện ở Problems của IDE.

**Câu tự kiểm tra:** Nếu bỏ `flush()`, response sai ở trường nào? Vì sao `name` dùng `trim()` trực tiếp còn 3 trường kia qua `blankToNull`?

Từ khóa tra cứu gồm `HTTP PUT vs PATCH semantics`, `Hibernate dirty checking no-op update`, `Jakarta Bean Validation Email empty string` và `Maven incremental compilation stale`.

## Thêm chủ nhà xe

Thêm và triển khai ngày 01/12/2026. Trưởng nhóm chốt việc thêm/bớt `TENANT_ADMIN` do Super Admin phụ trách; việc đặt API trong module Tenant vẫn cần trưởng nhóm xác nhận. Hiện chủ chỉ được gán một lần lúc tạo nhà xe; API này cho Super Admin thêm chủ cho nhà xe đã có.

### Quyết định áp dụng

| Nội dung | Quy tắc |
|---|---|
| Quyền | Chỉ `SUPER_ADMIN` |
| Đường dẫn | `POST /api/v1/tenants/{id}/admins`, body `{ "userId": "..." }`, mỗi lần một người |
| Kiểm tra user | Dùng lại `validateAdminUsers`: không tồn tại `404 TENANT_ADMIN_NOT_FOUND`, bị khóa `400 TENANT_ADMIN_INACTIVE`, là Super Admin `400 TENANT_ADMIN_IS_SUPER_ADMIN` |
| Đã là `TENANT_ADMIN` của nhà xe | `409 TENANT_ADMIN_ALREADY_ASSIGNED` |
| Đang là `STAFF`/`SALE` của nhà xe | Nâng role lên `TENANT_ADMIN`. Không thêm dòng mới được vì khóa chính `user_tenants (user_id, tenant_id)` |
| Chưa thuộc nhà xe | Thêm một dòng `user_tenants` |
| Nhà xe không có role `TENANT_ADMIN` | `500 TENANT_ADMIN_ROLE_MISSING`: dữ liệu hỏng, không phải lỗi người gọi |
| Nhà xe đang khóa | Vẫn thêm được |
| Thành công | `200`, `ApiResponse<TenantDetailResponseDTO>`: chi tiết nhà xe kèm danh sách admin mới, để màn chi tiết vẽ lại ngay. Không trả `201` vì response không phải tài nguyên vừa tạo và ca nâng role không tạo gì mới |

### Cấu trúc file

| File | Nội dung |
|---|---|
| `tenant/dto/request/AddTenantAdminRequestDTO.java` (mới) | `@Data`, `@NoArgsConstructor`, `@AllArgsConstructor`, `@Builder`; `@NotNull(message = "Vui lòng chọn tài khoản làm chủ nhà xe") private UUID userId;` |
| `ErrorCode` | Thêm trước `TENANT_NOT_FOUND`: `TENANT_ADMIN_ALREADY_ASSIGNED("TENANT_ADMIN_ALREADY_ASSIGNED", "Tài khoản này đã là chủ của nhà xe", HttpStatus.CONFLICT)` và `TENANT_ADMIN_ROLE_MISSING("TENANT_ADMIN_ROLE_MISSING", "Nhà xe chưa có vai trò chủ nhà xe", HttpStatus.INTERNAL_SERVER_ERROR)` |
| `TenantService` / `Impl` | `TenantDetailResponseDTO addTenantAdmin(UUID id, AddTenantAdminRequestDTO request)`, `@Override` và `@Transactional` (không `readOnly`) |
| `TenantController` | `@PostMapping("/{id}/admins")`, `@PreAuthorize("hasRole('SUPER_ADMIN')")`, `@PathVariable(name = "id") UUID id, @Valid @RequestBody AddTenantAdminRequestDTO request`, trả `ResponseEntity.ok(ApiResponse.success(response, "Thêm chủ nhà xe thành công"))` |

### Thuật toán Service

| # | Việc | Tên biến, method, mã lỗi |
|---|---|---|
| 1 | Lấy nhà xe | `findTenantOrThrow(id)` |
| 2 | Kiểm tra user bằng hàm có sẵn | `User adminUser = validateAdminUsers(List.of(request.getUserId())).get(0);` |
| 3 | Lấy role chủ của nhà xe | `Role adminRole = this.roleRepository.findByTenantIdAndCode(id, RoleConstant.TENANT_ADMIN).orElseThrow(() -> new AppException(ErrorCode.TENANT_ADMIN_ROLE_MISSING));` |
| 4 | Tìm membership hiện tại | `Optional<UserTenant> existingMembership = this.userTenantRepository.findByUserIdAndTenantId(adminUser.getId(), id);` |
| 5a | Có membership và `adminRole.getId().equals(existingMembership.get().getRoleId())` | `throw new AppException(ErrorCode.TENANT_ADMIN_ALREADY_ASSIGNED);` |
| 5b | `else if (existingMembership.isPresent())` | `existingMembership.get().setRoleId(adminRole.getId());`, không gọi `save`: entity đang managed, dirty checking sinh `UPDATE` |
| 5c | `else` | `UserTenant newMembership = UserTenant.builder().tenantId(id).userId(adminUser.getId()).roleId(adminRole.getId()).joinedAt(Instant.now()).build();` rồi `this.userTenantRepository.save(newMembership);` |
| 6 | Đẩy SQL trong transaction | `this.tenantRepository.flush();` |
| 7 | Trả chi tiết mới | `return getTenantDetail(id);` |

Ghi chú:
- `List.of(...)` rồi `.get(0)` để dùng lại cả 3 kiểm tra của `validateAdminUsers`. Dự án dùng Java 17 nên không có `getFirst()`.
- So `UUID` bằng `equals`, không dùng `==`.
- Gọi `getTenantDetail` qua `this` không đi qua proxy, nên `readOnly = true` của nó bị bỏ qua và method chạy trong transaction ghi hiện tại. Nhờ `flush()` ở bước 6, query đọc danh sách admin thấy người mới.
- Giới hạn đã biết: nâng `STAFF` lên admin thì các dòng `user_branches` cũ vẫn còn. Không gây lỗi vì `TENANT_ADMIN` được vào mọi chi nhánh, nhưng là dữ liệu thừa.

### Tự kiểm chứng

| Ca thử | Mong đợi |
|---|---|
| Thêm user hoạt động, chưa thuộc nhà xe | `200`, có trong `tenantAdmins` |
| Gọi lại y hệt | `409 TENANT_ADMIN_ALREADY_ASSIGNED` |
| Thêm `staff@rentcarhanoi.vn` vào RentCar Hà Nội | `200`, người này nằm trong `tenantAdmins` |
| `userId` không tồn tại / của Super Admin | `404 TENANT_ADMIN_NOT_FOUND` / `400 TENANT_ADMIN_IS_SUPER_ADMIN` |
| Body `{}` | `400`, message "Vui lòng chọn tài khoản làm chủ nhà xe" |
| `{id}` không tồn tại | `404 TENANT_NOT_FOUND` |
| Nhà xe đang khóa | `200` |
| Token `TENANT_ADMIN` / không token | `403` / `401` |

Kết quả smoke test ngày 01/12 trên các nhà xe thử: cả 12 ca trên đúng như mong đợi. Ca nâng role: chèn `sale@` làm `STAFF` với `joined_at` 2026-01-15, gọi API, DB đổi role sang `TENANT_ADMIN` và `joined_at` vẫn là 2026-01-15. Ca tài khoản khóa dùng `staff@` tạm khóa rồi mở lại; dữ liệu thử đã dọn.

Unit test trong `TenantServiceImplTest` (11 ca, tổng 44): tạo membership đúng `tenantId`/`userId`/`roleId`/`joinedAt`; response liệt kê admin mới; thứ tự `save` → `flush` → đọc danh sách admin; nâng `STAFF` không gọi `save` và giữ `joinedAt`; nhà xe khóa vẫn thêm được; từ chối đã là admin, nhà xe không tồn tại, user không tồn tại/bị khóa/là Super Admin, nhà xe thiếu role. Kiểm 5 đột biến (bỏ nhánh nâng role, bỏ `flush`, bỏ `joinedAt`, bỏ kiểm tra đã là admin, bỏ `tenantId`), lần nào cũng có test đỏ.

**Lỗi đã gặp khi tự viết:**
- Controller thiếu `return` trước `ResponseEntity.ok(...)`.
- Thiếu nhánh nâng role: chỉ có "đã là admin thì lỗi, còn lại tạo mới". Ca nâng `STAFF` vẫn chạy được một cách tình cờ, vì `save()` trên entity có ID tự gán đi đường `merge` và chép đè dòng cũ đang được theo dõi, nhưng `joined_at` bị đặt lại thành thời điểm hiện tại. Phải tách nhánh `else if` chỉ gọi `setRoleId`.
- Khi viết lại nhánh `else`: gọi `save()` không truyền đối số (lỗi compile), mất `.tenantId(id)` trong builder (nửa khóa chính thành `null`), đặt tên số nhiều `newMemberships` cho một object.

**Câu tự kiểm tra:** Ca nâng `staff@` lên admin không gọi `save()`. Câu `UPDATE` được sinh ra ở dòng nào?

Từ khóa tra cứu gồm `Hibernate dirty checking managed entity`, `Spring Transactional self-invocation proxy` và `JPA composite primary key IdClass`.

## Gỡ chủ nhà xe

Thêm và triển khai ngày 01/12/2026. Super Admin gỡ một `TENANT_ADMIN` khỏi nhà xe, ví dụ chủ cũ nghỉ. Người bị gỡ mất quyền ngay ở request kế tiếp vì `CustomUserDetailsServiceImpl` kiểm tra membership mỗi request.

### Quyết định áp dụng

| Nội dung | Quy tắc |
|---|---|
| Quyền | Chỉ `SUPER_ADMIN` |
| Đường dẫn | `DELETE /api/v1/tenants/{id}/admins/{userId}`, không có body |
| Cách gỡ | **Xóa dòng `user_tenants`**, không hạ xuống `STAFF`: `STAFF` cần chi nhánh, hạ xuống sẽ thành tài khoản treo. Muốn giữ làm nhân viên thì chủ thêm lại qua module Account |
| Người đó không phải admin của nhà xe (không thuộc nhà xe, hoặc đang là `STAFF`/`SALE`) | `404 TENANT_ADMIN_NOT_ASSIGNED`. Không đụng vào membership `STAFF`/`SALE` |
| Gỡ admin cuối cùng | `409 TENANT_LAST_ADMIN_CANNOT_BE_REMOVED`: nhà xe không có admin thì không ai quản lý |
| Nhà xe không tồn tại / thiếu role `TENANT_ADMIN` | `404 TENANT_NOT_FOUND` / `500 TENANT_ADMIN_ROLE_MISSING` (dùng lại) |
| Nhà xe đang khóa | Vẫn gỡ được |
| Thành công | `200`, `ApiResponse<TenantDetailResponseDTO>`, giống API thêm |

### Cấu trúc file

| File | Nội dung |
|---|---|
| `ErrorCode` | Thêm trước `TENANT_NOT_FOUND`: `TENANT_ADMIN_NOT_ASSIGNED("TENANT_ADMIN_NOT_ASSIGNED", "Tài khoản này không phải chủ của nhà xe", HttpStatus.NOT_FOUND)` và `TENANT_LAST_ADMIN_CANNOT_BE_REMOVED("TENANT_LAST_ADMIN_CANNOT_BE_REMOVED", "Không thể gỡ chủ cuối cùng của nhà xe", HttpStatus.CONFLICT)` |
| `TenantService` / `Impl` | `TenantDetailResponseDTO removeTenantAdmin(UUID id, UUID userId)`, `@Override` và `@Transactional`. Không cần DTO request |
| `TenantController` | `@DeleteMapping("/{id}/admins/{userId}")` (import mới `org.springframework.web.bind.annotation.DeleteMapping`), `@PreAuthorize("hasRole('SUPER_ADMIN')")`, tham số `@PathVariable(name = "id") UUID id, @PathVariable(name = "userId") UUID userId`, trả `ResponseEntity.ok(ApiResponse.success(response, "Gỡ chủ nhà xe thành công"))` |

Không thêm query mới vào module Account: `findAllByTenantIdAndRoleId` đã có, một lần gọi cho cả danh sách admin (để đếm) lẫn dòng cần xóa.

### Thuật toán Service

| # | Việc | Tên biến, method, mã lỗi |
|---|---|---|
| 1 | Lấy nhà xe | `findTenantOrThrow(id);` |
| 2 | Lấy role chủ | `Role adminRole = this.roleRepository.findByTenantIdAndCode(id, RoleConstant.TENANT_ADMIN).orElseThrow(() -> new AppException(ErrorCode.TENANT_ADMIN_ROLE_MISSING));` |
| 3 | Lấy mọi admin của nhà xe | `List<UserTenant> adminMemberships = this.userTenantRepository.findAllByTenantIdAndRoleId(id, adminRole.getId());` |
| 4 | Tìm dòng của người cần gỡ | `UserTenant targetMembership = adminMemberships.stream().filter(membership -> membership.getUserId().equals(userId)).findFirst().orElseThrow(() -> new AppException(ErrorCode.TENANT_ADMIN_NOT_ASSIGNED));` |
| 5 | Chặn gỡ người cuối | `if (adminMemberships.size() == 1)` thì `throw new AppException(ErrorCode.TENANT_LAST_ADMIN_CANNOT_BE_REMOVED);` |
| 6 | Xóa | `this.userTenantRepository.delete(targetMembership);` |
| 7 | Đẩy SQL trong transaction | `this.tenantRepository.flush();` |
| 8 | Trả chi tiết mới | `return getTenantDetail(id);` |

Ghi chú:
- Bước 4 trước bước 5: gỡ một người không phải admin thì báo `404` đúng nghĩa, kể cả khi nhà xe chỉ có một admin.
- Bước 4 chỉ tìm trong danh sách admin, nên người đang là `STAFF`/`SALE` không bao giờ bị xóa nhầm.
- Bước 7 cần vì `delete` cũng chỉ ghi nhận trong persistence context. Không `flush`, query đọc danh sách ở bước 8 vẫn có thể thấy người vừa gỡ (Hibernate thường tự flush trước query JPQL cùng bảng, nhưng gọi tường minh thì không phụ thuộc vào điều đó).
- Giới hạn đã biết: hai Super Admin cùng lúc gỡ hai admin cuối của một nhà xe thì cả hai đều qua bước 5 và nhà xe mất hết admin. Hiếm vì chỉ Super Admin gọi; chặn triệt để cần khóa dòng (`SELECT ... FOR UPDATE`). Các dòng `user_branches` cũ (nếu người đó từng là `STAFF`) không bị xóa, nhưng không còn tác dụng vì không còn membership.

### Tự kiểm chứng

| Ca thử | Mong đợi |
|---|---|
| Nhà xe có 2 admin, gỡ 1 | `200`, `tenantAdmins` còn 1, DB mất dòng `user_tenants` |
| Gỡ tiếp người còn lại | `409 TENANT_LAST_ADMIN_CANNOT_BE_REMOVED` |
| Gỡ `userId` đang là `STAFF` của nhà xe | `404 TENANT_ADMIN_NOT_ASSIGNED`, membership `STAFF` giữ nguyên |
| Gỡ `userId` không thuộc nhà xe / không tồn tại | `404 TENANT_ADMIN_NOT_ASSIGNED` |
| Nhà xe không tồn tại / `id=abc` | `404 TENANT_NOT_FOUND` / `400` |
| Nhà xe đang khóa | `200` |
| Người bị gỡ dùng token cũ đã chọn nhà xe đó gọi API | `401 AUTH_UNAUTHORIZED` "Người dùng không thuộc tenant này" ở request kế tiếp (trước khi gỡ cùng token đó nhận `403 AUTH_FORBIDDEN` vì không phải Super Admin) |
| Token `TENANT_ADMIN` / không token | `403` / `401` |

Kết quả smoke test ngày 01/12 trên các nhà xe thử: cả 10 ca trên đúng như mong đợi. Người bị gỡ (`staff@`) dùng token đã chọn nhà xe: trước khi gỡ nhận `403 AUTH_FORBIDDEN`, sau khi gỡ nhận `401 AUTH_UNAUTHORIZED`. Gỡ `sale@` đang là `STAFF` trả `404` và membership `STAFF` vẫn còn. Dữ liệu thử đã dọn.

Unit test trong `TenantServiceImplTest` (9 ca, tổng 53): xóa đúng người; response còn admin kia; thứ tự `delete` → `flush` → đọc danh sách; nhà xe khóa vẫn gỡ được; từ chối admin cuối, người không phải admin, nhà xe một admin mà gỡ người ngoài vẫn báo `404` chứ không phải `409`, nhà xe không tồn tại, thiếu role. Kiểm 5 đột biến (đảo thứ tự kiểm tra, bỏ chặn admin cuối, bỏ `flush`, bỏ `delete`, `filter` lấy nhầm người đầu tiên), lần nào cũng có test đỏ.

**Lỗi đã gặp khi tự viết:** đặt đường dẫn số ít `/{id}/admin/{userId}` trong khi API thêm dùng `/{id}/admins`. Compile vẫn qua, chỉ review hoặc gọi thử mới thấy (cùng kiểu lỗi `@PostMapping` ở mục sửa hồ sơ).

**Câu tự kiểm tra:** Nếu đảo bước 5 lên trước bước 4, gỡ một `userId` không phải admin khỏi nhà xe chỉ có một admin sẽ trả mã lỗi nào, và vì sao sai?

Từ khóa tra cứu gồm `HTTP DELETE response body 200 vs 204`, `Java Stream filter findFirst orElseThrow` và `Spring Data JPA delete flush`.

## Review chéo với Claude Code

### Điểm vào source

| Nhóm | File và mục đích |
|---|---|
| HTTP và hợp đồng | [TenantController](../../../backend/src/main/java/com/carrental/car_rental_backend/tenant/controller/TenantController.java), [CreateTenantRequestDTO](../../../backend/src/main/java/com/carrental/car_rental_backend/tenant/dto/request/CreateTenantRequestDTO.java), [TenantResponseDTO](../../../backend/src/main/java/com/carrental/car_rental_backend/tenant/dto/response/TenantResponseDTO.java) |
| Service và dữ liệu | [TenantService](../../../backend/src/main/java/com/carrental/car_rental_backend/tenant/service/TenantService.java), [TenantServiceImpl](../../../backend/src/main/java/com/carrental/car_rental_backend/tenant/service/impl/TenantServiceImpl.java), [TenantRepository](../../../backend/src/main/java/com/carrental/car_rental_backend/tenant/repository/TenantRepository.java), [DefaultRole](../../../backend/src/main/java/com/carrental/car_rental_backend/tenant/constant/DefaultRole.java) |
| Quyền và ngữ cảnh | [SecurityConfig](../../../backend/src/main/java/com/carrental/car_rental_backend/security/config/SecurityConfig.java), [JwtAuthenticationFilter](../../../backend/src/main/java/com/carrental/car_rental_backend/security/jwt/JwtAuthenticationFilter.java), [CustomUserDetailsServiceImpl](../../../backend/src/main/java/com/carrental/car_rental_backend/auth/service/impl/CustomUserDetailsServiceImpl.java), [UserPrincipal](../../../backend/src/main/java/com/carrental/car_rental_backend/security/principal/UserPrincipal.java), [AuthController](../../../backend/src/main/java/com/carrental/car_rental_backend/auth/controller/AuthController.java) |
| JSON và lỗi | [ApiResponse](../../../backend/src/main/java/com/carrental/car_rental_backend/common/dto/ApiResponse.java), [ErrorCode](../../../backend/src/main/java/com/carrental/car_rental_backend/common/exception/ErrorCode.java), [GlobalExceptionHandler](../../../backend/src/main/java/com/carrental/car_rental_backend/common/exception/GlobalExceptionHandler.java) |

`TenantRepository` cũng phục vụ Auth bằng truy vấn lấy nhà xe mà người dùng được phân công. Lúc review, kiểm tra mỗi luồng giữ đúng phạm vi. Tenant Picker lấy danh sách theo membership của người đăng nhập. Màn quản trị Super Admin lấy danh sách toàn hệ thống. [TenantRepository](../../../backend/src/main/java/com/carrental/car_rental_backend/tenant/repository/TenantRepository.java) · [AuthServiceImpl](../../../backend/src/main/java/com/carrental/car_rental_backend/auth/service/impl/AuthServiceImpl.java)

### Câu hỏi review

1. `createTenant` hiện có lỗi thực tế nào trong xác thực quyền, validation, ghi đủ năm bảng hoặc xử lý lỗi DB không? Phát hiện nào có thể xác nhận bằng test nhỏ nhất?
2. Thiết kế GET có trả đúng JSON và thực thi phân trang ở repository không? Việc chuẩn hóa định dạng ở Controller có giữ `Page` làm kiểu nội bộ của Service không?
3. Việc dùng chung `TenantResponseDTO` có giữ hợp đồng POST và chỉ trả các trường được phép cho Super Admin không? Có ca nào cần kiểm tra riêng khi tách đoạn mapping dùng chung?
4. Sau khi review, đề xuất thứ tự ưu tiên và một việc nhỏ để tôi tự làm tiếp. Nếu code vẫn ở trạng thái ghi trên, việc đó là khai báo `PageResponse<T>` và tự giải thích `pageSize` khác số phần tử thực tế ở trang cuối như thế nào.
