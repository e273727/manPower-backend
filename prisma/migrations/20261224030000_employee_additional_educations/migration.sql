-- CreateTable
CREATE TABLE IF NOT EXISTS "employee_education" (
    "employee_education_id" SERIAL NOT NULL,
    "employee_id" INTEGER NOT NULL,
    "education_id" INTEGER,
    "specialization" VARCHAR(100),
    "custom_name" VARCHAR(150),
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "employee_education_pkey" PRIMARY KEY ("employee_education_id")
);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'employee_education_employee_id_fkey') THEN
    ALTER TABLE "employee_education" ADD CONSTRAINT "employee_education_employee_id_fkey"
      FOREIGN KEY ("employee_id") REFERENCES "employee_master"("employee_id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'employee_education_education_id_fkey') THEN
    ALTER TABLE "employee_education" ADD CONSTRAINT "employee_education_education_id_fkey"
      FOREIGN KEY ("education_id") REFERENCES "education_master"("education_id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
