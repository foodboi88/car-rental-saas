-- Migration V5: Bổ sung cột version vào bảng branches để hỗ trợ Optimistic Lock (Chống ghi đè đồng thời)

BEGIN;

ALTER TABLE branches ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 0;

COMMIT;

