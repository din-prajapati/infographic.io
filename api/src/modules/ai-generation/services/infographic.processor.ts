import { Injectable, Inject } from '@nestjs/common';
import { Process, Processor } from '@nestjs/bull';
import { Job } from 'bull';
import { prisma } from '../../../database/prisma.client';
import { OpenAiService } from './openai.service';
import { IdeogramService } from './ideogram.service';
import { StorageService } from '../../storage/services/storage.service';
import { getTotalCost } from '../../../config/ai-models.config';
import { normalizeImageModel } from '../../../config/image-generation.config';
import { buildImagePrompt } from './infographic-prompt.builder';
import { UsageLedgerService } from '../../usage/usage-ledger.service';
import { CreditsService } from '../../usage/credits.service';
import { creditsFor } from '@shared/credits';
import { storeGeneratedImage } from './generated-image-storage';
import { logGen } from '../../../common/utils/ai-gen-logger';

const usageLedger = new UsageLedgerService();
const credits = new CreditsService();

@Processor('infographic-generation')
@Injectable()
export class InfographicProcessor {
  constructor(
    @Inject(OpenAiService) private openAiService: OpenAiService,
    @Inject(IdeogramService) private ideogramService: IdeogramService,
    /** Optional for the same reason as in AiOrchestrator — existing specs construct with 2 args. */
    @Inject(StorageService) private storageService?: StorageService,
  ) {}

  /**
   * US-INFRA-002 — same upload-then-fall-back contract as `AiOrchestrator.uploadAndFallback()`.
   *
   * This legacy Bull-queue path writes `Infographic.imageUrl` exactly like the orchestrator does,
   * so leaving it out would mean rows created through this route keep rotting after the story
   * ships — a durability hole that would look fixed everywhere it was tested.
   *
   * Both entry points share the same deadline so the queue cannot retain the old unbounded download path.
   */
  private async uploadAndFallback(sourceUrl: string, storageKey: string, generationId: string): Promise<string> {
    const result = await storeGeneratedImage(this.storageService, sourceUrl, storageKey,
      error => logGen({ generationId, event: 'storage:upload:warn', storageKey, error: error instanceof Error ? error.message : 'Storage failed' }, 'warn'),
      key => logGen({ generationId, event: 'storage:orphan', storageKey: key }, 'error'));
    return result.url;
  }

  @Process()
  async handleInfographicGeneration(job: Job<{ infographicId: string; propertyData: any }>): Promise<void> {
    const { infographicId, propertyData } = job.data;
    const startTime = Date.now();
    const isDemoMode = process.env.DEMO_MODE === 'true';
    const aiModel = propertyData.aiModel || 'ideogram-turbo';
    let costUsd = 0;
    let imagesReceived = false;
    const recordSpend = async (creditsUsed: 0 | 1) => {
      try {
        const owner = await prisma.infographic.findUnique({ where: { id: infographicId }, select: { userId: true, organizationId: true } });
        if (!owner?.userId) return;
        await prisma.usageRecord.upsert({
          where: { infographicId },
          create: { userId: owner.userId, organizationId: owner.organizationId, infographicId, aiModel, costUsd, creditsUsed },
          update: creditsUsed === 1 ? { creditsUsed: 1 } : { costUsd },
        });
      } catch (error) {
        logGen({ generationId: infographicId, event: 'gen:usage:lost', imageModel: aiModel, costUsd, error: error instanceof Error ? error.name : 'Error' }, 'error');
      }
    };

    // Look up plan tier for LLM routing
    let planTier = '';
    try {
      const inf = await prisma.infographic.findUnique({
        where: { id: infographicId },
        select: { organizationId: true },
      });
      if (inf?.organizationId) {
        const org = await prisma.organization.findUnique({
          where: { id: inf.organizationId },
          select: { planTier: true },
        });
        if (org?.planTier) planTier = org.planTier.toLowerCase();
      }
    } catch {
      // non-fatal — fall back to empty string → GPT-4o safe default
    }

    try {
      console.log(`📝 [Processor] Starting generation for ${infographicId}`);
      
      let headline: string;
      let imageUrl: string;

      if (isDemoMode) {
        console.log(`🎭 [Processor] Demo mode - generating mock`);
        headline = this.generateDemoHeadline(propertyData);
        imageUrl = this.generateDemoImageUrl(propertyData);
      } else {
        console.log(`📊 [Processor] Calling OpenAI for ${infographicId}...`);
        headline = await this.openAiService.analyzeProperty(propertyData, planTier);
        console.log(`✍️ [Processor] Generated headline (${headline?.length ?? 0} chars)`);

        // Build canonical text prompt (pure TS — FREE, no AI call)
        const imagePrompt = buildImagePrompt(propertyData, headline);
        console.log(`🎨 [Processor] Calling Ideogram for ${infographicId}...`);
        const orientation = propertyData.orientation || 'landscape';
        // 💰 AI CALL — Ideogram image generation (text-prompt path)
        imageUrl = await this.ideogramService.generateImage(imagePrompt, normalizeImageModel(aiModel), orientation);
        imagesReceived = true;
        costUsd = getTotalCost(aiModel);
        await recordSpend(0);
        console.log(`🖼️ [Processor] Got image URL: ${imageUrl.substring(0, 80)}...`);

        // US-INFRA-002 — re-host in R2 before the DB write, so the row never holds a URL we
        // intended to replace. Key matches the orchestrator's single-variation convention.
        imageUrl = await this.uploadAndFallback(imageUrl, `infographics/${infographicId}/image-v0.jpg`, infographicId);
      }

      console.log(`💾 [Processor] Updating DB for ${infographicId}...`);
      await prisma.infographic.update({
        where: { id: infographicId },
        data: {
          imageUrl,
          status: 'completed',
        },
      });
      console.log(`✅ [Processor] Updated status to completed for ${infographicId}`);

      const infographic = await prisma.infographic.findUnique({
        where: { id: infographicId },
      });

      await recordSpend(1);

      // US-PAY-118: the queue path meters the same way as the orchestrator — one ledger row per generation.
      const tier = (propertyData as any).qualityTier;
      await usageLedger.record({
        userId: infographic.userId,
        organizationId: infographic.organizationId ?? null,
        source: 'generation',
        actionId: 'ai-design',
        tier: tier === 'standard' || tier === 'hd' || tier === 'ultra' ? tier : null,
        provider: 'ideogram',
        model: aiModel,
        outcome: 'ok',
        providerCalled: !isDemoMode,
        credits: creditsFor('ai-design', tier),
        providerCostUsd: costUsd,
        latencyMs: Date.now() - startTime,
        infographicId,
        idempotencyKey: infographicId,
      });
      // US-PAY-127: charged once the design exists; idempotent on the generation id, so a retried job charges once.
      await credits.charge({
        organizationId: infographic.organizationId, userId: infographic.userId, credits: creditsFor('ai-design', tier),
        actionId: 'ai-design', tier: tier ?? null, idempotencyKey: infographicId,
        ledger: { userId: infographic.userId, source: 'generation', idempotencyKey: infographicId },
      });
      if ((propertyData as any).creditTrial) await credits.recordTrial(infographic.organizationId, infographic.userId, tier, infographicId);

      const elapsed = Date.now() - startTime;
      console.log(`✅ [Processor] COMPLETE in ${elapsed}ms - ${infographicId}`);
    } catch (error: any) {
      const elapsed = Date.now() - startTime;
      console.error(`❌ [Processor] FAILED after ${elapsed}ms:`, error?.message || error);
      try {
        const owner = await prisma.infographic.findUnique({ where: { id: infographicId }, select: { userId: true, organizationId: true } });
        if (owner?.userId) {
          const tier = propertyData.qualityTier;
          await usageLedger.record({
            userId: owner.userId, organizationId: owner.organizationId, source: 'generation', actionId: 'ai-design',
            tier: tier === 'standard' || tier === 'hd' || tier === 'ultra' ? tier : null,
            provider: 'ideogram', model: aiModel, outcome: 'failed', providerCalled: imagesReceived && !isDemoMode,
            credits: creditsFor('ai-design', tier), providerCostUsd: costUsd, latencyMs: elapsed, infographicId, idempotencyKey: infographicId,
          });
        }
      } catch (ledgerError) {
        logGen({ generationId: infographicId, event: 'gen:ledger:error', error: ledgerError instanceof Error ? ledgerError.name : 'Error' }, 'warn');
      }

      let errorMessage = error?.message || 'Unknown error';
      if (error?.message?.includes('connection') || error?.code === 'FATAL') {
        errorMessage = 'Database connection error during generation';
      }

      try {
        await prisma.infographic.update({
          where: { id: infographicId },
          data: {
            status: 'failed',
            errorMessage,
          },
        });
        console.log(`✅ [Processor] Set status to failed for ${infographicId}`);
      } catch (dbError: any) {
        console.error(`❌ [Processor] Failed to update error status:`, dbError?.message);
      }

      throw error;
    }
  }

  private generateDemoHeadline(propertyData: any): string {
    const templates = [
      `Stunning ${propertyData.beds}BR Home in ${propertyData.address.split(',')[0]}`,
      `Luxury Living at ${propertyData.address.split(',')[0]}`,
      `Your Dream Home Awaits - ${propertyData.beds}BR/${propertyData.baths}BA`,
      `Modern ${propertyData.propertyType} - ${propertyData.sqft} sqft`,
    ];
    return templates[Math.floor(Math.random() * templates.length)];
  }

  private generateDemoImageUrl(propertyData: any): string {
    return `https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800&h=1000&fit=crop&q=80`;
  }
}
