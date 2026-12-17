-- US-EDIT-069 (ADR-007 §4.7): the market AI image rules follow. Existing organizations get IN (the default).
ALTER TABLE "Organization" ADD COLUMN     "country" TEXT NOT NULL DEFAULT 'IN',
ADD COLUMN     "region" TEXT;
