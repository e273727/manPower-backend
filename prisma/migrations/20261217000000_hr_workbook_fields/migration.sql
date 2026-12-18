-- Add real HR workbook metadata fields (additive, backward-compatible)

ALTER TABLE "employee_master"
  ALTER COLUMN "employee_email" DROP NOT NULL,
  ADD COLUMN "guardian_name" VARCHAR(150),
  ADD COLUMN "employment_type" VARCHAR(30) NOT NULL DEFAULT 'PROJECT_STAFF';

ALTER TABLE "project_master"
  ADD COLUMN "owner_unit_id" INTEGER,
  ADD CONSTRAINT "project_master_owner_unit_id_fkey"
    FOREIGN KEY ("owner_unit_id") REFERENCES "unit_master"("unit_id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "project_allocation"
  ADD COLUMN "posting_location" VARCHAR(150),
  ADD COLUMN "remarks" VARCHAR(500);
