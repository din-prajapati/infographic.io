import { Injectable, Inject, HttpException, UnprocessableEntityException } from '@nestjs/common';
import { PrismaService } from '../../../common/services/prisma.service';
import { OpenAiService } from './openai.service';
import { IdeogramService } from './ideogram.service';
import { LayerExtractionService } from './layer-extraction.service';
import { StorageService } from '../../storage/services/storage.service';
import { getTotalCost, LAYERIZE_COST_PER_IMAGE } from '../../../config/ai-models.config';
import { IDEOGRAM_V3_RESOLUTION_4X5, normalizeImageModel, PHOTO_REMIX_4_6_MODEL_KEY, resolvePhotoRemixModel } from '../../../config/image-generation.config';
import { logGen, elapsed } from '../../../common/utils/ai-gen-logger';
import { errorLogFields, imageHost } from '../../../common/utils/log-privacy';
import {
  buildImagePrompt,
  buildTextFreeImagePrompt,
  buildIllustrativePropertyPrompt,
  buildBackdropImagePrompt,
  backdropNegativePrompt,
  illustrativeStyleOptions,
  designOptionName,
  buildExpectedTexts,
  buildPrintedListing,
  verifyAndRepairV4JsonPrompt,
  stripInventedTextElements,
  buildMagicPromptInput,
  applyStylePreset,
  getVariationModifier,
} from './infographic-prompt.builder';
import { ComposedDesign, ListingField } from '../types/composed-design.types';
import { resolveAiComposition } from '../types/ai-composition.types';
import { mapBlocksToFields } from './text-block.mapper';
import { UsageLedgerService } from '../../usage/usage-ledger.service';
import { CreditsService } from '../../usage/credits.service';
import { CREDIT_COSTS, creditsFor } from '@shared/credits';
import { storeGeneratedImage } from './generated-image-storage';
import { GeneratedImageRescueService } from './generated-image-rescue.service';
import { composeCacheKey } from './compose-cache-key';

export { composeCacheKey };

/**
 * US-EDIT-067 AC4 (ADR-007 §3) — the refusal for a generation that has no listing photo and no choice to generate an
 * illustrative image. Never invent a house silently. Thrown before any credit check or provider call.
 */
export const PHOTO_OR_CHOICE_REQUIRED = {
  code: 'photo_or_choice_required',
  message: 'Add a listing photo, or choose to generate an illustrative image',
} as const;
export function photoOrChoiceRequired(): UnprocessableEntityException {
  return new UnprocessableEntityException({ statusCode: 422, error: 'Unprocessable Entity', ...PHOTO_OR_CHOICE_REQUIRED });
}

/** US-EDIT-067 — an illustrative-property request: the agent chose to generate an image of the listing. */
export function isIllustrativePropertyRun(propertyData: any): boolean {
  return propertyData?.imageKind === 'illustrative-property' && !!propertyData?.illustrativeProperty?.answers;
}

/** US-EDIT-062 — a backdrop (Generate a background): text-free, from the listing photo when there is one. */
export function isBackdropRun(propertyData: any): boolean {
  return propertyData?.imageKind === 'backdrop' && !!propertyData?.backdrop;
}

/** US-PAY-118: which paid action a generation is, for the usage ledger. US-EDIT-063: a backdrop is `background-image`. */
export type GenerationUsageAction = 'ai-design' | 'regenerate-design' | 'background-image';

/** US-PAY-128 / US-EDIT-063 — the price of a generation: AI design and regenerate by tier, a backdrop at its own price. */
export function generationCredits(action: GenerationUsageAction, tier?: string | null): number {
  return action === 'background-image' ? CREDIT_COSTS['background-image'] : creditsFor(action, tier);
}

@Injectable()
export class AiOrchestrator {
  /**
   * US-PAY-118 (ADR-006): generations and make editable write usage-ledger rows. A field rather than a constructor
   * parameter so the existing specs that build this class positionally keep working; the service is stateless.
   */
  private readonly ledger = new UsageLedgerService();
  /** US-PAY-127: charges only (the reservation lives in the request path), so a private instance is fine. */
  private readonly credits = new CreditsService();

  constructor(
    @Inject(OpenAiService) private openAiService: OpenAiService,
    @Inject(IdeogramService) private ideogramService: IdeogramService,
    @Inject(PrismaService) private prisma: PrismaService,
    @Inject(LayerExtractionService) private layerExtractionService: LayerExtractionService,
    /**
     * Optional so the existing unit tests can construct this orchestrator with 3-4 positional
     * mocks, as six spec files already do. In the Nest container `StorageModule` is `@Global()`
     * so it is always injected in production.
     *
     * When absent, `uploadAndFallback()` returns the provider URL untouched — exactly the
     * pre-US-INFRA-002 behaviour. That is the honest degradation: no storage service means no
     * durable storage, not a crash.
     */
    @Inject(StorageService) private storageService?: StorageService,
    /** US-EDIT-073 AC6: saves images later whose copy failed. Optional for the same reason. */
    @Inject(GeneratedImageRescueService) private imageRescue?: GeneratedImageRescueService,
  ) {}

  /**
   * US-INFRA-002 — download a provider image and re-upload it into R2, returning a URL we own.
   *
   * **Never throws.** A storage failure must not fail a generation: the Ideogram fee is already
   * spent by the time this runs, so failing here would charge the customer for a deliverable and
   * then throw it away. The fallback is the provider's own URL — the asset degrades in durability
   * (it will eventually rot) but not in immediate availability (AC4/AC5).
   *
   * That no-throw property is also what makes the `Promise.all` over variations safe (AC7): every
   * promise resolves, so one variation's failed upload cannot discard a sibling's successful one.
   * If this method is ever changed to throw, that call site must move to `allSettled` — and
   * TC-INFRA-002-06 will fail if it isn't.
   *
   * Returns the key on success so the caller can report an orphan if its own DB write then fails
   * (AC6) — an object nothing references is only reclaimable if its key was written down.
   */
  /**
   * US-INFRA-002 AC6 — record R2 objects whose referencing DB row never landed.
   *
   * The upload and the DB write are two writes with no transaction between them. When the second
   * fails, the first has already happened: the object exists and nothing points at it. This does
   * not delete it (`StorageService` has no `delete()`, and the API tokens are scoped Object Read
   * & Write) — it makes the orphan *findable*, which is the difference between a reclaim job
   * being possible later and never being safe to run.
   */
  private reportOrphans(uploadedKeys: string[], generationId: string): void {
    for (const storageKey of uploadedKeys) {
      logGen({ generationId, event: 'storage:orphan', storageKey, infographicId: generationId }, 'error');
    }
  }

  private async uploadAndFallback(
    sourceUrl: string,
    storageKey: string,
    generationId: string,
  ): Promise<{ url: string; uploadedKey: string | null }> {
    return storeGeneratedImage(this.storageService, sourceUrl, storageKey, (err: unknown) => {
      logGen(
        {
          generationId,
          event: 'storage:upload:warn',
          storageKey,
          ...errorLogFields(err),
        },
        'warn',
      );
    }, key => this.reportOrphans([key], generationId));
  }

  private async recordProviderSpend(infographicId: string, imageModel: string, costUsd: number, creditsUsed: 0 | 1): Promise<void> {
    try {
      const owner = await this.prisma.infographic.findUnique({ where: { id: infographicId }, select: { userId: true, organizationId: true } });
      if (!owner?.userId) return;
      await this.prisma.usageRecord.upsert({
        where: { infographicId },
        create: { userId: owner.userId, organizationId: owner.organizationId, infographicId, aiModel: imageModel, costUsd, creditsUsed },
        // Early receipts must never undo a prior delivered generation; finalization never adds the spend again.
        update: creditsUsed === 1 ? { creditsUsed: 1 } : { costUsd },
      });
    } catch (error) {
      logGen({ generationId: infographicId, event: 'gen:usage:lost', imageModel, costUsd, ...errorLogFields(error) }, 'error');
    }
  }

  async generateInfographic(
    infographicId: string,
    propertyData: any,
    options?: {
      variations?: number;
      style?: string;
      orientation?: string;
      /** US-AI-051: a real photo → text-free background prompt (see below). */
      photoReference?: string;
      /** US-PAY-118: ledger action; defaults to 'ai-design'. */
      usageAction?: GenerationUsageAction;
    },
    progressGateway?: any,
  ): Promise<void> {
    const t0 = Date.now();
    const variations = options?.variations || 1;
    const style = options?.style;
    const orientation = options?.orientation || propertyData.orientation || 'landscape';
    const photoReference = options?.photoReference;
    // US-EDIT-067: the agent chose to generate an illustrative image of the listing (no photo). The refusal for a
    // request with neither a photo nor that choice (AC4) is made in GenerationsService, before credits.
    const isIllustrative = isIllustrativePropertyRun(propertyData);
    // US-EDIT-062: a backdrop carries no text, so it never calls the headline model and always uses its own prompt.
    const isBackdrop = !isIllustrative && isBackdropRun(propertyData);
    const isDemoMode = process.env.DEMO_MODE === 'true';
    const imageModel = normalizeImageModel(propertyData.aiModel || 'ideogram-turbo');
    const usageAction: GenerationUsageAction = options?.usageAction ?? 'ai-design';
    // US-PAY-118: what the provider has already been paid for, so a failure after images arrived still records its cost.
    let imagesReceived = false;
    let spentUsd = 0;
    // US-EDIT-075 AC5: the model the provider actually billed. Equals imageModel except on the listing-photo path with
    // IDEOGRAM_PHOTO_REMIX_MODEL=ideogram-4-6, where it is the 4.6 remix price key.
    let billedModel = imageModel;
    const settleImages = async (calls: Promise<string>[]): Promise<string[]> => {
      // Promise.all would lose the paid siblings when the first provider call rejects.
      const results = await Promise.allSettled(calls);
      const received = results.flatMap(result => result.status === 'fulfilled' ? [result.value] : []);
      imagesReceived = received.length > 0;
      spentUsd = isDemoMode || !received.length ? 0 : getTotalCost(billedModel, received.length);
      if (imagesReceived) await this.recordProviderSpend(infographicId, billedModel, spentUsd, 0);
      const failure = results.find(result => result.status === 'rejected');
      if (failure?.status === 'rejected') throw failure.reason;
      return received;
    };

    // Look up plan tier for LLM routing (must happen before gen:start log so textModel is accurate)
    let planTier = '';
    try {
      const inf = await this.prisma.infographic.findUnique({
        where: { id: infographicId },
        select: { organizationId: true },
      });
      if (inf?.organizationId) {
        const org = await this.prisma.organization.findUnique({
          where: { id: inf.organizationId },
          select: { planTier: true },
        });
        if (org?.planTier) planTier = org.planTier.toLowerCase();
      }
    } catch {
      // non-fatal — fall back to empty string → GPT-4o safe default
    }

    const GEMINI_TIERS = new Set(['free', 'solo', 'team']);
    const textModel = GEMINI_TIERS.has(planTier) ? 'gemini-2.5-flash' : 'gpt-4o';

    console.log('\n🔵 ========== ORCHESTRATOR START ==========');
    console.log(`[Orchestrator] id=${infographicId} model=${imageModel} orient=${orientation} variations=${variations} demo=${isDemoMode}`);
    console.log('==========================================\n');

    logGen({
      generationId: infographicId,
      event: 'gen:start',
      textModel,
      imageModel,
      planTier: planTier || 'unknown',
      variations,
      orientation,
      isDemoMode,
    });

    try {
      let headline: string;
      let imageUrls: string[] = [];

      progressGateway?.emitProgress(infographicId, {
        status: 'processing',
        step: 1,
        stepLabel: 'Analyzing property details...',
      });

      if (isDemoMode) {
        logGen({ generationId: infographicId, event: 'gen:demo', variations });
        headline = this.generateDemoHeadline(propertyData);
        for (let i = 0; i < variations; i++) {
          imageUrls.push(this.generateDemoImageUrl(propertyData, i));
        }
      } else {
        // ────────────────────────────────────────────────────────────────
        // STEP 1 — Headline
        // User-typed headline → used verbatim, FREE (no AI call).
        // Otherwise → 💰 AI CALL: LLM headline generation, tier-routed
        // (FREE/SOLO/TEAM → Gemini 2.5 Flash, BROKERAGE → GPT-4o).
        // ────────────────────────────────────────────────────────────────
        const t1 = Date.now();
        if (isBackdrop) {
          // US-EDIT-062 AC2: no headline call and no listing facts sent to the text model for a backdrop.
          headline = '';
          logGen({ generationId: infographicId, event: 'gen:headline:skipped-backdrop' });
        } else if (isIllustrative) {
          // US-EDIT-067: the illustrative image carries no text, so no headline call is made (and no listing facts are
          // sent to the text model for it). The design's headline stays live text from the Listing.
          headline = typeof propertyData.headline === 'string' ? propertyData.headline : '';
          logGen({ generationId: infographicId, event: 'gen:headline:skipped-illustrative' });
        } else if (propertyData.headline) {
          headline = propertyData.headline;
          logGen({ generationId: infographicId, event: 'gen:headline:user-provided', headlineChars: headline.length });
        } else {
          logGen({ generationId: infographicId, event: 'gen:headline:start', textModel });
          try {
            headline = await this.openAiService.analyzeProperty(propertyData, planTier);
            logGen({ generationId: infographicId, event: 'gen:headline:ok', textModel, durationMs: elapsed(t1) });
          } catch (err: any) {
            logGen({ generationId: infographicId, event: 'gen:headline:error', textModel, durationMs: elapsed(t1), ...errorLogFields(err) }, 'error');
            progressGateway?.emitProgress(infographicId, { status: 'failed', errorMessage: 'Generation failed — please try again.' });
            throw new Error(`OpenAI generation failed: ${err?.message || 'Unknown error'}`);
          }
        }

        progressGateway?.emitProgress(infographicId, {
          status: 'processing',
          step: 2,
          stepLabel: 'Creating image prompt...',
        });

        // ────────────────────────────────────────────────────────────────
        // STEP 2 — Build the canonical text prompt (pure TypeScript — FREE)
        // Single source of truth for ALL model families. This exact format
        // is production-proven to render clean text on every Ideogram model.
        // ────────────────────────────────────────────────────────────────
        const isV4 = imageModel.startsWith('ideogram-4');
        const t2 = Date.now();
        logGen({ generationId: infographicId, event: 'gen:prompt:start', textModel, isV4 });
        try {
          const imagePrompt = applyStylePreset(buildImagePrompt(propertyData, headline), style);
          logGen({ generationId: infographicId, event: 'gen:prompt:ok', durationMs: elapsed(t2) });

          if (isBackdrop) {
            // ────────────────────────────────────────────────────────────────
            // BACKDROP PATH — US-EDIT-062 (AC2)
            // Text-free, on the V3 text endpoint (magic prompt off). With a mood
            // and a home to show: one scene per option, no photo. No mood: the
            // staged listing photo is a style reference. No photo: decorative. Prompt size only in the logs.
            // ────────────────────────────────────────────────────────────────
            const backdropData = { ...propertyData, backdrop: { ...propertyData.backdrop, hasPhoto: !!photoReference } };
            // One prompt per option, so the options are different pictures.
            const backdropPrompts = Array.from({ length: variations }, (_, i) => buildBackdropImagePrompt(backdropData, i));
            logGen({ generationId: infographicId, event: 'gen:prompt:backdrop:ok', promptChars: backdropPrompts[0].length, withPhoto: !!photoReference });
            progressGateway?.emitProgress(infographicId, {
              status: 'processing',
              step: 3,
              stepLabel: `Generating ${variations} image${variations > 1 ? 's' : ''}...`,
            });
            const t3 = Date.now();
            // ADR-007 §2a (owner decision 2026-12-17): the listing photo is a style reference on the V3 generate call — a new
            // image modelled on the photo, labelled Illustrative — never a remix of it. Both kinds get a general style and a
            // negative prompt against text (TC-EDIT-051-07).
            const effectiveModel = isV4 ? 'ideogram-3' : imageModel;
            logGen({ generationId: infographicId, event: 'gen:image:start', imageModel: effectiveModel, variations, orientation, mode: photoReference ? 'backdrop-style-reference' : 'backdrop' });
            imageUrls = await Promise.all(
              backdropPrompts.map((backdropPrompt) => this.ideogramService.generateImage(
                backdropPrompt, effectiveModel, orientation, infographicId, photoReference || undefined,
                { styleType: 'GENERAL', negativePrompt: backdropNegativePrompt(backdropData),
                  // Other canvas shapes use the aspect ratio of the orientation.
                  ...(backdropData.backdrop.shape === '4x5' ? { resolution: IDEOGRAM_V3_RESOLUTION_4X5 } : {}) },
              )),
            );
            imagesReceived = true;
            spentUsd = isDemoMode ? 0 : getTotalCost(imageModel, variations);
            logGen({ generationId: infographicId, event: 'gen:image:ok', imageModel: effectiveModel, variations: imageUrls.length, orientation, durationMs: elapsed(t3) });
          } else if (isIllustrative) {
            // ────────────────────────────────────────────────────────────────
            // ILLUSTRATIVE PATH — US-EDIT-067 (ADR-007 §3, hard line 3)
            // The agent chose to generate an image of the listing. Text-free
            // prompt from their answers and the Listing's safe specs; never
            // price, area, address, locality, contact or names. V4 skips the
            // magic-prompt conversion (it adds layout text) and uses the V3
            // text endpoint with magic prompt OFF, as the V4 fallback does.
            // ────────────────────────────────────────────────────────────────
            const illustrativePrompts = Array.from({ length: variations }, (_, i) => buildIllustrativePropertyPrompt(propertyData, i));
            const illustrativeStyle = { ...illustrativeStyleOptions(propertyData), ...(propertyData.shape === '4x5' ? { resolution: IDEOGRAM_V3_RESOLUTION_4X5 } : {}) };
            logGen({ generationId: infographicId, event: 'gen:prompt:illustrative:ok', promptChars: illustrativePrompts[0].length });
            progressGateway?.emitProgress(infographicId, {
              status: 'processing',
              step: 3,
              stepLabel: `Generating ${variations} image${variations > 1 ? 's' : ''}...`,
            });
            const effectiveModel = isV4 ? 'ideogram-3' : imageModel;
            const t3 = Date.now();
            logGen({ generationId: infographicId, event: 'gen:image:start', imageModel: effectiveModel, variations, orientation, mode: 'illustrative' });
            imageUrls = await settleImages(
              illustrativePrompts.map((illustrativePrompt) =>
                // US-EDIT-067 AC10 — realistic style + negative prompt against lettering (not the DESIGN default).
                this.ideogramService.generateImage(illustrativePrompt, effectiveModel, orientation, infographicId, undefined, illustrativeStyle),
              ),
            );
            imagesReceived = true;
            spentUsd = isDemoMode ? 0 : getTotalCost(imageModel, variations);
            logGen({ generationId: infographicId, event: 'gen:image:ok', imageModel: effectiveModel, variations: imageUrls.length, orientation, durationMs: elapsed(t3) });
          } else if (photoReference) {
            // ────────────────────────────────────────────────────────────────
            // PHOTO PATH — V4 Remix with source image (US-AI-031)
            //
            // STEP 3 (magic-prompt) is skipped entirely: no Ideogram endpoint
            // accepts both json_prompt and an input image (SPIKE-031 §4).
            // Text correctness is NOT required here — US-AI-031b extracts
            // geometry via layerize-text and re-renders canonical values as
            // canvas slots we control. The model only has to produce good
            // composition and layout.
            //
            // AC2 — clean-typography instruction: gives the downstream
            // layerize-text call the best detection surface. Curved or
            // decorative type degrades layer extraction.
            //
            // Cost: remix is priced at generate tier (see ai-models.config.ts
            // REMIX_COST comment) — this branch is cost-neutral vs. today.
            // ────────────────────────────────────────────────────────────────

            // ── US-AI-051: text-free variant for the real-photo path ────────
            // US-EDIT-009 dropped the `renderMode === 'editable'` conjunct that
            // used to gate this. The toggle was never the reason for the
            // text-free prompt — it was only the signal that happened to carry
            // it. The real condition is that this is the user's own listing
            // photograph, which we should not bake a headline and price onto
            // whether or not they once picked "Editable" from a menu.
            //
            // US-AI-051's own guard is kept verbatim: photoReference must be a
            // non-empty string. An empty-string photo falls through to the
            // composed imagePrompt, as it always has.
            // US-EDIT-011 — the condition now lives in resolveAiComposition() so
            // that this prompt choice and the `composition` persisted on the row at
            // creation can never disagree. Behaviour here is unchanged.
            let photoPrompts: string[] | null = null;
            const useTextFree = resolveAiComposition(photoReference) === 'background';
            if (useTextFree) {
              try {
                // One light per option. No style preset: it asks for typography and a new colour palette.
                photoPrompts = Array.from({ length: variations }, (_, i) => buildTextFreeImagePrompt(propertyData, headline, i));
                logGen({ generationId: infographicId, event: 'gen:prompt:textfree:ok' });
              } catch (tfErr: any) {
                // AC6 — builder failure is non-fatal; fall back to the existing
                // composed (text-baked) prompt. imagePrompt was already built above.
                logGen(
                  { generationId: infographicId, event: 'gen:prompt:textfree:fallback', ...errorLogFields(tfErr) },
                  'warn',
                );
                // photoPrompts stays null: the composed variant is used
              }
            }

            const cleanTypographyInstruction =
              '\n\nTypography: use clean, straight, standard sans-serif type at high contrast. ' +
              'Avoid curved, decorative or graphic-embedded text — downstream text-detection ' +
              'degrades on those styles.';
            // Only the composed prompt prints text, so only it describes type.
            const remixPrompts = photoPrompts ?? Array.from({ length: variations }, () => imagePrompt + cleanTypographyInstruction);

            // US-EDIT-075: one switch read per run, so every option uses — and is billed as — the same remix model.
            const remixModel = resolvePhotoRemixModel();
            if (remixModel === 'ideogram-4-6') billedModel = PHOTO_REMIX_4_6_MODEL_KEY;

            const t3 = Date.now();
            logGen({ generationId: infographicId, event: 'gen:image:start', imageModel: billedModel, variations, orientation, mode: 'photo-remix' });

            const remixPromises = remixPrompts.map((remixPrompt) =>
              this.ideogramService.composeWithSourceImage(
                // The result has the photo's shape, so the photo is cropped to the canvas first.
                remixPrompt, photoReference, imageModel, propertyData.shape === '4x5' ? '4x5' : orientation, infographicId, remixModel,
              ),
            );
            imageUrls = await settleImages(remixPromises);
            imagesReceived = true;
            spentUsd = isDemoMode ? 0 : getTotalCost(billedModel, variations);
            logGen({ generationId: infographicId, event: 'gen:image:ok', imageModel: billedModel, variations: imageUrls.length, orientation, durationMs: elapsed(t3) });
          } else {
            // ────────────────────────────────────────────────────────────────
            // NO-PHOTO PATH — existing V4 json_prompt pipeline (AC3: byte-identical)
            // Do NOT refactor this branch while in the file.
            // ────────────────────────────────────────────────────────────────

            // STEP 3 (V4 only) — Convert text prompt → art-directed json_prompt
            //   3a. 💰 AI CALL: Ideogram magic-prompt-v4 (1 call, shared by all
            //       variations). Returns layout scaffolding + typography + exact
            //       colors — the structure V4 was trained on. Hand-built JSON
            //       causes garbled filler panels (see experiment 2026-07-03).
            //   3b. Verify/repair (FREE): confirm our exact strings survived
            //       conversion; conservatively fix only what drifted.
            //   Fallback: conversion failure → V3 text path (proven quality)
            //   instead of failing the generation.
            let v4JsonPrompt: Record<string, any> | null = null;
            if (isV4) {
              try {
                // BL-46 — tell the converter to use only our text; the strip below
                // is the safety net for anything it still invents.
                const converted = await this.ideogramService.convertTextPromptToV4Json(
                  buildMagicPromptInput(imagePrompt), orientation, infographicId,
                );
                const expectedTexts = buildExpectedTexts(propertyData, headline);
                // BL-46 — drop copy the converter invented (agency names, phone
                // numbers, websites, specs we never supplied) BEFORE repair, so a
                // real fact it merged with invented words is re-added cleanly.
                const { jsonPrompt: stripped, removed } = stripInventedTextElements(converted, expectedTexts);
                if (removed.length > 0) {
                  // A count only: the removed strings are copy from the image prompt and can carry listing words.
                  logGen({ generationId: infographicId, event: 'v4:jsonprompt:invented-text-removed', removedCount: removed.length }, 'warn');
                }
                const { jsonPrompt, repairs } = verifyAndRepairV4JsonPrompt(stripped, expectedTexts);
                if (repairs.length > 0) {
                  logGen({ generationId: infographicId, event: 'v4:jsonprompt:repaired', repairCount: repairs.length }, 'warn');
                }
                v4JsonPrompt = jsonPrompt;
              } catch (convErr: any) {
                logGen({ generationId: infographicId, event: 'v4:magicprompt:fallback-v3', ...errorLogFields(convErr) }, 'warn');
                // v4JsonPrompt stays null → V3 text path below
              }
            }

            progressGateway?.emitProgress(infographicId, {
              status: 'processing',
              step: 3,
              stepLabel: `Generating ${variations} image${variations > 1 ? 's' : ''}...`,
            });

            // STEP 4 — 💰 AI CALL(s): generate images (per-image cost × variations)
            //   V4:    same json_prompt for every variation — diffusion seeds
            //          differ per call, so photo/background vary while the
            //          verified layout and exact text stay intact.
            //   V2/V3: text prompt + per-variation style modifier, magic
            //          prompt OFF (prompt rendered verbatim).
            const t3 = Date.now();
            logGen({ generationId: infographicId, event: 'gen:image:start', imageModel, variations, orientation });

            const generationPromises = [];
            for (let i = 0; i < variations; i++) {
              if (v4JsonPrompt) {
                generationPromises.push(
                  this.ideogramService.generateImageV4(v4JsonPrompt, imageModel, orientation, infographicId),
                );
              } else {
                // V2/V3 — or V4 whose magic-prompt conversion failed (falls back
                // to the proven V3 endpoint via generateImage's model routing)
                const effectiveModel = isV4 ? 'ideogram-3' : imageModel;
                const variationPrompt = variations > 1
                  ? `${imagePrompt}\n- Variation style: ${getVariationModifier(i)}`
                  : imagePrompt;
                generationPromises.push(
                  this.ideogramService.generateImage(variationPrompt, effectiveModel, orientation, infographicId, photoReference),
                );
              }
            }

            imageUrls = await settleImages(generationPromises);
            imagesReceived = true;
            spentUsd = isDemoMode ? 0 : getTotalCost(imageModel, variations);
            logGen({ generationId: infographicId, event: 'gen:image:ok', imageModel, variations: imageUrls.length, orientation, durationMs: elapsed(t3) });
          }

          progressGateway?.emitProgress(infographicId, {
            status: 'processing',
            step: 4,
            stepLabel: 'Processing images...',
          });
        } catch (err: any) {
          logGen({ generationId: infographicId, event: 'gen:image:error', imageModel, durationMs: elapsed(t2), ...errorLogFields(err) }, 'error');
          // Photo-unreadable HttpException carries a user-visible actionable message — preserve it (AC4).
          // All other errors get the generic user-facing text.
          if (err instanceof HttpException) {
            const response = err.getResponse();
            const userMessage = typeof response === 'string' ? response : err.message;
            progressGateway?.emitProgress(infographicId, { status: 'failed', errorMessage: userMessage });
            throw err;
          }
          progressGateway?.emitProgress(infographicId, { status: 'failed', errorMessage: 'Image generation failed — please try again.' });
          throw new Error(`Image generation failed: ${err?.message || 'Unknown error'}`);
        }
      }

      // ── US-INFRA-002 — re-host every provider image in R2 before anything is persisted ──
      //
      // Runs after the provider calls return and BEFORE the DB write, so the row never contains a
      // provider URL we intended to replace. `Promise.all` is safe here only because
      // uploadAndFallback never rejects — see its doc comment. Each variation resolves
      // independently to either an owned URL or its original provider URL (AC7).
      const uploaded = await Promise.all(
        imageUrls.map((url, i) =>
          this.uploadAndFallback(url, `infographics/${infographicId}/image-v${i}.jpg`, infographicId),
        ),
      );
      imageUrls = uploaded.map((u) => u.url);
      // Keys that made it into R2. Only needed if the DB write below fails — an object no row
      // references is only reclaimable if its key was recorded somewhere (AC6).
      const uploadedKeys = uploaded.map((u) => u.uploadedKey).filter((k): k is string => k !== null);

      // US-EDIT-073 AC6: a copy that failed is tried again in the background; the run itself doesn't wait for it.
      const imagesUnsaved = !isDemoMode && !!this.storageService?.isConfigured() && uploaded.some((u) => u.uploadedKey === null);

      const imageUrl = imageUrls[0] || '';
      // costUsd applies to both photo-remix and no-photo paths: remix is priced at
      // generate tier (SPIKE-031 §5, https://ideogram.ai/api-pricing/), so the same
      // getTotalCost() formula applies. CLAUDE.md metering: creditsUsed=1 regardless
      // of path; costUsd is true provider spend, never zeroed.
      const costUsd = isDemoMode ? 0 : getTotalCost(billedModel, variations);

      // Step 3 — Persist to DB
      progressGateway?.emitProgress(infographicId, { status: 'processing', step: 5, stepLabel: 'Finalizing...' });

      // The options are saved in the same write as the image, so no reader sees one without the others.
      // A regenerated run starts from the old run's data; which of those images were saved doesn't apply to this one.
      const { imagesUnsaved: _unsaved, savedImages: _saved, ...runData } = propertyData;
      const updatedPropertyData = {
        ...runData,
        ...(imagesUnsaved ? { imagesUnsaved: true } : {}),
        variations: imageUrls.map((url, index) => ({
          id: `${infographicId}_var_${index + 1}`,
          imageUrl: url,
          title: `Variation ${index + 1}`,
          ...(designOptionName(propertyData, index, !!photoReference) ? { optionName: designOptionName(propertyData, index, !!photoReference) } : {}),
          description: this.getVariationDescription(index, style),
        })),
        // US-EDIT-018 AC4 — a poster's text is pixels; record what it printed so
        // the editor can show the same values in its fields after placement.
        // A photo background prints no listing text, so it records nothing.
        ...(propertyData.composition === 'poster'
          ? { printedListing: buildPrintedListing(propertyData, headline) }
          : {}),
      };
      const design = { imageUrl, propertyData: updatedPropertyData as any };
      const tDb = Date.now();
      try {
        await this.prisma.infographic.update({ where: { id: infographicId }, data: design });
        logGen({ generationId: infographicId, event: 'gen:db:ok', durationMs: elapsed(tDb) });
      } catch (updateErr: any) {
        logGen({ generationId: infographicId, event: 'gen:db:error', durationMs: elapsed(tDb), ...errorLogFields(updateErr) }, 'error');
        if (updateErr?.message?.includes('connection') || updateErr?.code === 'P1011') {
          logGen({ generationId: infographicId, event: 'gen:db:retry' }, 'warn');
          await new Promise(resolve => setTimeout(resolve, 500));
          try {
            await this.prisma.infographic.update({ where: { id: infographicId }, data: design });
            logGen({ generationId: infographicId, event: 'gen:db:retry:ok' });
          } catch (retryErr: any) {
            logGen({ generationId: infographicId, event: 'gen:db:retry:error', ...errorLogFields(retryErr) }, 'error');
            // AC6 — the upload succeeded and the row that would have referenced it never landed.
            // Nothing else will ever look for these objects, so record the keys: an orphan costs
            // $0.015/GB-month, an *unfindable* orphan means no reclaim job can ever run safely.
            // Deliberately not deleted here — StorageService has no delete(), by design.
            this.reportOrphans(uploadedKeys, infographicId);
            throw new Error(`Database update failed after retry: ${retryErr?.message}`);
          }
        } else {
          // Same orphan case as the retry branch above — a non-connection failure loses the row
          // just as completely, so AC6 applies to both exits, not only the retried one.
          this.reportOrphans(uploadedKeys, infographicId);
          throw new Error(`Database update failed: ${updateErr?.message}`);
        }
      }

      await this.recordProviderSpend(infographicId, billedModel, costUsd, 1);
      // US-PAY-118: one terminal ledger row per generation; the earlier spend receipt does not charge credits.
      await this.recordGenerationUsage(infographicId, propertyData, usageAction, {
        outcome: 'ok', providerCalled: !isDemoMode, costUsd, imageModel: billedModel, latencyMs: elapsed(t0),
      });

      // Last of all: the run is announced only once its images, all its options and its charge can be read. A client
      // polls status and reads the variations straight after `completed` (TC-EDIT-051-07 photo path, 2026-12-19).
      await this.markCompleted(infographicId);
      if (imagesUnsaved) this.imageRescue?.schedule(infographicId);

      logGen({
        generationId: infographicId,
        event: 'gen:complete',
        textModel,
        imageModel: billedModel,
        variations: imageUrls.length,
        orientation,
        costUsd,
        isDemoMode,
        totalDurationMs: elapsed(t0),
      });
    } catch (error: any) {
      logGen({ generationId: infographicId, event: 'gen:failed', ...errorLogFields(error), totalDurationMs: elapsed(t0) }, 'error');
      // US-PAY-118 AC5: a failure after the provider returned images records what was spent; one before records nothing spent.
      await this.recordGenerationUsage(infographicId, propertyData, usageAction, {
        outcome: 'failed', providerCalled: imagesReceived && !isDemoMode, costUsd: spentUsd, imageModel: billedModel, latencyMs: elapsed(t0),
      });
      throw error;
    }
  }

  /**
   * Marks a saved and charged run `completed`, with one retry. If it still can't be written the run ends as failed, so
   * its charge is given back (US-PAY-127: credits are charged only for a design the user actually got).
   */
  private async markCompleted(infographicId: string): Promise<void> {
    const write = () => this.prisma.infographic.update({ where: { id: infographicId }, data: { status: 'completed' } });
    try {
      await write();
    } catch {
      logGen({ generationId: infographicId, event: 'gen:complete:retry' }, 'warn');
      await new Promise(resolve => setTimeout(resolve, 500));
      try {
        await write();
      } catch (err: any) {
        const owner = await this.prisma.infographic.findUnique({ where: { id: infographicId }, select: { organizationId: true } }).catch(() => null);
        const refunded = await this.credits.refund(owner?.organizationId, infographicId);
        logGen({ generationId: infographicId, event: 'gen:complete:error', refunded: refunded && !!owner, ...errorLogFields(err) }, 'error');
        throw new Error('Database update failed while completing the generation');
      }
    }
  }

  /**
   * US-PAY-118 (ADR-006): the ledger row for one generation. Never throws — metering must not fail a generation whose
   * provider fee is already spent. Ids, model, amounts and outcome only; never the prompt or listing facts.
   */
  private async recordGenerationUsage(
    infographicId: string,
    propertyData: any,
    action: GenerationUsageAction,
    run: { outcome: 'ok' | 'failed'; providerCalled: boolean; costUsd: number; imageModel: string; latencyMs: number },
  ): Promise<void> {
    try {
      const owner = await this.prisma.infographic.findUnique({ where: { id: infographicId }, select: { userId: true, organizationId: true } });
      if (!owner?.userId) return;
      const tier = propertyData?.qualityTier;
      // US-PAY-128: AI design and regenerate are priced by tier (Standard 10 · HD 20 · Ultra 40).
      // US-EDIT-063 AC1: a backdrop is priced `background-image` (Standard only).
      const credits = generationCredits(action, tier);
      await this.ledger.record({
        userId: owner.userId,
        organizationId: owner.organizationId ?? null,
        source: 'generation',
        actionId: action,
        tier: tier === 'standard' || tier === 'hd' || tier === 'ultra' ? tier : null,
        provider: 'ideogram',
        model: run.imageModel,
        outcome: run.outcome,
        providerCalled: run.providerCalled,
        credits,
        providerCostUsd: run.costUsd,
        latencyMs: run.latencyMs,
        infographicId,
        idempotencyKey: infographicId,
      });
      // US-PAY-127: credits are charged only for a design the user actually got; a failed run is never charged.
      if (run.outcome === 'ok') {
        await this.credits.charge({
          organizationId: owner.organizationId, userId: owner.userId, credits, actionId: action,
          tier: tier ?? null, idempotencyKey: infographicId,
          ledger: { userId: owner.userId, source: 'generation', idempotencyKey: infographicId },
        });
        // US-PAY-128 AC4: a design made on a trial uses the trial only once it exists.
        if (propertyData?.creditTrial) await this.credits.recordTrial(owner.organizationId, owner.userId, tier, infographicId);
      }
    } catch (err: any) {
      logGen({ generationId: infographicId, event: 'gen:ledger:error', ...errorLogFields(err) }, 'warn');
    }
  }

  /**
   * Compose a `ComposedDesign` for the edit path — LAZY, never called during generate (AC2).
   *
   * Flow:
   *   1. Call LayerExtractionService to get text-erased background + detected geometry.
   *   2. If provider fails (returns null) → return the original flat image as a usable
   *      flat design with no overlay elements (AC6). creditsUsed stays at 1.
   *   3. Otherwise → bind detected blocks to canonical listing fields via mapBlocksToFields()
   *      and emit a ComposedDesign with measured/fallback elements (AC3, AC4, AC5, AC8).
   *   4. Increment costUsd on the existing UsageRecord (metering wrinkle — STORY.md §Metering).
   *      creditsUsed is NOT changed: it was set at generate time and counts generations, not
   *      edit actions. Per CLAUDE.md, costUsd is true provider spend and must never be zeroed.
   *
   * The no-photo path (generateInfographic without photoReference) is untouched — this method
   * is only invoked from GenerationsService.getComposedDesign() on user click (AC7 preserved).
   *
   * @param options.chargeCredit  US-LAUNCH-015 AC3 — true when GenerationsService has determined
   *   this is an "extra" distinct compose on a paid tier (the gate/limit check already ran there,
   *   before this call, so a blocked request never reaches here). When true and the compose
   *   actually succeeds (not degraded, not a cache hit — those paths never reach the metering
   *   block below), increments creditsUsed by 1 alongside the existing costUsd increment, in the
   *   same write. Ignored on the degraded path — no distinct compose happened, nothing to charge.
   */
  async composeDesignForEdit(
    imageUrl: string,
    propertyData: any,
    infographicId: string,
    options?: { chargeCredit?: boolean },
  ): Promise<ComposedDesign> {
    const t0 = Date.now();
    logGen({ generationId: infographicId, event: 'edit:extract:start', imageHost: imageHost(imageUrl) });

    // ── Cache check (AC1, AC2, AC3, AC6) ────────────────────────────────────
    // Fetch composedDesigns from DB. This is a single extra read that saves the
    // $0.09 layerize call and the 40–70 s wait on every re-compose of a variation
    // the user has already opened. Key is the stable base URL (exp/sig stripped).
    const cacheKey = composeCacheKey(imageUrl);
    const record = await this.prisma.infographic.findUnique({
      where: { id: infographicId },
      select: { composedDesigns: true, userId: true, organizationId: true },
    });
    const cachedDesigns = (record?.composedDesigns as unknown as Record<string, ComposedDesign> | null) ?? {};
    if (cacheKey in cachedDesigns) {
      logGen({
        generationId: infographicId,
        event: 'edit:compose:cache-hit',
        durationMs: elapsed(t0),
      });
      return cachedDesigns[cacheKey];
    }

    // Build canonical values from the application's own listing record (AC8).
    // headline may be absent if the user did not supply one and the LLM value was
    // not persisted — in that case the headline block will fall through to role/fallback.
    const headline = (propertyData.headline as string | undefined) ?? '';
    const expectedTexts = buildExpectedTexts(propertyData, headline);
    const canonical: Record<ListingField, string> = {
      headline: '', address: '', price: '', stats: '', agentName: '', brokerage: '',
    };
    for (const { key, value } of expectedTexts) {
      canonical[key as ListingField] = value;
    }

    // ── Extraction (lazy, on edit only — AC2) ───────────────────────────────
    const extractionResult = await this.layerExtractionService.extractTextGeometry(
      imageUrl,
      infographicId,
    );

    // US-PAY-118 AC4: one ledger row per layerize call. A success is keyed on the variation (the cache stops a second
    // paid call); a failed call is its own attempt, so a retry is recorded again. Cost only when a result came back.
    // US-PAY-127 AC3: the first editable version of a design costs `make-editable`, each further one `extra-editable`;
    // a cached version returned above is never charged again.
    const editableAction = options?.chargeCredit ? 'extra-editable' : 'make-editable';
    const successKey = `${infographicId}:${cacheKey}`;
    const recordMakeEditable = (ok: boolean) => record?.userId
      ? this.ledger.record({
        userId: record.userId,
        organizationId: record.organizationId ?? null,
        designId: infographicId,
        source: 'make-editable',
        actionId: 'make-editable',
        provider: 'ideogram',
        model: 'layerize-text',
        outcome: ok ? 'ok' : 'failed',
        providerCalled: true,
        credits: CREDIT_COSTS[editableAction],
        providerCostUsd: ok ? LAYERIZE_COST_PER_IMAGE : 0,
        latencyMs: elapsed(t0),
        infographicId,
        idempotencyKey: ok ? successKey : `${successKey}:failed:${t0}`,
      }).then(() => ok
        ? this.credits.charge({
          organizationId: record.organizationId, userId: record.userId, credits: CREDIT_COSTS[editableAction],
          actionId: editableAction, idempotencyKey: successKey,
          ledger: { userId: record.userId, source: 'make-editable', idempotencyKey: successKey },
        }).then(() => undefined)
        : undefined)
      : Promise.resolve();

    if (!extractionResult) {
      await recordMakeEditable(false);
      // Provider failed — degrade to usable flat design (AC6).
      // Background retains baked-in text; no overlay elements are emitted.
      logGen({ generationId: infographicId, event: 'edit:extract:degraded', durationMs: elapsed(t0) }, 'warn');
      return {
        backgroundUrl: imageUrl,
        elements: [],
        extraction: { attempted: true, blocksDetected: 0, matched: 0 },
        // Still return the listing values: the client can compose a layout from
        // them even though extraction found nothing. This is the common case —
        // extraction has nothing to find when the background carries no text.
        canonicalValues: canonical,
      };
    }

    const { backgroundUrl: providerBackgroundUrl, blocks } = extractionResult;
    await recordMakeEditable(true);

    // US-INFRA-002 AC3/AC5 — the erased-text background is a provider URL like any other, and it
    // is the asset the editor renders on every open. Re-host it before the cache write, so the
    // cached ComposedDesign never stores a URL that will rot.
    //
    // The key is derived from composeCacheKey(imageUrl), not from the background URL itself:
    // provider URLs carry rotating signatures, so keying off one would upload the same image
    // again under a new key every time the signature changed.
    const { url: backgroundUrl } = await this.uploadAndFallback(
      providerBackgroundUrl,
      `infographics/${infographicId}/bg-${composeCacheKey(imageUrl).replace(/[^a-z0-9]/gi, '-').slice(-24)}.jpg`,
      infographicId,
    );

    // ── Bind blocks to canonical fields (pure mapper — AC3, AC4, AC5, AC8) ──
    const elements = mapBlocksToFields(blocks, canonical);
    const matched = elements.filter(e => e.slot !== null && e.placement === 'measured').length;

    logGen({
      generationId: infographicId,
      event: 'edit:extract:mapped',
      blocksDetected: blocks.length,
      matched,
      fallback: elements.filter(e => e.placement === 'fallback').length,
      durationMs: elapsed(t0),
    });

    // ── Metering wrinkle (STORY.md §Metering, CLAUDE.md) ────────────────────
    // A lazy extraction call adds real provider spend ($0.09) to a generation record
    // that was already written and billed at generate time. Increment costUsd on the
    // existing UsageRecord; creditsUsed only moves when US-LAUNCH-015's chargeCredit
    // flag says this is an extra distinct compose on a paid tier — otherwise it stays
    // at 1 from generate time, same as before that story.
    // Non-fatal if the update fails — the design is still usable.
    try {
      const chargeCredit = options?.chargeCredit ?? false;
      await this.prisma.usageRecord.update({
        where: { infographicId },
        data: {
          costUsd: { increment: LAYERIZE_COST_PER_IMAGE },
          ...(chargeCredit ? { creditsUsed: { increment: 1 } } : {}),
        },
      });
      logGen({
        generationId: infographicId,
        event: 'edit:metering:ok',
        costIncrement: LAYERIZE_COST_PER_IMAGE,
        ...(chargeCredit ? { creditIncrement: 1 } : {}),
      });
    } catch (meteringErr: any) {
      logGen(
        { generationId: infographicId, event: 'edit:metering:error', ...errorLogFields(meteringErr) },
        'warn',
      );
    }

    // ── Cache write (AC4, AC5, AC7) ─────────────────────────────────────────
    // Persist the freshly-extracted result so subsequent compose calls for the same
    // variation hit the cache instead of paying $0.09 again. The degraded path
    // (extractionResult null) already returned above — we never reach this point
    // on a failed extraction, so the null case is structurally excluded (AC5).
    //
    // Non-fatal: if the Prisma update fails the caller still receives the freshly
    // extracted design. The next request will re-extract and retry the write (AC7).
    const result: ComposedDesign = {
      backgroundUrl,
      elements,
      extraction: { attempted: true, blocksDetected: blocks.length, matched },
      canonicalValues: canonical,
    };
    try {
      const existingCache = (record?.composedDesigns as unknown as Record<string, ComposedDesign> | null) ?? {};
      await this.prisma.infographic.update({
        where: { id: infographicId },
        data: { composedDesigns: { ...existingCache, [cacheKey]: result } as any },
      });
    } catch (cacheWriteErr: any) {
      logGen(
        { generationId: infographicId, event: 'edit:compose:cache-write:error', ...errorLogFields(cacheWriteErr) },
        'warn',
      );
    }

    return result;
  }

  private getVariationDescription(index: number, style?: string): string {
    const descriptions = [
      'Classic layout with traditional styling',
      'Modern design with contemporary elements',
      'Bold layout with vibrant colors',
    ];
    return descriptions[index % descriptions.length];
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

  private generateDemoImageUrl(propertyData: any, variationIndex: number = 0): string {
    // Different Unsplash images for variations
    const demoImages = [
      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800&h=1000&fit=crop&q=80',
      'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=800&h=1000&fit=crop&q=80',
      'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?w=800&h=1000&fit=crop&q=80',
    ];
    return demoImages[variationIndex % demoImages.length];
  }
}
