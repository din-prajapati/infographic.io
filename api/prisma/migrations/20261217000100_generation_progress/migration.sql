-- US-EDIT-062 AC4: the last progress a generation reached, for GET /infographics/generations/:id/status. Null on older rows.
ALTER TABLE "Infographic" ADD COLUMN     "progress" JSONB;
