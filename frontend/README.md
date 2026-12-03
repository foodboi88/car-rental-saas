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

Mật khẩu chung của dữ liệu mẫu ghi ở [README gốc](../README.md).

| Tài khoản | Kiểu | Sau khi đăng nhập |
|---|---|---|
| `superadmin@carrental.vn` | Super Admin | Trang chủ, menu "Nhà xe" |
| `admin@rentcarhanoi.vn` | Chủ của 2 nhà xe (sau bước "Dữ liệu thử") | Màn chọn nhà xe |
| `staff@rentcarhanoi.vn` | Nhân viên, 1 nhà xe, 2 chi nhánh | Màn chọn chi nhánh |
| `sale@rentcarhanoi.vn` | Cộng tác viên, 1 nhà xe, chưa có chi nhánh | Trang chủ |

Mỗi tài khoản giữ tối đa 5 phiên. Đăng nhập lần thứ 6 sẽ đẩy phiên cũ nhất ra, nên đăng xuất sau khi thử xong.

## Dữ liệu thử

Seed V2 chỉ có một nhà xe (`hanoi.carrental.local`). Để thử các ca nhiều nhà xe và nhiều tab, tạo thêm nhà xe thứ hai với `admin@rentcarhanoi.vn` làm chủ. Chạy một lần trên DB mới, bằng Git Bash, thay `<mật khẩu>` bằng mật khẩu chung:

```bash
B=http://localhost:8080
PASS='<mật khẩu>'
TOKEN=$(curl -s -X POST $B/api/v1/auth/login -H "Content-Type: application/json" \
  -d "{\"email\":\"superadmin@carrental.vn\",\"password\":\"$PASS\"}" \
  | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(JSON.parse(s).data.accessToken))")

ADMIN_ID=$(curl -s "$B/api/v1/super-admin/users?keyword=admin@rentcarhanoi.vn" -H "Authorization: Bearer $TOKEN" \
  | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(JSON.parse(s).data.content.find(u=>u.email==='admin@rentcarhanoi.vn').id))")

curl -s -X POST $B/api/v1/tenants -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d "{\"name\":\"RentCar Test 2\",\"domain\":\"rentcar-test-2.vn\",\"adminUserIds\":[\"$ADMIN_ID\"],\"contactPhone\":\"0901112222\"}"

curl -s -X POST $B/api/v1/auth/logout -H "Authorization: Bearer $TOKEN"
```

Kết quả mong đợi: `POST /api/v1/tenants` trả `201`. Sau đó đăng nhập `admin@rentcarhanoi.vn` trả `user.tenantId = null` và `availableTenants` gồm `hanoi.carrental.local` và `rentcar-test-2.vn`, cả hai vai trò `TENANT_ADMIN`. Nhà xe thứ hai chưa có chi nhánh nên chọn nó sẽ vào thẳng trang chủ.

Chạy lại trên DB đã có nhà xe này sẽ nhận `409 TENANT_DOMAIN_ALREADY_EXISTS`, không sao.
