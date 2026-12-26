-- Add optional address column to employee_master
ALTER TABLE "employee_master"
    ADD COLUMN "employee_address" VARCHAR(500);
