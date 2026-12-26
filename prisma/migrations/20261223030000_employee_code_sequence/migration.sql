-- Definite atomic employee code generator backed by a PostgreSQL SEQUENCE (Option A: EMP-XXXX)
CREATE SEQUENCE IF NOT EXISTS "employee_code_seq" START WITH 1 INCREMENT BY 1 NO CYCLE;

DO $$
DECLARE
  v_max BIGINT;
BEGIN
  SELECT COALESCE(MAX(CAST(SUBSTRING("employee_code" FROM '^EMP-(\d+)$') AS BIGINT)), 0)
  INTO v_max
  FROM "employee_master"
  WHERE "employee_code" ~* '^EMP-\d+$';

  IF v_max > 0 THEN
    PERFORM setval('"employee_code_seq"', v_max, true);
  ELSE
    PERFORM setval('"employee_code_seq"', 1, false);
  END IF;
END $$;
