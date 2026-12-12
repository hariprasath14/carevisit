-- CreateEnum
CREATE TYPE "NoteProgress" AS ENUM ('waiting', 'working', 'ready', 'failed');

-- CreateEnum
CREATE TYPE "NoteProblem" AS ENUM ('no_speech', 'service');

-- AlterTable
-- Notes that are already here are finished, so they start as ready.
ALTER TABLE "care_notes"
  ADD COLUMN "progress" "NoteProgress" NOT NULL DEFAULT 'ready',
  ADD COLUMN "problem" "NoteProblem",
  ADD COLUMN "suggested_concerns" JSONB;
ALTER TABLE "care_notes" ALTER COLUMN "progress" SET DEFAULT 'waiting';

-- CreateIndex
CREATE UNIQUE INDEX "care_notes_agency_id_audio_key_key" ON "care_notes"("agency_id", "audio_key");

-- Hand-written checks that schema.prisma cannot show.
ALTER TABLE "care_notes"
  ADD CONSTRAINT "care_notes_problem" CHECK (("progress" = 'failed') = ("problem" IS NOT NULL)),
  ADD CONSTRAINT "care_notes_confirmed_ready" CHECK ("status" = 'draft' OR "progress" = 'ready');
