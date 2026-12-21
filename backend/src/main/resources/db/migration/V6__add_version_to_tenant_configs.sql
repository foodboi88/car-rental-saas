-- Migration V6: Bổ sung cột version vào bảng tenant_configs để hỗ trợ Optimistic Lock (Chống ghi đè đồng thời)

BEGIN;

ALTER TABLE tenant_configs ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 0;

COMMIT;
