-- Gắn nhà xe, chi nhánh và khóa tài khoản cho dữ liệu thử của frontend.
-- Chạy sau create-test-data.mjs, chạy lại nhiều lần được:
--   docker exec -i postgres-car-rental psql -U postgres -d <tên DB> < scripts/test-data/test-memberships.sql
BEGIN;

-- Nhà xe 2 có một chi nhánh, để thử chọn chi nhánh và khóa chi nhánh.
INSERT INTO branches (tenant_id, name, address, phone)
SELECT t.id, 'Chi nhánh Thủ Đức', '12 Võ Văn Ngân, Thủ Đức, TP. Hồ Chí Minh', '0281234567'
FROM tenants t
WHERE t.domain = 'rentcar-test-2.vn'
  AND NOT EXISTS (SELECT 1 FROM branches b WHERE b.tenant_id = t.id AND b.name = 'Chi nhánh Thủ Đức');

-- hai.nha.xe: STAFF ở cả hai nhà xe, có chi nhánh ở mỗi nơi.
INSERT INTO user_tenants (user_id, tenant_id, role_id)
SELECT u.id, t.id, r.id
FROM users u
JOIN tenants t ON t.domain IN ('hanoi.carrental.local', 'rentcar-test-2.vn')
JOIN roles r ON r.tenant_id = t.id AND r.code = 'STAFF'
WHERE u.email = 'hai.nha.xe@carrental.vn'
ON CONFLICT DO NOTHING;

INSERT INTO user_branches (user_id, tenant_id, branch_id)
SELECT u.id, b.tenant_id, b.id
FROM users u
JOIN tenants t ON t.domain IN ('hanoi.carrental.local', 'rentcar-test-2.vn')
JOIN branches b ON b.tenant_id = t.id
WHERE u.email = 'hai.nha.xe@carrental.vn'
ON CONFLICT DO NOTHING;

-- khoa: STAFF ở Hà Nội, chi nhánh đầu tiên, rồi khóa tài khoản.
INSERT INTO user_tenants (user_id, tenant_id, role_id)
SELECT u.id, t.id, r.id
FROM users u
JOIN tenants t ON t.domain = 'hanoi.carrental.local'
JOIN roles r ON r.tenant_id = t.id AND r.code = 'STAFF'
WHERE u.email = 'khoa@rentcarhanoi.vn'
ON CONFLICT DO NOTHING;

INSERT INTO user_branches (user_id, tenant_id, branch_id)
SELECT u.id, t.id, (SELECT b.id FROM branches b WHERE b.tenant_id = t.id ORDER BY b.name LIMIT 1)
FROM users u
JOIN tenants t ON t.domain = 'hanoi.carrental.local'
WHERE u.email = 'khoa@rentcarhanoi.vn'
ON CONFLICT DO NOTHING;

UPDATE users SET is_active = FALSE WHERE email = 'khoa@rentcarhanoi.vn';

COMMIT;
