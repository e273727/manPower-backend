-- Allow projects without a project manager until assigned
ALTER TABLE "project_master"
  ALTER COLUMN "project_manager_id" DROP NOT NULL;

-- Set Alumni Association (which had no Project Owner in the Excel sheet) to NULL
UPDATE "project_master"
SET "project_manager_id" = NULL
WHERE "project_code" = 'PRJ-ALUMNI';
