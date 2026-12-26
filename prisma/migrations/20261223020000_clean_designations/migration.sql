-- Insert clean, deduplicated designations from the consolidated SRHU project staff workbook
-- Preserves existing records and avoids case-insensitive duplicates.
INSERT INTO "designation_master" ("designation_name", "is_active")
SELECT v."name", true
FROM (VALUES
    ('System Administrator'),
    ('HR Manager'),
    ('Project Manager'),
    ('Advisor'),
    ('Alumni Relationship Coordinator'),
    ('Assistant Program Manager'),
    ('Associate AI Engineer'),
    ('Associate Application Developer'),
    ('Clinical Research Coordinator'),
    ('Consultant'),
    ('Coordinator'),
    ('Counsellor'),
    ('Data Entry Operator'),
    ('Digital Marketing Engineer'),
    ('DRTB Counsellor'),
    ('Executive'),
    ('Field Investigator'),
    ('Field Worker'),
    ('Field Worker / Scientific Administrative Assistant'),
    ('Jr. Assistant Researcher'),
    ('Jr. Research Fellow'),
    ('Jr. Technician'),
    ('Junior Engineer (Civil) Apprentice'),
    ('Lab Assistant'),
    ('Lab Technician'),
    ('Lab Technician - SRL'),
    ('Medical Social Worker'),
    ('Medical Social Worker - JRF'),
    ('Multi Tasking Staff (Office Support)'),
    ('Office Assistant'),
    ('Pharmacist'),
    ('Program Assistant (PA) - I'),
    ('Program Manager'),
    ('Program Professional (PP) - I'),
    ('Project Assistant'),
    ('Project Assistant (Technical)'),
    ('Project Assistant Statistics'),
    ('Project Associate - I'),
    ('Project Coordinator'),
    ('Project Research Scientist (Non-Medical)'),
    ('Project Research Scientist - B'),
    ('Project Research Scientist - II (Non-Medical)'),
    ('Project Scientist - I'),
    ('Project Scientist - I (Medical)'),
    ('Project Staff Nurse'),
    ('Project Staff Nurse III (Clinical)'),
    ('Project Technical - III (Non-Clinical)'),
    ('Project Technical Support'),
    ('Project Technical Support (Office Support)'),
    ('Project Technical Support - I'),
    ('Project Technical Support - III'),
    ('Project Technical Support - III (Central Care Coordinator)'),
    ('Research Assistant'),
    ('Research Associate and Stroke Counsellor'),
    ('Statistical Assistant'),
    ('Study Coordinator'),
    ('Supervisor'),
    ('Tailor'),
    ('TBHV'),
    ('Teacher'),
    ('Technical Officer - SRL'),
    ('Telecaller'),
    ('Trainee'),
    ('Trainee - CSE Lab'),
    ('Trainer'),
    ('Trainer, Electrician cum Plumber'),
    ('Visiting Faculty'),
    ('Volunteer')
) AS v("name")
WHERE NOT EXISTS (
    SELECT 1
    FROM "designation_master" d
    WHERE LOWER(TRIM(d."designation_name")) = LOWER(TRIM(v."name"))
);

-- 2. Merge dirty location-suffixed Teacher variants into clean 'Teacher'
--    (preserves posting locations in employee_master.job_posting_location when missing)
DO $$
DECLARE
  v_clean_id INTEGER;
  v_old RECORD;
BEGIN
  SELECT "designation_id" INTO v_clean_id
  FROM "designation_master"
  WHERE LOWER(TRIM("designation_name")) = 'teacher'
  LIMIT 1;

  IF v_clean_id IS NOT NULL THEN
    FOR v_old IN
      SELECT "designation_id", "designation_name"
      FROM "designation_master"
      WHERE "designation_id" <> v_clean_id
        AND LOWER(TRIM("designation_name")) LIKE 'teacher (%'
    LOOP
      UPDATE "employee_master"
      SET "designation_id" = v_clean_id
      WHERE "designation_id" = v_old."designation_id";

      UPDATE "employee_transfer_history"
      SET "from_designation_id" = v_clean_id
      WHERE "from_designation_id" = v_old."designation_id";

      UPDATE "employee_transfer_history"
      SET "to_designation_id" = v_clean_id
      WHERE "to_designation_id" = v_old."designation_id";

      UPDATE "manpower_requisition"
      SET "designation_id" = v_clean_id
      WHERE "designation_id" = v_old."designation_id";

      DELETE FROM "designation_master"
      WHERE "designation_id" = v_old."designation_id";
    END LOOP;
  END IF;
END $$;

-- 3. Merge common typo/duplicate designation variants into their clean counterparts
DO $$
DECLARE
  v_map RECORD;
  v_clean_id INTEGER;
  v_old_id INTEGER;
BEGIN
  FOR v_map IN
    SELECT * FROM (VALUES
      ('DEO', 'Data Entry Operator'),
      ('J.R.F', 'Jr. Research Fellow'),
      ('JRF', 'Jr. Research Fellow'),
      ('Junior research fellow', 'Jr. Research Fellow'),
      ('Lab. Technician', 'Lab Technician'),
      ('Project Assistant Technical', 'Project Assistant (Technical)'),
      ('Project Scientist-1', 'Project Scientist - I'),
      ('Assocate AI Engineer', 'Associate AI Engineer'),
      ('Assocate Application Developer', 'Associate Application Developer'),
      ('Telly caller', 'Telecaller'),
      ('Project Research Scientific-II (Non-Medical)', 'Project Research Scientist - II (Non-Medical)')
    ) AS m(old_name, clean_name)
  LOOP
    SELECT "designation_id" INTO v_clean_id
    FROM "designation_master"
    WHERE LOWER(TRIM("designation_name")) = LOWER(TRIM(v_map.clean_name))
    LIMIT 1;

    SELECT "designation_id" INTO v_old_id
    FROM "designation_master"
    WHERE LOWER(TRIM("designation_name")) = LOWER(TRIM(v_map.old_name))
      AND "designation_id" <> v_clean_id
    LIMIT 1;

    IF v_clean_id IS NOT NULL AND v_old_id IS NOT NULL THEN
      UPDATE "employee_master" SET "designation_id" = v_clean_id WHERE "designation_id" = v_old_id;
      UPDATE "employee_transfer_history" SET "from_designation_id" = v_clean_id WHERE "from_designation_id" = v_old_id;
      UPDATE "employee_transfer_history" SET "to_designation_id" = v_clean_id WHERE "to_designation_id" = v_old_id;
      UPDATE "manpower_requisition" SET "designation_id" = v_clean_id WHERE "designation_id" = v_old_id;
      DELETE FROM "designation_master" WHERE "designation_id" = v_old_id;
    END IF;
  END LOOP;
END $$;
