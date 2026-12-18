-- Assign any unassigned project (e.g. PRJ-ALUMNI) to the fallback Project Incharge employee before enforcing NOT NULL
UPDATE "project_master"
SET "project_manager_id" = (
  SELECT "employee_id"
  FROM "employee_master"
  WHERE "employee_code" = 'PI-ALUMNI'
  LIMIT 1
)
WHERE "project_manager_id" IS NULL;

-- Make project_manager_id mandatory again on project_master
ALTER TABLE "project_master" ALTER COLUMN "project_manager_id" SET NOT NULL;
