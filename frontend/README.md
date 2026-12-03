# Frontend Car Rental SaaS

Angular 21 (standalone component, `signal`, không zone.js), test bằng Vitest. Kế hoạch và hợp đồng API: [docs/plans/frontend/2026-12-03-frontend-plan.md](../docs/plans/frontend/2026-12-03-frontend-plan.md).

## Chạy cùng backend

Frontend gọi cùng gốc `/api`; máy chủ dev chuyển tiếp sang backend ở `http://localhost:8080` (cấu hình trong `proxy.conf.json`). Nhờ vậy cookie `refreshToken` (HttpOnly, Secure, SameSite=Strict, đường dẫn `/api/v1/auth`) hoạt động mà không cần CORS.

1. **Backend** (thư mục `backend/`, nhánh `integration/2026-12`):
   - Đặt biến môi trường `JWT_SECRET` (chuỗi bất kỳ dài ít nhất 32 byte). Thiếu biến này backend không khởi động.
   - Nên dùng DB riêng để không đụng DB đang dùng cho nhánh khác, ví dụ `DB_NAME=car_rental_integration`. Flyway tự chạy V1 đến V5 khi khởi động.
   - Chạy `./mvnw spring-boot:run` (cổng mặc định 8080).
2. **Frontend** (thư mục này):
   - `npm ci` (lần đầu hoặc khi `package-lock.json` đổi).
   - `npm start`, rồi mở `http://localhost:4200` bằng **Chrome hoặc Firefox**. Safari không nhận cookie `Secure` trên `http://localhost`, nên tải lại trang sẽ mất phiên.
3. **Test:** `npm test` (chế độ theo dõi) hoặc `npx ng test --watch=false` (chạy một lần).
4. **Build:** `npx ng build`, kết quả ở `dist/frontend`.

## Tài khoản thử

Mật khẩu chung của mọi tài khoản dưới đây ghi ở [README gốc](../README.md). Các tài khoản có dấu * chỉ có sau bước "Dữ liệu thử".

| Tài khoản | Tình huống | Sau khi đăng nhập |
|---|---|---|
| `superadmin@carrental.vn` | Super Admin | Trang chủ, menu "Nhà xe" |
| `admin@rentcarhanoi.vn` * | Chủ của 2 nhà xe | Màn chọn nhà xe. RentCar Hà Nội: chọn chi nhánh (chủ thấy mọi chi nhánh). RentCar Sài Gòn: chọn chi nhánh Thủ Đức |
| `staff@rentcarhanoi.vn` | Nhân viên 1 nhà xe, 2 chi nhánh | Màn chọn chi nhánh |
| `sale@rentcarhanoi.vn` | Cộng tác viên, chưa có chi nhánh | Trang chủ |
| `hai.nha.xe@carrental.vn` * | Nhân viên ở 2 nhà xe, mỗi nơi có chi nhánh | Màn chọn nhà xe, rồi chọn chi nhánh. Dùng để thử 2 tab lệch nhà xe hoặc lệch chi nhánh |
| `khoa@rentcarhanoi.vn` * | Tài khoản bị khóa | Lỗi `AUTH_ACCOUNT_LOCKED` ngay trên form |
| `chua.co.nha.xe@carrental.vn` * | Chưa thuộc nhà xe nào | Lỗi `TENANT_ACCESS_DENIED` ngay trên form |

Mỗi tài khoản giữ tối đa 5 phiên. Đăng nhập lần thứ 6 sẽ đẩy phiên cũ nhất ra, nên đăng xuất sau khi thử xong.

## Dữ liệu thử

Chạy một lần trên DB mới, theo thứ tự, bằng Git Bash trong thư mục `frontend/` (backend đang chạy ở 8080, thay `<tên DB>` bằng DB backend đang dùng, ví dụ `car_rental_integration`):

```bash
# 1. Sửa chữ tiếng Việt bị lỗi mã hóa trong dữ liệu seed V2 (chỉ sửa dữ liệu, không sửa file migration)
docker exec -i postgres-car-rental psql -U postgres -d <tên DB> < scripts/test-data/fix-seed-utf8.sql

# 2. Tạo nhà xe thứ hai (chủ là admin@rentcarhanoi.vn) và 3 tài khoản thử qua API
SEED_PASSWORD='<mật khẩu chung>' node scripts/test-data/create-test-data.mjs

# 3. Gắn nhà xe, chi nhánh cho tài khoản thử, thêm chi nhánh Thủ Đức cho nhà xe 2, khóa khoa@rentcarhanoi.vn
docker exec -i postgres-car-rental psql -U postgres -d <tên DB> < scripts/test-data/test-memberships.sql
```

Cả ba bước chạy lại được: lần sau bước 2 báo `409`/`400` (đã có) và bước 1, 3 không đổi gì.

Kiểm tra nhanh: đăng nhập `admin@rentcarhanoi.vn` trả `user.tenantId = null` và `availableTenants` gồm "RentCar Hà Nội" và "RentCar Sài Gòn (thử nghiệm)".
