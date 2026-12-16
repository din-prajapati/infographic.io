-- US-EDIT-062 (BL-63, backdrop path): a user-scoped request id makes a backdrop start idempotent. Null for every other
-- generation; Postgres treats NULLs as distinct, so existing rows and poster runs are unaffected.
ALTER TABLE "Infographic" ADD COLUMN     "requestId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Infographic_userId_requestId_key" ON "Infographic"("userId", "requestId");
