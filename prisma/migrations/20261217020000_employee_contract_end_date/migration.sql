-- Add contract_end_date to employee_master and backfill from active project allocations
ALTER TABLE "employee_master"
  ADD COLUMN "contract_end_date" DATE;

UPDATE "employee_master" AS e
SET "contract_end_date" = sub.max_end
FROM (
  SELECT "employee_id", MAX("allocation_end_date") AS max_end
  FROM "project_allocation"
  WHERE "is_active" = true AND "allocation_end_date" IS NOT NULL
  GROUP BY "employee_id"
) AS sub
WHERE e."employee_id" = sub."employee_id";
