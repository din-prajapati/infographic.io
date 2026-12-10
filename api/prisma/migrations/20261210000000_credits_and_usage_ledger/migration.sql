-- EPIC-PAY-06 (M-PAY-06 + M-PAY-07): the schema those milestones added without a migration file.
-- `npm run db:deploy` (prisma migrate deploy, Railway preDeployCommand) applies only migration files, so without this
-- the UsageLedger and CreditEntry tables, the STARTER plan value and the GST columns never reached the database.
-- Additive only, and safe to re-run (IF NOT EXISTS throughout) in case an environment was already `db push`ed.

-- AlterEnum
ALTER TYPE "PlanTier" ADD VALUE IF NOT EXISTS 'STARTER';

-- AlterTable
ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "baseAmount" INTEGER,
ADD COLUMN IF NOT EXISTS "gstAmount" INTEGER;

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "baseAmount" INTEGER,
ADD COLUMN IF NOT EXISTS "gstAmount" INTEGER;

-- CreateTable
CREATE TABLE IF NOT EXISTS "CreditEntry" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT,
    "kind" TEXT NOT NULL,
    "credits" INTEGER NOT NULL,
    "actionId" TEXT,
    "tier" TEXT,
    "usageLedgerId" TEXT,
    "cycleStart" TIMESTAMP(3) NOT NULL,
    "idempotencyKey" TEXT NOT NULL,

    CONSTRAINT "CreditEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "UsageLedger" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT NOT NULL,
    "organizationId" TEXT,
    "designId" TEXT,
    "propertyId" TEXT,
    "source" TEXT NOT NULL,
    "surface" TEXT,
    "actionId" TEXT,
    "tier" TEXT,
    "provider" TEXT,
    "model" TEXT,
    "outcome" TEXT NOT NULL,
    "providerCalled" BOOLEAN NOT NULL DEFAULT false,
    "credits" INTEGER NOT NULL DEFAULT 0,
    "providerCostUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "inputTokens" INTEGER,
    "outputTokens" INTEGER,
    "latencyMs" INTEGER,
    "runId" TEXT,
    "infographicId" TEXT,
    "idempotencyKey" TEXT NOT NULL,

    CONSTRAINT "UsageLedger_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "CreditEntry_organizationId_cycleStart_idx" ON "CreditEntry"("organizationId", "cycleStart");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "CreditEntry_organizationId_kind_idempotencyKey_key" ON "CreditEntry"("organizationId", "kind", "idempotencyKey");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "UsageLedger_userId_createdAt_idx" ON "UsageLedger"("userId", "createdAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "UsageLedger_organizationId_createdAt_idx" ON "UsageLedger"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "UsageLedger_createdAt_idx" ON "UsageLedger"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "UsageLedger_userId_source_idempotencyKey_key" ON "UsageLedger"("userId", "source", "idempotencyKey");

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CreditEntry_organizationId_fkey') THEN
    ALTER TABLE "CreditEntry" ADD CONSTRAINT "CreditEntry_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'UsageLedger_userId_fkey') THEN
    ALTER TABLE "UsageLedger" ADD CONSTRAINT "UsageLedger_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'UsageLedger_organizationId_fkey') THEN
    ALTER TABLE "UsageLedger" ADD CONSTRAINT "UsageLedger_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
