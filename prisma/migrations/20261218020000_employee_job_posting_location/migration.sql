ALTER TABLE "employee_master"
ADD COLUMN IF NOT EXISTS "job_posting_location" VARCHAR(150) DEFAULT 'SRHU';
