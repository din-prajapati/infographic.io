-- M-EDIT-12 (ADR-005): Assistant messages as rows, conversation surfaces and Ask anchors, run links.
-- Expand step only: every new column is nullable or has a default; `thread` becomes nullable (legacy).

-- AlterTable
ALTER TABLE "AssistantConversation" ALTER COLUMN "thread" DROP NOT NULL,
ADD COLUMN     "surface" TEXT NOT NULL DEFAULT 'panel',
ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'open',
ADD COLUMN     "currentLeafId" TEXT,
ADD COLUMN     "elementId" TEXT,
ADD COLUMN     "anchorX" DOUBLE PRECISION,
ADD COLUMN     "anchorY" DOUBLE PRECISION,
ADD COLUMN     "continuedInId" TEXT;

-- AlterTable
ALTER TABLE "AssistantRun" ADD COLUMN     "conversationId" TEXT,
ADD COLUMN     "elementId" TEXT;

-- CreateTable
CREATE TABLE "AssistantMessage" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "parentId" TEXT,
    "role" TEXT NOT NULL,
    "parts" JSONB NOT NULL,
    "request" JSONB,
    "runId" TEXT,
    "meta" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AssistantMessage_pkey" PRIMARY KEY ("conversationId","id")
);

-- CreateIndex
CREATE INDEX "AssistantMessage_conversationId_createdAt_idx" ON "AssistantMessage"("conversationId", "createdAt");

-- CreateIndex
CREATE INDEX "AssistantMessage_conversationId_parentId_idx" ON "AssistantMessage"("conversationId", "parentId");

-- CreateIndex
CREATE INDEX "AssistantConversation_userId_designId_surface_status_idx" ON "AssistantConversation"("userId", "designId", "surface", "status");

-- CreateIndex
CREATE INDEX "AssistantRun_userId_designId_createdAt_idx" ON "AssistantRun"("userId", "designId", "createdAt");

-- AddForeignKey
ALTER TABLE "AssistantMessage" ADD CONSTRAINT "AssistantMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "AssistantConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
