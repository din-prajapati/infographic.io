-- M-EDIT-12 (US-EDIT-055): the quick-edit preset a run used and what the person did with its preview.
-- Expand step only: both columns are nullable.

-- AlterTable
ALTER TABLE "AssistantRun" ADD COLUMN     "decision" TEXT,
ADD COLUMN     "variant" TEXT;
