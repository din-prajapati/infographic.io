-- M-EDIT-10: Assistant run records and thumbs feedback. Ids, outcome and credits only; no request text.
-- CreateTable
CREATE TABLE "AssistantRun" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "organizationId" TEXT,
    "designId" TEXT,
    "surface" TEXT NOT NULL,
    "requestKind" TEXT NOT NULL,
    "skillId" TEXT,
    "actionId" TEXT,
    "outcome" TEXT NOT NULL DEFAULT 'running',
    "credits" INTEGER NOT NULL DEFAULT 0,
    "latencyMs" INTEGER,
    "idempotencyKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "AssistantRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssistantFeedback" (
    "id" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "rating" TEXT NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AssistantFeedback_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AssistantRun_userId_createdAt_idx" ON "AssistantRun"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "AssistantRun_organizationId_createdAt_idx" ON "AssistantRun"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "AssistantRun_userId_idempotencyKey_idx" ON "AssistantRun"("userId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "AssistantFeedback_userId_idx" ON "AssistantFeedback"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "AssistantFeedback_runId_userId_key" ON "AssistantFeedback"("runId", "userId");

-- AddForeignKey
ALTER TABLE "AssistantRun" ADD CONSTRAINT "AssistantRun_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssistantRun" ADD CONSTRAINT "AssistantRun_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssistantFeedback" ADD CONSTRAINT "AssistantFeedback_runId_fkey" FOREIGN KEY ("runId") REFERENCES "AssistantRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssistantFeedback" ADD CONSTRAINT "AssistantFeedback_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

