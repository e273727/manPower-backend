-- Create standardized education_master table (Option 1: degree/level master + specialization on employee_master)
CREATE TABLE "education_master" (
    "education_id" SERIAL NOT NULL,
    "education_name" VARCHAR(100) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" INTEGER,

    CONSTRAINT "education_master_pkey" PRIMARY KEY ("education_id")
);

CREATE UNIQUE INDEX "education_master_education_name_key" ON "education_master"("education_name");

ALTER TABLE "education_master" ADD CONSTRAINT "education_master_updated_by_fkey"
    FOREIGN KEY ("updated_by") REFERENCES "user_manager"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Add normalized FK and optional specialization to employee_master (retain employee_higher_education for legacy compatibility)
ALTER TABLE "employee_master"
    ADD COLUMN "education_id" INTEGER,
    ADD COLUMN "education_specialization" VARCHAR(100);

ALTER TABLE "employee_master" ADD CONSTRAINT "employee_master_education_id_fkey"
    FOREIGN KEY ("education_id") REFERENCES "education_master"("education_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Seed standard qualification options
INSERT INTO "education_master" ("education_name", "is_active")
VALUES
    ('10th', true),
    ('12th / Higher Secondary', true),
    ('ITI / Vocational', true),
    ('Diploma', true),
    ('B.A.', true),
    ('B.Sc.', true),
    ('B.Com.', true),
    ('BBA', true),
    ('B.Tech / B.E.', true),
    ('MBBS', true),
    ('B.Sc. Nursing', true),
    ('GNM / ANM', true),
    ('M.A.', true),
    ('M.Sc.', true),
    ('M.Com.', true),
    ('MBA', true),
    ('M.Tech', true),
    ('MD / MS', true),
    ('Ph.D.', true),
    ('Post-Doctoral', true),
    ('Other', true)
ON CONFLICT ("education_name") DO NOTHING;

-- Map exact matches and known seeded degree strings cleanly
UPDATE "employee_master" e
SET "education_id" = ed."education_id"
FROM "education_master" ed
WHERE e."education_id" IS NULL
  AND e."employee_higher_education" IS NOT NULL
  AND LOWER(TRIM(e."employee_higher_education")) = LOWER(ed."education_name");

UPDATE "employee_master"
SET
    "education_id" = (SELECT "education_id" FROM "education_master" WHERE "education_name" = 'M.Tech' LIMIT 1),
    "education_specialization" = 'Computer Science'
WHERE "education_id" IS NULL
  AND LOWER(TRIM(COALESCE("employee_higher_education", ''))) = 'm.tech computer science';
