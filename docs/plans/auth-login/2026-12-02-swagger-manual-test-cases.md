# 🧭 Bộ Kịch Bản Test Thực Chiến Chi Tiết Trên Swagger UI & PostgreSQL (28 Test Cases)

> **Ngày tạo:** 2026-12-02  
> **Nhánh áp dụng:** `feature/refactor-auth`  
> **Mục tiêu:** Kiểm chứng **100% các nhánh nghiệp vụ, bảo mật, mã lỗi FE Interceptor (`401`/`403`/`409`), SQL thật, Flyway `V3`, LRU, Throttle 5 phút, Sliding Expiration và Idempotent Logout** trực tiếp trên **Swagger UI (`http://localhost:8080/swagger-ui.html`)** + vài lệnh `curl.exe` cho 2 case Header tùy chỉnh.

---

## ⚙️ Bước 0: Khởi động Môi trường & Dữ liệu Copy-Paste Sẵn

### 0.1 Khởi động PostgreSQL & Backend
1. Đảm bảo PostgreSQL đang chạy tại `localhost:5432`, database `car_rental` (`postgres / password` hoặc theo cấu hình máy bạn).
2. Mở terminal trong thư mục `backend/`, nạp biến môi trường `JWT_SECRET` (tối thiểu 32 ký tự) rồi khởi chạy Spring Boot:
   ```powershell
   $env:JWT_SECRET="DayLaKhoaBiMatTestLocalDaiHon32KyTu2026CarRentalSaaS!"
   .\mvnw.cmd spring-boot:run
   ```
3. Mở trình duyệt vào **Swagger UI:** `http://localhost:8080/swagger-ui.html`.
4. Mở sẵn **DBeaver / pgAdmin / `psql`** với 2 câu SQL theo dõi nhanh (chạy lại bất cứ lúc nào để soi DB trực tiếp):
   ```sql
   -- Soi toàn bộ phiên đăng nhập mới nhất
   SELECT id, user_id, device_name, ip_address, is_revoked, last_active_at, expires_at, created_at
   FROM user_sessions
   ORDER BY created_at DESC;

   -- Kiểm tra index của bảng user_sessions
   SELECT indexname, indexdef FROM pg_indexes WHERE tablename = 'user_sessions';
   ```

### 0.2 Dữ liệu Seed thật từ `V2__seed_system_data.sql` (Copy-Paste thẳng vào Swagger!)
- **Mật khẩu chung cả 4 tài khoản:** `Hieudvt@123`

| Tài khoản (Email) | Role | User UUID | Đặc điểm để test |
| :--- | :--- | :--- | :--- |
| `superadmin@carrental.vn` | `SUPER_ADMIN` | `00000000-0000-0000-0000-000000000001` | Bypass Tenant/Branch, `tenantId = null` |
| `admin@rentcarhanoi.vn` | `TENANT_ADMIN` | `c8df7bb9-20f8-485b-972f-2ddac689b1db` | Có 1 Tenant active; **bypass `user_branches`** |
| `staff@rentcarhanoi.vn` | `STAFF` | `4aec2a36-fa3b-4b26-a0d9-f0b063971d9a` | Được gán cả 2 chi nhánh (`status = 1`) |
| `sale@rentcarhanoi.vn` | `SALE` | `906aa116-278b-4ebb-9712-8047cbf39465` | Chưa có dòng `user_branches` → test chặn Branch `403` cực tiện! |

- **Tenant Demo (`RentCar Hà Nội`):** `e41492d0-67ee-4699-b311-fee98cb37781`
- **Branch 1 (`Chi nhánh Cầu Giấy`):** `33b5b9fe-c6bc-42fa-978e-8e0ea092dc6a`
- **Branch 2 (`Chi nhánh Đống Đa`):** `ea0ecc7d-bffa-40ea-9d52-3325703e7787`

> 💡 **Mẹo thao tác nhanh trên Swagger UI:**
> - Khi cần đổi thiết bị / đổi tài khoản đang test: bấm nút **Authorize 🔒** ở góc trên bên phải Swagger → bấm **Logout** → dán `accessToken` mới (không cần gõ chữ `Bearer `, Swagger tự thêm!) → bấm **Authorize**.
> - Mở sẵn Notepad để lưu nhanh `AT_1`, `AT_2`, ..., `AT_6` khi test LRU 6 thiết bị!

---

## 🟢 NHÓM 1: Khởi động DB, Flyway `V3` & Luồng Đăng nhập Cơ bản (TC-01 → TC-05)

### [ ] TC-01 — Xác nhận Flyway `V3` & Hibernate `ddl-auto: validate`
- **Cách làm:** Quan sát console lúc chạy `.\mvnw.cmd spring-boot:run` và chạy câu SQL kiểm tra index ở Bước 0.1.
- **Kỳ vọng:**
  - App khởi động thành công (`Started CarRentalBackendApplication`), **0 lỗi** `SchemaManagementException` hay `QuerySyntaxException`.
  - Bảng `user_sessions` có đủ 8 cột và 2 index: `idx_user_sessions_lru`, `idx_user_sessions_cleanup`.

### [ ] TC-02 — Đăng nhập sai mật khẩu
- **API:** `POST /api/v1/auth/login`
- **Body:** `{"email": "admin@rentcarhanoi.vn", "password": "SaiMatKhau123"}`
- **Kỳ vọng:**
  - HTTP **`401`**, `error.code`: **`"AUTH_UNAUTHORIZED"`**, message `"Sai tài khoản hoặc mật khẩu !"`.
  - **Soi Console SQL:** Chỉ chạy `SELECT` từ `users`, **KHÔNG** có `FOR UPDATE`, **KHÔNG** có `INSERT INTO user_sessions`.

### [ ] TC-03 — Đăng nhập thành công tài khoản `SUPER_ADMIN`
- **API:** `POST /api/v1/auth/login`
- **Body:** `{"email": "superadmin@carrental.vn", "password": "Hieudvt@123"}`
- **Kỳ vọng:**
  - HTTP **`200`**, `data.user.roleCode = "SUPER_ADMIN"`, `data.user.tenantId = null`, `data.availableTenants = null`.
  - Response Headers có `Set-Cookie: refreshToken=...; Path=/api/v1/auth; HttpOnly; SameSite=Strict`.
  - Soi bảng `user_sessions`: thêm 1 dòng mới (`is_revoked = false`, `device_name` nhận đúng tên trình duyệt như `"Chrome on Windows"`, `expires_at` cách `created_at` đúng 7 ngày).

### [ ] TC-04 — Đăng nhập thành công tài khoản `TENANT_ADMIN` (1 Active Tenant)
- **API:** `POST /api/v1/auth/login`
- **Body:** `{"email": "admin@rentcarhanoi.vn", "password": "Hieudvt@123"}`
- **Kỳ vọng:**
  - HTTP **`200`**, tự động chọn Tenant `e41492d0-...`, trả về đầy đủ `assignedBranches` (2 chi nhánh) và `permissions` (11 quyền).
  - Lưu `accessToken` này lại với tên **`AT_1`**.
  - Kiểm tra bảng `users`: cột `last_login_at` của `admin@rentcarhanoi.vn` vừa được cập nhật về thời điểm hiện tại.

### [ ] TC-05 — Đăng nhập tài khoản đã bị khóa (`is_active = false`)
- **Chuẩn bị DB:**
  ```sql
  UPDATE users SET is_active = false WHERE email = 'sale@rentcarhanoi.vn';
  ```
- **API:** `POST /api/v1/auth/login` với `sale@rentcarhanoi.vn` / `Hieudvt@123`.
- **Kỳ vọng:**
  - HTTP **`401`**, `error.code`: **`"AUTH_ACCOUNT_LOCKED"`** *(FE sẽ đá thẳng login, không gọi refresh)*.
  - Bảng `user_sessions` **KHÔNG** sinh dòng nào cho `sale`.
- **Dọn lại DB ngay sau test:**
  ```sql
  UPDATE users SET is_active = true WHERE email = 'sale@rentcarhanoi.vn';
  ```

---

## 🔵 NHÓM 2: Đa Thiết Bị, JSON `"isCurrent"`, Throttle 5 Phút & LRU 5 Thiết Bị (TC-06 → TC-09)

*(Dọn sạch phiên cũ của `admin` trước khi vào Nhóm 2 cho dễ nhìn: `DELETE FROM user_sessions WHERE user_id = 'c8df7bb9-20f8-485b-972f-2ddac689b1db';`)*

### [ ] TC-06 — Đăng nhập 2 thiết bị song song & kiểm tra JSON `"isCurrent"`
- **Thao tác:**
  1. Gọi `POST /api/v1/auth/login` cho `admin@rentcarhanoi.vn` lần 1 → lưu **`AT_1`**.
  2. Gọi `POST /api/v1/auth/login` cho `admin@rentcarhanoi.vn` lần 2 → lưu **`AT_2`**.
  3. Dán **`AT_1`** vào Authorize 🔒 → gọi `GET /api/v1/auth/sessions`.
  4. Dán **`AT_2`** vào Authorize 🔒 → gọi `GET /api/v1/auth/sessions`.
- **Kỳ vọng:**
  - Cả 2 lần gọi đều **`200 OK`** (thiết bị 2 **không đá** thiết bị 1!).
  - Danh sách trả về đúng **2 item**.
  - **Soi kỹ tên key JSON:** Bắt buộc là **`"isCurrent": true`** *(KHÔNG phải `"current": true`!)* và trường **`"id"` phải là UUID khác `null`**!
  - Khi dùng `AT_1` thì đúng phiên #1 có `isCurrent: true`; khi đổi sang `AT_2` thì đúng phiên #2 có `isCurrent: true`.

### [ ] TC-07 — Kiểm chứng Throttle 5 phút (KHÔNG ghi DB thừa!)
- **Thao tác:** Đang gắn `AT_1`, bấm Execute `GET /api/v1/auth/sessions` **3 lần liên tiếp trong vòng 10 giây**.
- **Kỳ vọng (Soi Console `show-sql: true`):**
  - Chỉ thấy các câu `SELECT` (`findByIdAndUserId`, `users`, `findByUserIdForLRUFromNewestToOldest`).
  - **TUYỆT ĐỐI KHÔNG thấy câu `UPDATE user_sessions SET last_active_at = ...`** nào chạy!

### [ ] TC-08 — Kiểm chứng vượt mốc Throttle 5 phút (CÓ ghi DB!)
- **Chuẩn bị DB (tua ngược thời gian 6 phút cho Phiên #1 để khỏi ngồi chờ 5 phút!):**
  ```sql
  UPDATE user_sessions
  SET last_active_at = NOW() - INTERVAL '6 minutes'
  WHERE id = '<UUID_cua_Phien_1>';
  ```
- **Thao tác:** Gắn **`AT_1`** gọi `GET /api/v1/auth/sessions` 1 lần, rồi gọi tiếp lần 2 ngay sau đó.
- **Kỳ vọng:**
  - Lần 1: Soi Console thấy **đúng 1 câu `UPDATE user_sessions AS us SET last_active_at = ? WHERE us.id = ? AND us.is_revoked = false AND us.last_active_at < ?`**! Trong DB, `last_active_at` của Phiên #1 nhảy lên thời điểm mới nhất!
  - Lần 2 (ngay sau đó): **KHÔNG** chạy `UPDATE` nữa!

### [ ] TC-09 — Thuật toán đào thải LRU khi vượt quá 5 thiết bị!
- **Thao tác:**
  1. Đang có Phiên #1 (mới nhất sau TC-08) và Phiên #2 (cũ nhất hiện tại).
  2. Gọi `POST /api/v1/auth/login` cho `admin@rentcarhanoi.vn` thêm **3 lần** nữa → lưu **`AT_3`**, **`AT_4`**, **`AT_5`** (tổng = đúng 5 phiên active).
  3. Soi DB xác nhận phiên có `last_active_at` **nhỏ nhất** lúc này là **Phiên #2** (vì Phiên #1 vừa được đẩy lên mới nhất ở TC-08, hoặc tự chỉnh `last_active_at` Phiên #2 lùi 10 phút trước cho chắc chắn 100%).
  4. Gọi `POST /api/v1/auth/login` lần thứ **6** → lưu **`AT_6`**.
- **Kỳ vọng:**
  - Soi bảng `user_sessions`: Tổng phiên active (`is_revoked = false`) vẫn bằng **đúng 5**!
  - **Đúng Phiên #2** bị đổi sang `is_revoked = true`; **Phiên #1 vẫn `is_revoked = false`**!
  - Dán **`AT_2`** vào Authorize 🔒 → gọi `GET /api/v1/auth/sessions` → Nhận ngay HTTP **`401`**, `error.code`: **`"AUTH_SESSION_REVOKED"`**!
  - Dán **`AT_1`** và **`AT_6`** gọi `GET /api/v1/auth/sessions` → Đều **`200 OK`**!

---

## 🟣 NHÓM 3: Quản Lý Thiết Bị `/api/v1/auth/sessions/**` & Chống IDOR (TC-10 → TC-14)

*(Đang dùng `AT_6` của `admin`, hiện có 5 phiên active: #1, #3, #4, #5, #6)*

### [ ] TC-10 — Chặn tự thu hồi phiên hiện tại (Self-Revoke `400`)
- **API:** `DELETE /api/v1/auth/sessions/{UUID_cua_Phien_6}` *(đang dùng `AT_6`)*
- **Kỳ vọng:** HTTP **`400`**, `error.code`: **`"ERR_400"`**, message `"Không thể thu hồi phiên hiện tại. Vui lòng sử dụng chức năng Đăng xuất!"`. Phiên #6 trong DB vẫn `is_revoked = false`.

### [ ] TC-11 — Đăng xuất từ xa 1 thiết bị khác (Remote Revoke `200`)
- **API:** `DELETE /api/v1/auth/sessions/{UUID_cua_Phien_3}` *(đang dùng `AT_6`)*
- **Kỳ vọng:**
  - HTTP **`200`**, `data` trả về đúng `UUID_cua_Phien_3`.
  - Đổi Authorize 🔒 sang **`AT_3`** gọi `GET /api/v1/auth/sessions` → Nhận ngay HTTP **`401`**, `error.code`: **`"AUTH_SESSION_REVOKED"`**!

### [ ] TC-12 — Xóa lại phiên đã thu hồi hoặc UUID không tồn tại (`404`)
- **API:** Đang dùng `AT_6`, gọi lại `DELETE /api/v1/auth/sessions/{UUID_cua_Phien_3}` (hoặc UUID ngẫu nhiên `99999999-9999-9999-9999-999999999999`).
- **Kỳ vọng:** HTTP **`404`**, `error.code`: **`"ERR_404"`**.

### [ ] TC-13 — Chống tấn công IDOR (User A xóa trộm phiên của User B → `404`)
- **Thao tác:**
  1. Gọi `POST /api/v1/auth/login` cho `staff@rentcarhanoi.vn` / `Hieudvt@123` → lưu **`AT_STAFF`**, lấy `UUID_Phien_Staff` từ DB hoặc `GET /sessions`.
  2. Gắn lại **`AT_6`** (của `admin`) → gọi `DELETE /api/v1/auth/sessions/{UUID_Phien_Staff}`.
- **Kỳ vọng:**
  - HTTP **`404`**, `error.code`: **`"ERR_404"`** (không lộ thông tin rằng phiên đó tồn tại ở user khác!).
  - Kiểm tra DB: `UUID_Phien_Staff` vẫn **`is_revoked = false`**!

### [ ] TC-14 — Đăng xuất đồng loạt tất cả thiết bị khác (`POST /sessions/revoke-others`)
- **Thao tác:** Đang gắn **`AT_6`** (còn lại các phiên active #1, #4, #5, #6) → gọi `POST /api/v1/auth/sessions/revoke-others`.
- **Kỳ vọng:**
  - HTTP **`200`**, `data`: `{ "revokedCount": 3 }` (đúng số phiên khác bị đá!).
  - **`AT_6`** vẫn gọi `GET /sessions` trả `200 OK` (chỉ còn đúng 1 phiên!).
  - **`AT_1`**, **`AT_4`**, **`AT_5`** đều nhận **`401 AUTH_SESSION_REVOKED`**!

---

## 🟠 NHÓM 4: Chuyển Ngữ Cảnh `select-tenant` & `switch-branch` + Phân Quyền Branch (TC-15 → TC-19)

### [ ] TC-15 — `TENANT_ADMIN` chuyển Chi nhánh (Bypass `user_branches`) & Bảo toàn `sessionId`
- **API:** Đang gắn `AT_6` (`admin`), gọi `POST /api/v1/auth/switch-branch`
- **Body:** `{"activeBranchId": "33b5b9fe-c6bc-42fa-978e-8e0ea092dc6a"}` *(Chi nhánh Cầu Giấy)*
- **Kỳ vọng:**
  - HTTP **`200`**, `data.user.activeBranchId = "33b5b9fe-c6bc-42fa-978e-8e0ea092dc6a"`.
  - Copy `accessToken` mới dán vào [https://jwt.io](https://jwt.io): claim `current_session_id` **giống hệt Phiên #6 ban đầu**, `active_branch_id` = `33b5b9fe-...`.
  - Soi bảng `user_sessions`: **KHÔNG** tạo thêm dòng session mới!

### [ ] TC-16 — `STAFF` chuyển Chi nhánh thành công & bị chặn `403 BRANCH_ACCESS_DENIED` khi bị đình chỉ
- **Thao tác:**
  1. Gắn `AT_STAFF`, gọi `POST /api/v1/auth/switch-branch` với Cầu Giấy (`33b5b9fe-...`) → **`200 OK`**! Lưu token mới **`AT_STAFF_BR`**.
  2. Giả lập Admin đình chỉ nhân viên ở chi nhánh đó:
     ```sql
     UPDATE user_branches SET status = 2
     WHERE user_id = '4aec2a36-fa3b-4b26-a0d9-f0b063971d9a'
       AND branch_id = '33b5b9fe-c6bc-42fa-978e-8e0ea092dc6a';
     ```
  3. Gọi lại `POST /api/v1/auth/switch-branch` với Cầu Giấy → **`403`**, `error.code`: **`"BRANCH_ACCESS_DENIED"`**!
- **Dọn lại DB:**
  ```sql
  UPDATE user_branches SET status = 1
  WHERE user_id = '4aec2a36-fa3b-4b26-a0d9-f0b063971d9a'
    AND branch_id = '33b5b9fe-c6bc-42fa-978e-8e0ea092dc6a';
  ```

### [ ] TC-17 — `SALE` chưa được phân công vào Chi nhánh → `403 BRANCH_ACCESS_DENIED`
- **Thao tác:** Login `sale@rentcarhanoi.vn` / `Hieudvt@123` → gắn token → gọi `POST /api/v1/auth/switch-branch` với Cầu Giấy (`33b5b9fe-...`).
- **Kỳ vọng:** HTTP **`403`**, `error.code`: **`"BRANCH_ACCESS_DENIED"`**.

### [ ] TC-18 — Chuyển vào Chi nhánh đang tạm ngưng hoạt động → `403 BRANCH_ACCESS_DENIED`
- **Chuẩn bị DB:** `UPDATE branches SET is_active = false WHERE id = 'ea0ecc7d-bffa-40ea-9d52-3325703e7787';`
- **Thao tác:** Dùng `AT_6` (`admin`) gọi `POST /api/v1/auth/switch-branch` vào Đống Đa (`ea0ecc7d-...`).
- **Kỳ vọng:** HTTP **`403`**, `error.code`: **`"BRANCH_ACCESS_DENIED"`**.
- **Dọn lại DB:** `UPDATE branches SET is_active = true WHERE id = 'ea0ecc7d-bffa-40ea-9d52-3325703e7787';`

### [ ] TC-19 — Gọi `POST /api/v1/auth/select-tenant` bảo toàn `sessionId`
- **API:** Dùng `AT_6`, gọi `POST /api/v1/auth/select-tenant` với Body `{"tenantId": "e41492d0-67ee-4699-b311-fee98cb37781"}`.
- **Kỳ vọng:** HTTP **`200`**, `activeBranchId = null`, JWT mới giữ nguyên `current_session_id`, bảng `user_sessions` không sinh dòng mới.

---

## 🟡 NHÓM 5: Silent Refresh (`POST /api/v1/auth/refresh-token`) & Sliding Expiration (TC-20 → TC-23)

### [ ] TC-20 — Refresh Token thành công & Trượt hạn Sliding Expiration
- **Thao tác:**
  1. Gọi `POST /api/v1/auth/login` cho `admin@rentcarhanoi.vn` (trình duyệt Swagger tự động lưu HttpOnly Cookie `refreshToken`), sau đó gọi `POST /api/v1/auth/switch-branch` chọn Cầu Giấy (`33b5b9fe-...`).
  2. Ghi lại giá trị cột `last_active_at` và `expires_at` của phiên mới nhất trong bảng `user_sessions`.
  3. Đợi 5–10 giây → bấm Execute `POST /api/v1/auth/refresh-token` ngay trên Swagger!
- **Kỳ vọng:**
  - HTTP **`200`**, `data.user.activeBranchId` **vẫn giữ nguyên** Cầu Giấy (`33b5b9fe-...`)!
  - Soi bảng `user_sessions`: cả `last_active_at` lẫn `expires_at` đều đã **tăng lên mốc mới** (`+7 ngày` tính từ lúc refresh)!
  - Giải mã JWT mới ở jwt.io: `current_session_id` **giữ nguyên đúng UUID của phiên đó** (không bị đổi sang `users.current_session_id`!).

### [ ] TC-21 — Refresh Token khi phiên đã bị thu hồi hoặc hết hạn trong DB
- **Chuẩn bị DB:** Set `UPDATE user_sessions SET is_revoked = true WHERE id = '<UUID_phien_vua_login>';`
- **Thao tác:** Bấm Execute `POST /api/v1/auth/refresh-token` trên Swagger.
- **Kỳ vọng:** HTTP **`401`**, `error.code`: **`"AUTH_SESSION_REVOKED"`**!

### [ ] TC-22 — Refresh Token khi không có Cookie
- **Thao tác:** Mở 1 cửa sổ Ẩn danh mới hoàn toàn (chưa từng login) → mở `http://localhost:8080/swagger-ui.html` → bấm Execute `POST /api/v1/auth/refresh-token`.
- **Kỳ vọng:** HTTP **`401`**, `error.code`: **`"AUTH_UNAUTHORIZED"`** (*"Không tìm thấy Refresh Token, vui lòng đăng nhập lại !"*).

### [ ] TC-23 — Kiểm chứng mã lỗi `AUTH_TOKEN_EXPIRED` khi Access Token hết hạn *(tùy chọn siêu đáng test!)*
- **Thao tác:** Tạm sửa `jwt.access-token-expiration-ms: 10000` (10 giây) trong `application.yaml` → restart app → Login `admin` → dán `accessToken` vào Authorize → đợi **11 giây** → gọi `GET /api/v1/auth/sessions`.
- **Kỳ vọng:**
  - HTTP **`401`**, `error.code`: **`"AUTH_TOKEN_EXPIRED"`** *(phân biệt 100% với `AUTH_SESSION_REVOKED`!)*.
  - Bấm `POST /api/v1/auth/refresh-token` ngay lúc đó → **`200 OK`**, cấp `accessToken` mới, dán vào Authorize gọi `GET /sessions` lại **`200 OK`**!
- ⚠️ **BẮT BUỘC trả lại `jwt.access-token-expiration-ms: 900000` (15 phút) ngay sau khi test xong TC-23!**

---

## 🔴 NHÓM 6: Idempotent Logout (`POST /api/v1/auth/logout`) (TC-24 → TC-25)

### [ ] TC-24 — Logout khi Access Token ĐÃ HẾT HẠN (hoặc thiếu) nhưng vẫn còn Cookie `refreshToken`
- **Thao tác:**
  1. Login `admin@rentcarhanoi.vn` trên Swagger (ghi nhớ `UUID_Phien` trong DB, hiện `is_revoked = false`; trình duyệt đang giữ Cookie `refreshToken`).
  2. Mở nút **Authorize 🔒** → bấm **Logout** (hoặc dán 1 chuỗi Access Token hết hạn/giả mạo `"eyJ.het.han"`).
  3. Bấm Execute `POST /api/v1/auth/logout`!
- **Kỳ vọng:**
  - HTTP **`200 OK`** (KHÔNG bị `401` dù Access Token thiếu/hết hạn!).
  - Response Header có `Set-Cookie: refreshToken=; Path=/api/v1/auth; Max-Age=0; ...` (xóa sạch Cookie trên trình duyệt!).
  - **Quan trọng nhất — Soi bảng `user_sessions`:** Đúng `UUID_Phien` đó đã chuyển sang **`is_revoked = true`** (nhờ nhánh `.or()` fallback sang Cookie `refreshToken`!).

### [ ] TC-25 — Gọi Logout lặp lại lần 2 khi không còn Token lẫn Cookie (Idempotent)
- **Thao tác:** Ngay sau TC-24 (đã xóa Cookie + đã xóa Authorize), bấm Execute `POST /api/v1/auth/logout` thêm lần nữa.
- **Kỳ vọng:** Vẫn trả **`200 OK`**, **0 lỗi `401` hay `500`**!

---

## 🛡️ NHÓM 7: Cross-Tab Guard `X-Tenant-Id` (`409`) & Bypass trên `/sessions` (TC-26 → TC-27)

*(Vì Swagger không hiển thị ô nhập Header `X-Tenant-Id` tự do, chạy 2 lệnh `curl.exe` siêu nhanh này trên PowerShell — thay `<AT_ADMIN>` bằng Access Token còn sống của `admin@rentcarhanoi.vn`!)*

### [ ] TC-26 — Gửi `X-Tenant-Id` lệch Nhà xe hoặc chuỗi rác vào API nghiệp vụ (`switch-branch`) → `409`
```powershell
# Case 26a: UUID cua 1 Nha xe KHAC voi tenant_id trong JWT
curl.exe -i -X POST "http://localhost:8080/api/v1/auth/switch-branch" `
  -H "Authorization: Bearer <AT_ADMIN>" `
  -H "Content-Type: application/json" `
  -H "X-Tenant-Id: 11111111-1111-1111-1111-111111111111" `
  -d "{\"activeBranchId\":\"33b5b9fe-c6bc-42fa-978e-8e0ea092dc6a\"}"

# Case 26b: Chuoi rac khong phai UUID (phai ra 409, CAM no 500!)
curl.exe -i -X POST "http://localhost:8080/api/v1/auth/switch-branch" `
  -H "Authorization: Bearer <AT_ADMIN>" `
  -H "Content-Type: application/json" `
  -H "X-Tenant-Id: khong-phai-uuid" `
  -d "{\"activeBranchId\":\"33b5b9fe-c6bc-42fa-978e-8e0ea092dc6a\"}"
```
- **Kỳ vọng:** Cả 26a và 26b đều trả HTTP **`409 Conflict`**, `error.code`: **`"TENANT_CONTEXT_MISMATCH"`**!

### [ ] TC-27 — Gửi `X-Tenant-Id` lệch lên API User-Level (`GET /sessions`) → Vẫn `200 OK`!
```powershell
curl.exe -i -X GET "http://localhost:8080/api/v1/auth/sessions" `
  -H "Authorization: Bearer <AT_ADMIN>" `
  -H "X-Tenant-Id: 11111111-1111-1111-1111-111111111111"
```
- **Kỳ vọng:** HTTP **`200 OK`**, trả danh sách phiên bình thường (xác nhận `USER_LEVEL_ENDPOINTS` bypass `X-Tenant-Id`)!

---

## 🔒 NHÓM 8: Khóa Nhà xe (`tenants.is_active = false`) Nhưng User Vẫn Quản Lý Được Thiết Bị (TC-28)

### [ ] TC-28 — Xác nhận luồng cứu tài khoản khi Tenant bị khóa
- **Chuẩn bị DB:**
  ```sql
  UPDATE tenants SET is_active = false WHERE id = 'e41492d0-67ee-4699-b311-fee98cb37781';
  ```
- **Thao tác (dùng `<AT_ADMIN>` còn sống của `admin@rentcarhanoi.vn` trên Swagger):**
  1. Gọi `POST /api/v1/auth/switch-branch` (Cầu Giấy) → **Kỳ vọng:** HTTP **`403`**, `error.code`: **`"TENANT_ACCESS_DENIED"`**!
  2. Gọi `GET /api/v1/auth/sessions` (bằng **chính token đó!**) → **Kỳ vọng:** Vẫn **`200 OK`**! *(Không bị Tenant khóa bắt làm con tin!)*
  3. Gọi `POST /api/v1/auth/sessions/revoke-others` → **Kỳ vọng:** Vẫn **`200 OK`**!
- **Dọn lại DB ngay sau khi test xong:**
  ```sql
  UPDATE tenants SET is_active = true WHERE id = 'e41492d0-67ee-4699-b311-fee98cb37781';
  ```

---

## 🏁 Checklist Nghiệm Thu Cuối Trước Khi Tạo Commit & Pull Request
- [ ] Cả **28/28 Test Cases** đều PASS đúng HTTP Status, đúng `error.code`, đúng dữ liệu bảng `user_sessions`.
- [ ] Đã trả lại toàn bộ dữ liệu DB tạm sửa (`tenants.is_active = true`, `branches.is_active = true`, `users.is_active = true`, `user_branches.status = 1`) và trả lại `jwt.access-token-expiration-ms: 900000` (nếu có sửa ở TC-23).
- [ ] Chạy `git status` & `git diff` kiểm tra không còn thay đổi nháp ngoài ý muốn.
