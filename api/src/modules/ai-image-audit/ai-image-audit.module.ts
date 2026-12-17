import { Global, Module } from '@nestjs/common';
import { AiImageAuditService } from './ai-image-audit.service';
import { AiImageAuditController } from './ai-image-audit.controller';
import { AiImageAuditRetentionService } from './ai-image-audit-retention.service';

/**
 * US-EDIT-065 — the shared AI image audit record. @Global() so each AI image feature (generation, backgrounds, photo
 * actions) can inject AiImageAuditService without importing this module.
 */
@Global()
@Module({
  controllers: [AiImageAuditController],
  providers: [AiImageAuditService, AiImageAuditRetentionService],
  exports: [AiImageAuditService],
})
export class AiImageAuditModule {}
