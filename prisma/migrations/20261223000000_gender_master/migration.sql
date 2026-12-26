-- Create standardized gender_master table
CREATE TABLE "gender_master" (
    "gender_id" SERIAL NOT NULL,
    "gender_name" VARCHAR(50) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" INTEGER,

    CONSTRAINT "gender_master_pkey" PRIMARY KEY ("gender_id")
);

CREATE UNIQUE INDEX "gender_master_gender_name_key" ON "gender_master"("gender_name");

ALTER TABLE "gender_master" ADD CONSTRAINT "gender_master_updated_by_fkey"
    FOREIGN KEY ("updated_by") REFERENCES "user_manager"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Add normalized optional FK on employee_master
ALTER TABLE "employee_master"
    ADD COLUMN "gender_id" INTEGER;

ALTER TABLE "employee_master" ADD CONSTRAINT "employee_master_gender_id_fkey"
    FOREIGN KEY ("gender_id") REFERENCES "gender_master"("gender_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Seed standard gender options
INSERT INTO "gender_master" ("gender_name", "is_active")
VALUES
    ('Male', true),
    ('Female', true),
    ('Other', true),
    ('Prefer not to say', true)
ON CONFLICT ("gender_name") DO NOTHING;
