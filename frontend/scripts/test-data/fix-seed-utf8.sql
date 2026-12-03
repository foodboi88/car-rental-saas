-- Sửa chữ tiếng Việt bị lỗi mã hóa trong dữ liệu seed V2 (UTF-8 bị đọc nhầm thành Windows-1252, ví dụ "HÃ  Ná»™i").
-- Chỉ sửa DỮ LIỆU trong DB local; không sửa file migration V2 (đổi file sẽ lệch checksum Flyway, nhóm đã chấp nhận giữ nguyên).
-- Chạy lại nhiều lần được: ô đã đúng thì không đổi.
--   docker exec -i postgres-car-rental psql -U postgres -d <tên DB> < scripts/test-data/fix-seed-utf8.sql
CREATE OR REPLACE FUNCTION pg_temp.fix_mojibake(v text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  b bytea := ''::bytea; ch text; code int;
  m jsonb := '{"8364":128,"8218":130,"402":131,"8222":132,"8230":133,"8224":134,"8225":135,"710":136,"8240":137,"352":138,"8249":139,"338":140,"381":142,"8216":145,"8217":146,"8220":147,"8221":148,"8226":149,"8211":150,"8212":151,"732":152,"8482":153,"353":154,"8250":155,"339":156,"382":158,"376":159}';
BEGIN
  IF v IS NULL OR v !~ '(Ã|Ä|Æ|á»|áº|Å)' THEN RETURN v; END IF;
  FOREACH ch IN ARRAY regexp_split_to_array(v, '') LOOP
    code := ascii(ch);
    IF code > 255 THEN
      IF NOT m ? code::text THEN RETURN v; END IF;
      code := (m->>code::text)::int;
    END IF;
    b := b || set_byte('\x00'::bytea, 0, code);
  END LOOP;
  RETURN convert_from(b, 'UTF8');
EXCEPTION WHEN others THEN RETURN v;
END $$;
DO $$
DECLARE r record; n int; total int := 0;
BEGIN
  FOR r IN SELECT table_name, column_name FROM information_schema.columns
           WHERE table_schema = 'public' AND data_type IN ('character varying', 'text')
             AND table_name <> 'flyway_schema_history'
  LOOP
    EXECUTE format('UPDATE %I SET %I = pg_temp.fix_mojibake(%I) WHERE %I IS DISTINCT FROM pg_temp.fix_mojibake(%I)',
                   r.table_name, r.column_name, r.column_name, r.column_name, r.column_name);
    GET DIAGNOSTICS n = ROW_COUNT;
    IF n > 0 THEN RAISE NOTICE '%.%: % dòng', r.table_name, r.column_name, n; total := total + n; END IF;
  END LOOP;
  RAISE NOTICE 'Tổng: % ô', total;
END $$;
