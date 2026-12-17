-- US-EDIT-065 (ADR-007 §4.5): AI image audit record, kept apart from UsageLedger. Additive only.
CREATE TABLE "AiImageAudit" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "designId" TEXT,
    "propertyId" TEXT,
    "runId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "answers" JSONB NOT NULL,
    "note" VARCHAR(300),
    "termsVersion" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiImageAudit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AiImageAuditEvent" (
    "id" TEXT NOT NULL,
    "auditId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "labelOn" BOOLEAN NOT NULL,
    "meta" JSONB,
    "clientEventId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiImageAuditEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AiImageAudit_organizationId_createdAt_idx" ON "AiImageAudit"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "AiImageAudit_createdAt_idx" ON "AiImageAudit"("createdAt");

-- CreateIndex
CREATE INDEX "AiImageAudit_userId_idx" ON "AiImageAudit"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "AiImageAudit_runId_kind_key" ON "AiImageAudit"("runId", "kind");

-- CreateIndex
CREATE INDEX "AiImageAuditEvent_auditId_createdAt_idx" ON "AiImageAuditEvent"("auditId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "AiImageAuditEvent_auditId_type_clientEventId_key" ON "AiImageAuditEvent"("auditId", "type", "clientEventId");

-- AddForeignKey
ALTER TABLE "AiImageAudit" ADD CONSTRAINT "AiImageAudit_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiImageAudit" ADD CONSTRAINT "AiImageAudit_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiImageAuditEvent" ADD CONSTRAINT "AiImageAuditEvent_auditId_fkey" FOREIGN KEY ("auditId") REFERENCES "AiImageAudit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

