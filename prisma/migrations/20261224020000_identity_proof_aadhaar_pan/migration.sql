-- AlterTable
ALTER TABLE "employee_master"
  ADD COLUMN IF NOT EXISTS "aadhaar_number" VARCHAR(12),
  ADD COLUMN IF NOT EXISTS "pan_number" VARCHAR(10);
