-- AlterTable
ALTER TABLE "user_manager" ADD COLUMN IF NOT EXISTS "must_change_password" BOOLEAN NOT NULL DEFAULT false;
