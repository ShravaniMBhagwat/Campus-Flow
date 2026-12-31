-- AlterTable
ALTER TABLE "Department" ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true;

-- Mark all existing departments inactive first, then rename and activate the 6 official departments in place
UPDATE "Department"
SET "isActive" = false;

UPDATE "Department"
SET "name" = 'Electrical Department', "code" = 'EE', "isActive" = true
WHERE "code" IN ('ELEC', 'EE') OR "name" IN ('Electrical Engineering', 'Electrical Department');

UPDATE "Department"
SET "name" = 'Chemical Department', "code" = 'CH', "isActive" = true
WHERE "code" IN ('CHEM', 'CH') OR "name" IN ('Chemical Engineering', 'Chemical Department');

UPDATE "Department"
SET "name" = 'Computer Technology', "code" = 'CM', "isActive" = true
WHERE "code" IN ('COMP', 'CM') OR "name" IN ('Computer Engineering', 'Computer Technology');

UPDATE "Department"
SET "name" = 'Civil Department', "code" = 'CE', "isActive" = true
WHERE "code" IN ('CIVIL', 'CE') OR "name" IN ('Civil Engineering', 'Civil Department');

UPDATE "Department"
SET "name" = 'Information Technology', "code" = 'IF', "isActive" = true
WHERE "code" IN ('IT', 'IF') OR "name" = 'Information Technology';

UPDATE "Department"
SET "name" = 'Artificial Intelligence and Machine Learning', "code" = 'AN', "isActive" = true
WHERE "code" IN ('AIDS', 'AN') OR "name" IN ('Artificial Intelligence and Data Science', 'AI and Data Science', 'Artificial Intelligence and Machine Learning');

-- Deactivate all prior ADMISSION documents (keep SCHOLARSHIP documents untouched)
UPDATE "DocumentItem"
SET "isActive" = false
WHERE "kind" = 'ADMISSION';

-- Upsert the 18 official ADMISSION documents in exact order for all categories
INSERT INTO "DocumentItem" ("name", "kind", "appliesToAll", "isConditional", "note", "sortOrder", "isActive")
VALUES
  ('DTE Admission Confirmation Receipt (Green Print)', 'ADMISSION', true, false, NULL, 1, true),
  ('FC Confirmation Receipt cum Acknowledgment', 'ADMISSION', true, false, NULL, 2, true),
  ('DTE Allotment Letter', 'ADMISSION', true, false, NULL, 3, true),
  ('Self-Verification & Seat Acceptance Letter', 'ADMISSION', true, false, NULL, 4, true),
  ('SSC Marksheet', 'ADMISSION', true, false, NULL, 5, true),
  ('HSC / ITI / MCVC Marksheet', 'ADMISSION', true, false, NULL, 6, true),
  ('Caste Certificate', 'ADMISSION', true, true, NULL, 7, true),
  ('Non-Creamy Layer Certificate', 'ADMISSION', true, true, NULL, 8, true),
  ('EWS Eligibility Certificate', 'ADMISSION', true, true, NULL, 9, true),
  ('Nationality & Domicile / Birth Certificate', 'ADMISSION', true, false, NULL, 10, true),
  ('Domicile Certificate (Maharashtra)', 'ADMISSION', true, true, NULL, 11, true),
  ('Gap Certificate (If Applicable)', 'ADMISSION', true, true, NULL, 12, true),
  ('Income Certificate', 'ADMISSION', true, true, NULL, 13, true),
  ('Defence Certificate', 'ADMISSION', true, true, NULL, 14, true),
  ('Intermediate Drawing Certificate', 'ADMISSION', true, true, NULL, 15, true),
  ('Disability Certificate (40% & Above)', 'ADMISSION', true, true, NULL, 16, true),
  ('School Leaving Certificate', 'ADMISSION', true, false, NULL, 17, true),
  ('Other', 'ADMISSION', true, true, NULL, 18, true)
ON CONFLICT ("name", "kind") DO UPDATE SET
  "appliesToAll" = EXCLUDED."appliesToAll",
  "isConditional" = EXCLUDED."isConditional",
  "note" = EXCLUDED."note",
  "sortOrder" = EXCLUDED."sortOrder",
  "isActive" = true;
