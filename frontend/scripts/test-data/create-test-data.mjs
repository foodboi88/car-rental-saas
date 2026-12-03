// Tạo dữ liệu thử cho frontend qua API backend (chạy lại nhiều lần được).
// Cách chạy (Git Bash, thư mục frontend/):
//   SEED_PASSWORD='<mật khẩu chung trong README gốc>' node scripts/test-data/create-test-data.mjs
// Sau đó chạy test-memberships.sql để gắn nhà xe, chi nhánh và khóa tài khoản (xem frontend/README.md).

const BASE_URL = process.env.API_URL ?? 'http://localhost:8080';
const PASSWORD = process.env.SEED_PASSWORD;
if (!PASSWORD) {
  console.error('Thiếu biến môi trường SEED_PASSWORD.');
  process.exit(1);
}

const SECOND_TENANT = { name: 'RentCar Sài Gòn (thử nghiệm)', domain: 'rentcar-test-2.vn', contactPhone: '0901112222' };
const TEST_USERS = [
  { email: 'khoa@rentcarhanoi.vn', fullname: 'Phạm Văn Bị Khóa', phone: '0912000001' },
  { email: 'chua.co.nha.xe@carrental.vn', fullname: 'Đỗ Thị Chưa Có Nhà Xe', phone: '0912000002' },
  { email: 'hai.nha.xe@carrental.vn', fullname: 'Vũ Minh Hai Nhà Xe', phone: '0912000003' },
];

async function call(method, path, body, token) {
  const response = await fetch(BASE_URL + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, body: await response.json() };
}

function report(label, { status, body }) {
  const detail = body.success ? 'đã tạo' : `${body.error.code}: ${body.error.message}`;
  console.log(`${label}: ${status} ${detail}`);
}

const login = await call('POST', '/api/v1/auth/login', { email: 'superadmin@carrental.vn', password: PASSWORD });
if (!login.body.success) {
  console.error(`Đăng nhập Super Admin lỗi: ${login.body.error.message}`);
  process.exit(1);
}
const token = login.body.data.accessToken;

try {
  const search = await call('GET', '/api/v1/super-admin/users?keyword=admin@rentcarhanoi.vn', null, token);
  const owner = search.body.data.content.find((user) => user.email === 'admin@rentcarhanoi.vn');
  // Đã có domain thì backend trả 409, bỏ qua.
  report(`Nhà xe ${SECOND_TENANT.domain}`, await call('POST', '/api/v1/tenants', { ...SECOND_TENANT, adminUserIds: [owner.id] }, token));

  for (const user of TEST_USERS) {
    // Email đã có thì backend trả 400, bỏ qua.
    report(`Tài khoản ${user.email}`, await call('POST', '/api/v1/super-admin/users', { ...user, password: PASSWORD }, token));
  }
} finally {
  await call('POST', '/api/v1/auth/logout', null, token);
}
