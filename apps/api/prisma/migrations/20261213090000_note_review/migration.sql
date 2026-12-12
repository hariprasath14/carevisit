-- AlterTable
ALTER TABLE "care_notes"
  ADD COLUMN "changed_note" TEXT,
  ADD COLUMN "revision" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "concerns" ADD COLUMN "english_text" TEXT;
