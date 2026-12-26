-- CreateTable
CREATE TABLE IF NOT EXISTS "state_master" (
    "state_id" SERIAL NOT NULL,
    "state_name" VARCHAR(100) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" INTEGER,
    CONSTRAINT "state_master_pkey" PRIMARY KEY ("state_id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "state_master_state_name_key" ON "state_master"("state_name");

-- CreateTable
CREATE TABLE IF NOT EXISTS "district_master" (
    "district_id" SERIAL NOT NULL,
    "district_name" VARCHAR(100) NOT NULL,
    "state_id" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" INTEGER,
    CONSTRAINT "district_master_pkey" PRIMARY KEY ("district_id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "district_master_state_id_district_name_key" ON "district_master"("state_id", "district_name");

-- CreateTable
CREATE TABLE IF NOT EXISTS "pincode_master" (
    "pincode_id" SERIAL NOT NULL,
    "pincode" VARCHAR(6) NOT NULL,
    "district_id" INTEGER NOT NULL,
    "state_id" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" INTEGER,
    CONSTRAINT "pincode_master_pkey" PRIMARY KEY ("pincode_id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "pincode_master_pincode_key" ON "pincode_master"("pincode");

-- AlterTable
ALTER TABLE "employee_master"
  ADD COLUMN IF NOT EXISTS "address_line_1" VARCHAR(255),
  ADD COLUMN IF NOT EXISTS "address_line_2" VARCHAR(255),
  ADD COLUMN IF NOT EXISTS "pincode_id" INTEGER,
  ADD COLUMN IF NOT EXISTS "district_id" INTEGER,
  ADD COLUMN IF NOT EXISTS "state_id" INTEGER;

-- AddForeignKey (idempotent)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'state_master_updated_by_fkey') THEN
    ALTER TABLE "state_master" ADD CONSTRAINT "state_master_updated_by_fkey"
      FOREIGN KEY ("updated_by") REFERENCES "user_manager"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'district_master_state_id_fkey') THEN
    ALTER TABLE "district_master" ADD CONSTRAINT "district_master_state_id_fkey"
      FOREIGN KEY ("state_id") REFERENCES "state_master"("state_id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'district_master_updated_by_fkey') THEN
    ALTER TABLE "district_master" ADD CONSTRAINT "district_master_updated_by_fkey"
      FOREIGN KEY ("updated_by") REFERENCES "user_manager"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'pincode_master_district_id_fkey') THEN
    ALTER TABLE "pincode_master" ADD CONSTRAINT "pincode_master_district_id_fkey"
      FOREIGN KEY ("district_id") REFERENCES "district_master"("district_id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'pincode_master_state_id_fkey') THEN
    ALTER TABLE "pincode_master" ADD CONSTRAINT "pincode_master_state_id_fkey"
      FOREIGN KEY ("state_id") REFERENCES "state_master"("state_id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'pincode_master_updated_by_fkey') THEN
    ALTER TABLE "pincode_master" ADD CONSTRAINT "pincode_master_updated_by_fkey"
      FOREIGN KEY ("updated_by") REFERENCES "user_manager"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'employee_master_pincode_id_fkey') THEN
    ALTER TABLE "employee_master" ADD CONSTRAINT "employee_master_pincode_id_fkey"
      FOREIGN KEY ("pincode_id") REFERENCES "pincode_master"("pincode_id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'employee_master_district_id_fkey') THEN
    ALTER TABLE "employee_master" ADD CONSTRAINT "employee_master_district_id_fkey"
      FOREIGN KEY ("district_id") REFERENCES "district_master"("district_id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'employee_master_state_id_fkey') THEN
    ALTER TABLE "employee_master" ADD CONSTRAINT "employee_master_state_id_fkey"
      FOREIGN KEY ("state_id") REFERENCES "state_master"("state_id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
