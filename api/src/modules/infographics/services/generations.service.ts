import { Injectable, Inject, NotFoundException, BadRequestException, ForbiddenException, HttpException, forwardRef, Optional } from '@nestjs/common';
import { aiImagePolicyFor, DECEPTION_REFUSAL, isDeceptiveImageRequest } from '@shared/ai-image-policy';
import { LISTING_COUNTRY_LABELS, type ListingRecord } from '@shared/listingWorkflow';
import { listingHasFeature, matchPropertyFeatures, removeUnlistedFeatures } from '@shared/property-features';
import { PrismaService } from '../../../common/services/prisma.service';
import { PromptExtractorService } from './prompt-extractor.service';
import { InfographicsService } from './infographics.service';
import { AiOrchestrator } from '../../ai-generation/services/ai-orchestrator.service';
import { TemplatesService } from '../../templates/services/templates.service';
import { UsageAlertService } from './usage-alert.service';
import { UsageLimitService, EditableRequiresUpgradeException } from './usage-limit.service';
import { composeCacheKey, photoOrChoiceRequired, isIllustrativePropertyRun } from '../../ai-generation/services/ai-orchestrator.service';
import { sanitizeIllustrativeText, type IllustrativePropertyRequest } from '../../ai-generation/services/infographic-prompt.builder';
import { AiImageAuditService } from '../../ai-image-audit/ai-image-audit.service';
import { AiComposition, resolveAiComposition } from '../../ai-generation/types/ai-composition.types';
import { GenerationProgressGateway } from '../gateways/generation-progress.gateway';
import { BackdropRequestDto, GenerateFromChatDto, IllustrativePropertyDto } from '../dto/generate-from-chat.dto';
import { StorageService } from '../../storage/services/storage.service';
import { photoSubjectOf } from '../../ai-generation/services/design-scene';
import { backdropSceneOf } from '../../ai-generation/services/backdrop-scene';
import { firstListingPhoto, stageListingPhoto } from './backdrop-photo';
import { availableQualityTiers, DEFAULT_QUALITY_TIER, isQualityTier, type QualityTier } from '@shared/quality';
import { modelForTier } from '../../../config/quality-tiers.config';
import { CreditsService } from '../../usage/credits.service';
import { CREDIT_COSTS, creditsFor } from '@shared/credits';
import { ComposedDesign } from '../../ai-generation/types/composed-design.types';
import { errorLogFields } from '../../../common/utils/log-privacy';

export interface GenerationStatus {
  id: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  /** US-EDIT-062 AC4 — the last progress the run reached; absent on rows created before it was recorded. */
  step?: number;
  stepLabel?: string;
  progress?: number;
  currentStep?: string;
  errorMessage?: string;
}

/** The steps a run reports (0 start … 5 finalising). */
const PROGRESS_LAST_STEP = 5;

type ProgressPayload = { status?: string; step?: number; stepLabel?: string; progress?: number; errorMessage?: string };
type ProgressSink = { emitProgress(generationId: string, payload: ProgressPayload): void };

/** US-EDIT-062 AC4 — the stored progress for a step: `progress` as sent, else derived from the step, clamped 0–100. */
export function storedProgress(payload: ProgressPayload): { step: number; stepLabel: string; progress: number } | null {
  if (typeof payload?.step !== 'number' || typeof payload.stepLabel !== 'string') return null;
  const raw = typeof payload.progress === 'number' ? payload.progress : (payload.step / PROGRESS_LAST_STEP) * 100;
  return { step: payload.step, stepLabel: payload.stepLabel, progress: Math.max(0, Math.min(100, Math.round(raw))) };
}

export interface ResultVariation {
  id: string;
  imageUrl: string;
  title: string;
  description: string;
  /** What makes this option different ("Blue dusk"), when the run gives its options names. */
  optionName?: string;
}

/** US-EDIT-067 — the Property columns an illustrative-property run reads. */
const ILLUSTRATIVE_PROPERTY_SELECT = {
  id: true, record: true, name: true, address: true, type: true, headline: true, price: true, transaction: true,
  rentalPeriod: true, beds: true, baths: true, sqft: true, features: true,
} as const;
type IllustrativeSource = {
  id: string; record: unknown; name: string; address: string; type: string; headline: string; price: string;
  transaction: string | null; rentalPeriod: string | null; beds: number; baths: number; sqft: string; features: string[];
};

/** The Listing as the property's saved record has it, falling back to the legacy columns. */
function listingOf(row: IllustrativeSource) {
  const record = row.record && typeof row.record === 'object' ? (row.record as ListingRecord) : null;
  const p = record?.property;
  const num = (value: unknown, fallback: number) => (Number.isFinite(Number(value)) && value !== '' ? Number(value) : fallback);
  return {
    name: p?.name ?? row.name ?? '',
    headline: p?.headline ?? row.headline ?? '',
    address: p?.address ?? row.address ?? '',
    price: row.price ?? '',
    transaction: (p?.transaction ?? row.transaction) === 'rent' ? 'for_rent' : 'for_sale',
    rentalPeriod: p?.rentalPeriod ?? row.rentalPeriod ?? undefined,
    beds: num(p?.beds, row.beds ?? 0),
    baths: num(p?.baths, row.baths ?? 0),
    sqft: p?.area ?? row.sqft ?? '',
    features: Array.isArray(p?.features) ? p!.features.filter((f): f is string => typeof f === 'string') : (row.features ?? []),
    agent: record?.agent,
    brandName: record?.brand?.name ?? '',
  };
}

@Injectable()
export class GenerationsService {
  constructor(
    @Inject(PromptExtractorService) private extractorService: PromptExtractorService,
    @Inject(InfographicsService) private infographicsService: InfographicsService,
    @Inject(AiOrchestrator) private aiOrchestrator: AiOrchestrator,
    @Inject(TemplatesService) private templatesService: TemplatesService,
    @Inject(UsageAlertService) private usageAlertService: UsageAlertService,
    @Inject(UsageLimitService) private usageLimitService: UsageLimitService,
    @Inject(forwardRef(() => GenerationProgressGateway)) private progressGateway: GenerationProgressGateway,
    @Inject(PrismaService) private prisma: PrismaService,
    // US-PAY-126: optional so the specs that build this service positionally keep working; the app injects the
    // global UsageModule instance (one in-flight reservation map for the whole API).
    @Optional() @Inject(CreditsService) private credits: CreditsService = new CreditsService(),
    // US-EDIT-067: optional for the same reason; the app injects the global AiImageAuditModule instance.
    @Optional() @Inject(AiImageAuditService) private audits: AiImageAuditService = new AiImageAuditService(),
    // US-EDIT-062: where a backdrop's listing photo is read from and staged to (the global StorageModule instance).
    @Optional() @Inject(StorageService) private storage: StorageService | null = null,
  ) {}

  /**
   * US-EDIT-062 AC1/AC5 — the Property a backdrop is made for, scoped to the caller's organization (404 otherwise,
   * before credits and before any row is written). The facts that can identify it are read only to clean the mood and
   * never reach the prompt (AC2). With a mood, `scene` holds the home type, country and visible features as fixed words
   * (owner decision 2026-12-20), and the photo is not used. A feature the Listing doesn't have is left out of the mood
   * unless the agent was asked and chose to keep it (ADR-007 §2a, owner decision 2026-12-19). Logs carry ids and counts only.
   */
  private async loadBackdropProperty(input: BackdropRequestDto, organizationId: string) {
    const row = await this.prisma.property.findFirst({
      where: { id: input.propertyId, organizationId },
      select: { ...ILLUSTRATIVE_PROPERTY_SELECT, photoRefs: true },
    }) as (IllustrativeSource & { photoRefs: string[] | null }) | null;
    if (!row) throw new NotFoundException('Property not found');
    const listing = listingOf(row);
    const typed = (input.mood ?? '').trim();
    const accepted = input.acceptedFeatures ?? [];
    const { note: withoutUnlisted, leftOut } = removeUnlistedFeatures(typed, [...listing.features, ...accepted]);
    const added = matchPropertyFeatures(withoutUnlisted).filter((feature) => !listingHasFeature(listing.features, feature));
    const mood = sanitizeIllustrativeText(withoutUnlisted, {
      address: listing.address, name: listing.name, headline: listing.headline, brandName: listing.brandName,
      agent: { name: listing.agent?.name, brokerage: listing.agent?.agency, email: listing.agent?.email },
    });
    console.log(`🧭 [GenerationsService] backdrop property=${row.id} moodChars=${typed.length} leftOut=${leftOut.length} added=${added.length}`);
    const photoSrc = firstListingPhoto(row);
    const property = (row.record as ListingRecord | null)?.property as { type?: unknown; country?: unknown } | undefined;
    let scene: ReturnType<typeof backdropSceneOf> = null;
    // A Listing without a photo keeps the decorative background: a missing photo is never filled silently (ADR-007 §3).
    if (mood && photoSrc) {
      const listed = typeof property?.country === 'string' ? property.country : null;
      const country = listed || (await this.prisma.organization.findUnique({ where: { id: organizationId }, select: { country: true } }))?.country;
      scene = backdropSceneOf({ type: typeof property?.type === 'string' ? property.type : row.type ?? '', country, features: listing.features });
    }
    return {
      propertyId: row.id,
      propertyType: row.type || 'residential',
      photoSrc: scene ? null : photoSrc,
      scene,
      mood,
      leftOutFeatures: leftOut,
      addedFeatures: added,
    };
  }

  /** US-EDIT-069 — the organization's market policy decides; the client only hides what this refuses. */
  private async assertMarketAllows(organizationId: string, feature: 'generatedPropertyImage' | 'restylePhoto'): Promise<void> {
    const org = await this.prisma.organization.findUnique({ where: { id: organizationId }, select: { country: true, region: true } });
    if (!aiImagePolicyFor(org?.country, org?.region)[feature]) {
      throw new ForbiddenException({ code: 'not_available_in_market', message: 'This isn’t available in your market.' });
    }
  }

  /**
   * US-EDIT-067 AC2/AC2a — loads the Listing for an illustrative-property run, scoped to the caller's organization
   * (404 otherwise), checks the chosen features against it (400 feature_not_in_listing) and removes from the note any
   * vocabulary feature it doesn't list. Never logs the note or listing facts.
   */
  private async loadIllustrativeSource(input: IllustrativePropertyDto, organizationId: string) {
    const row = await this.prisma.property.findFirst({
      where: { id: input.propertyId, organizationId },
      select: ILLUSTRATIVE_PROPERTY_SELECT,
    }) as IllustrativeSource | null;
    if (!row) throw new NotFoundException('Property not found');
    const listing = listingOf(row);
    const listed = new Set(listing.features.map((f) => f.trim().toLowerCase()));
    const chosen = input.answers.features ?? [];
    if (chosen.some((f) => !listed.has(String(f).trim().toLowerCase()))) {
      throw new BadRequestException({ code: 'feature_not_in_listing', message: 'Choose only features your Listing has.' });
    }
    const { note, leftOut } = removeUnlistedFeatures(input.note ?? '', listing.features);
    const { view, homeType, style, storeys, floor } = input.answers;
    const listedCountry = (row.record as ListingRecord | null)?.property?.country;
    const country = (listedCountry || (await this.prisma.organization.findUnique({ where: { id: organizationId }, select: { country: true } }))?.country)?.trim().toUpperCase();
    const request: IllustrativePropertyRequest = {
      propertyId: row.id,
      answers: {
        view, homeType, style,
        ...(typeof storeys === 'number' ? { storeys } : {}),
        ...(typeof floor === 'number' ? { floor } : {}),
        // The Listing's own spelling of each chosen feature.
        features: chosen.map((f) => listing.features.find((l) => l.trim().toLowerCase() === String(f).trim().toLowerCase()) ?? f),
      },
      ...(note ? { note } : {}),
      leftOutFeatures: leftOut,
      ...(country && country in LISTING_COUNTRY_LABELS ? { country } : {}),
    };
    console.log(`🧭 [GenerationsService] illustrative property=${row.id} features=${chosen.length} noteChars=${(input.note ?? '').length} leftOut=${leftOut.length}`);
    const agent = listing.agent;
    return {
      request,
      listing,
      extractedData: {
        propertyType: row.type || 'residential',
        listingType: listing.transaction,
        rentalPeriod: listing.rentalPeriod,
        address: listing.address,
        price: listing.price,
        beds: listing.beds,
        baths: listing.baths,
        sqft: listing.sqft,
        features: listing.features,
        headline: listing.headline,
        agent: agent ? { name: agent.name, brokerage: agent.agency, phone: agent.phone, email: agent.email } : undefined,
      },
    };
  }

  /**
   * US-EDIT-062 AC4 — the progress sink for one run: every emit still goes out on the socket, and the last step reached
   * is also saved on the row so `GET /:id/status` can return it. Writes run one after another (a late write never
   * overwrites a later step) and never fail the run. Labels are the fixed step texts — no provider or model names.
   */
  private progressFor(generationId: string): ProgressSink {
    let chain: Promise<unknown> = Promise.resolve();
    return {
      emitProgress: (id: string, payload: ProgressPayload) => {
        this.progressGateway.emitProgress(id, payload as any);
        const progress = storedProgress(payload);
        if (!progress || id !== generationId) return;
        chain = chain
          .then(() => this.prisma.infographic.update({ where: { id }, data: { progress } }))
          .catch((err: any) => console.warn(`⚠️ [GenerationsService] progress write failed generation=${id}`, errorLogFields(err)));
      },
    };
  }

  /** US-EDIT-062 AC3 — the generation one press of Generate a background started, if any. Scoped to the user. */
  private async findBackdropRun(userId: string, requestId: string): Promise<{ id: string; status: string } | null> {
    const row = await this.prisma.infographic.findFirst({ where: { userId, requestId }, select: { id: true, status: true } });
    if (row) console.log(`🔁 [GenerationsService] backdrop repeat generation=${row.id} status=${row.status}`);
    return row ?? null;
  }

  async generateFromChat(
    dto: GenerateFromChatDto,
    userId: string,
    organizationId: string | null,
  ): Promise<{ id: string; status: string; conversationId?: string }> {
    console.log(`🚀 [GenerationsService] Starting chat-based generation for user ${userId}`);

    // US-EDIT-067 AC4 (ADR-007 §3): never invent a house silently. A request with no listing photo and no choice to
    // generate an illustrative image is refused before any credit check or provider call.
    const illustrative = dto.illustrativeProperty;
    // US-EDIT-062: a backdrop is made from the listing's own photo (found by the server), or text-free without one.
    const backdrop = dto.backdrop;
    if (!illustrative && !dto.photoReference && !backdrop) throw photoOrChoiceRequired();
    // US-EDIT-062 AC5: `backdrop` is exclusive with `photoReference` (and with `illustrativeProperty`, below).
    if (backdrop && dto.photoReference) {
      throw new BadRequestException({ code: 'options_mutually_exclusive', message: 'Choose a listing photo or a backdrop, not both.' });
    }
    // AC1: the options are mutually exclusive (US-EDIT-062 adds `backdrop` to the same rule).
    if (illustrative && (dto.photoReference || backdrop)) {
      throw new BadRequestException({ code: 'options_mutually_exclusive', message: 'Choose a listing photo or an illustrative image, not both.' });
    }
    if (illustrative && illustrative.acknowledged !== true) {
      throw new BadRequestException({ code: 'acknowledgement_required', message: 'acknowledged must be true' });
    }
    // US-EDIT-069 (ADR-007 §4.4): a request to hide that the image is generated is refused before credits or providers.
    if ([dto.prompt, dto.headline, illustrative?.note, backdrop?.mood].some(isDeceptiveImageRequest)) {
      throw new BadRequestException({ code: 'refused', message: DECEPTION_REFUSAL });
    }

    // US-EDIT-062 AC3 (BL-63, backdrop path): a repeat of the same press returns the first generation — before the
    // quality, credit and provider steps, so it is never charged or started twice. The key is the user's own.
    if (backdrop) {
      const existing = await this.findBackdropRun(userId, backdrop.requestId);
      if (existing) return { id: existing.id, status: existing.status, conversationId: dto.conversationId };
    }

    // US-PAY-119 (ADR-006 rule 8): the tier decides the model and the number of options; any `model` or `variations`
    // the browser sends is ignored. Tiers that are not on yet are refused before any provider call or quota check.
    const qualityTier: QualityTier = dto.quality ?? DEFAULT_QUALITY_TIER;
    // US-EDIT-063 AC4: backdrops are Standard only in this milestone (HD backdrops are `hd-photo-action`, later).
    if (backdrop && qualityTier !== 'standard') {
      throw new BadRequestException({ code: 'quality_unavailable', message: 'Backdrops are available in Standard quality only.' });
    }
    if (!availableQualityTiers().includes(qualityTier)) {
      throw new BadRequestException({ code: 'quality_unavailable', message: 'This quality is not available yet.' });
    }
    const tierModel = modelForTier(qualityTier);

    // US-PAY-126: credits replace the monthly design count. Refused with 402 out_of_credits before any provider call;
    // the reservation is released when the background generation ends (US-PAY-127 charges it on success).
    const resolvedOrgId = await this.usageLimitService.resolveOrganizationIdForUser(userId);
    // US-EDIT-067 AC2: the Listing must be the caller's organization's (404 otherwise, nothing written), and every
    // chosen feature must be one it lists (400 feature_not_in_listing) — both before credits.
    // US-EDIT-069 (ADR-007 §4.7): a market that switches the feature off gets 403 before anything is loaded or reserved.
    if (illustrative) await this.assertMarketAllows(resolvedOrgId, 'generatedPropertyImage');
    const illustrativeSource = illustrative ? await this.loadIllustrativeSource(illustrative, resolvedOrgId) : null;
    // US-EDIT-062 AC5: the Property must be the caller's organization's — 404 before credits, nothing written.
    const backdropProperty = backdrop ? await this.loadBackdropProperty(backdrop, resolvedOrgId) : null;
    // US-PAY-128: the plan decides the tier (403 tier_not_in_plan, or a trial), and the tier decides the price.
    const access = await this.credits.assertTierAccess(resolvedOrgId, qualityTier);
    let spend: () => void;
    try {
      // US-EDIT-063 AC1: a backdrop is priced `background-image`; everything else is an AI design by tier (unchanged).
      spend = await this.credits.assertCanSpend(resolvedOrgId, backdrop ? CREDIT_COSTS['background-image'] : creditsFor('ai-design', qualityTier));
    } catch (err) {
      access.release();
      throw err;
    }
    const release = () => { spend(); access.release(); };

    try {
      let extractedData;
      // US-EDIT-062 AC1: the listing photo, staged server-side as an uploaded-photo reference; null → text-free run
      // without a reference (AC2). Staged after the credit check so a refused request reads no photo.
      const backdropPhotoReference = backdropProperty
        ? await stageListingPhoto(backdropProperty.photoSrc, this.storage, {
          propertyId: backdropProperty.propertyId, organizationId: resolvedOrgId, userId,
        })
        : null;
      
      // If extractionId provided, fetch from database
      // Otherwise, extract from prompt
      if (backdropProperty) {
        // US-EDIT-062 AC2: a backdrop carries no listing facts, so none are extracted or loaded.
        extractedData = { propertyType: backdropProperty.propertyType };
      } else if (illustrativeSource) {
        // US-EDIT-067: the facts come from the agent's Listing, not from the chat prompt; no extraction call is made.
        extractedData = illustrativeSource.extractedData;
      } else if (dto.extractionId) {
        try {
          const extraction = await this.extractorService.getExtraction(dto.extractionId, userId);
          extractedData = extraction.extractedData;
          
          // Optionally link extraction to conversation if conversationId provided and exists in DB
          if (dto.conversationId && !extraction.conversationId && this.prisma && typeof (this.prisma as any).extraction !== 'undefined') {
            const convExists = await this.prisma.conversation.findUnique({
              where: { id: dto.conversationId },
              select: { id: true },
            }).catch(() => null);

            if (convExists) {
              await this.prisma.extraction.update({
                where: { id: dto.extractionId },
                data: { conversationId: dto.conversationId },
              }).catch((err) => {
                console.warn(`⚠️ [GenerationsService] Failed to link extraction to conversation:`, errorLogFields(err));
              });
            }
          }
        } catch (extractionError: any) {
          console.error(`❌ [GenerationsService] Extraction lookup failed:`, errorLogFields(extractionError));
          throw new BadRequestException(
            `Failed to retrieve extraction: ${extractionError?.message || 'Extraction not found'}. Please provide a prompt instead.`
          );
        }
      } else {
        // Extract property data from prompt
        try {
          const extraction = await this.extractorService.extractPropertyData(
            dto.prompt,
            undefined, // context
            userId,
            organizationId,
            dto.conversationId, // Link to conversation if provided
          );
          extractedData = extraction.extractedData;
        } catch (extractionError: any) {
          console.error(`❌ [GenerationsService] Extraction failed:`, errorLogFields(extractionError));
          throw new BadRequestException(
            `Failed to extract property data: ${extractionError?.message || 'Invalid prompt format'}. Please provide property details like address, price, beds, baths.`
          );
        }
      }

      // Validate extracted data has minimum required fields.
      //
      // BL-22 step 0 — the response carries `missingFields` as data.
      //
      // The previous message ended "Please provide at least address and price
      // in your prompt", and the client decided which fields to ask for by
      // testing `errorMessage.includes('address')` / `.includes('price')`.
      // That guidance sentence names BOTH fields unconditionally, so both
      // substrings always matched: a user who supplied a perfectly good address
      // and omitted only the price was told both were missing. The parse could
      // never have been right, for any prompt.
      //
      // The fix is to stop making the client infer structure from prose. The
      // message now names only what is actually absent, and the real answer
      // travels beside it in a field the client can read directly.
      if (!illustrativeSource && !backdropProperty && (!extractedData.address || !extractedData.price)) {
        const missing: string[] = [];
        if (!extractedData.address) missing.push('address');
        if (!extractedData.price) missing.push('price');
        throw new BadRequestException({
          statusCode: 400,
          error: 'Bad Request',
          message: `Missing required fields: ${missing.join(', ')}.`,
          missingFields: missing,
        });
      }

    // Convert extracted data to GenerateInfographicDto format
    // dto.agent overrides extractor results — enables AgentInfoForm values to reach generation
    const extractedAgent = (extractedData.agent || {}) as { name?: string; brokerage?: string; phone?: string; email?: string; brandColors?: string[] };
    const dtoAgent = dto.agent || {};
    const agentData = {
      name: dtoAgent.name || extractedAgent.name || 'Agent',
      brokerage: dtoAgent.brokerage ?? extractedAgent.brokerage ?? '',
      phone: dtoAgent.phone ?? extractedAgent.phone ?? '',
      email: dtoAgent.email ?? extractedAgent.email ?? '',
      // dto.agent.brandColors (from sidebar palette) > extracted > hardcoded defaults
      brandColors:
        (dtoAgent.brandColors && dtoAgent.brandColors.length > 0)
          ? dtoAgent.brandColors
          : (extractedAgent.brandColors && extractedAgent.brandColors.length > 0)
            ? extractedAgent.brandColors
            // A backdrop takes its colours from the mood: our default navy and white is nobody's brand (TC-EDIT-051-07).
            : backdropProperty ? [] : ['#1F448B', '#FFFFFF'],
    };

    const propertyData = {
      propertyType: extractedData.propertyType || 'residential',
      listingType: extractedData.listingType || 'for_sale',
      rentalPeriod: extractedData.rentalPeriod,
      address: extractedData.address,
      price: extractedData.price,
      beds: extractedData.beds || 0,
      baths: extractedData.baths || 0,
      sqft: extractedData.sqft || 0,
      features: extractedData.features || [],
      agent: agentData,
      aiModel: tierModel.model,
      qualityTier,
      // US-PAY-128 AC4: the orchestrator records the trial once the design exists, so a failed run keeps the trial.
      ...(access.trial ? { creditTrial: true } : {}),
      orientation: dto.orientation || 'landscape',
      ...(dto.shape ? { shape: dto.shape } : {}),
      ...(dto.photoReference && dto.homeType ? { homeType: photoSubjectOf(dto.homeType) } : {}),
      // undefined = no user headline → orchestrator will call LLM to generate one
      headline: dto.headline?.trim() || (illustrativeSource ? extractedData.headline || undefined : undefined),
      // US-GEN-003: output formatting only — resolved client-side, never derived from
      // billing. Both undefined = passthrough (echo what the user typed, invent nothing).
      locale: dto.locale,
      currencyToken: dto.currencyToken,
      // US-EDIT-011 — whether this generation will come back as a plain background
      // or as a finished poster with the facts baked in. Written HERE, at creation,
      // rather than in the orchestrator: the orchestrator runs asynchronously after
      // the row exists, so a run that fails or is cancelled would otherwise leave no
      // record of what it attempted (AC3). Same predicate both places, so the value
      // persisted and the prompt actually chosen can never disagree.
      // US-EDIT-062 AC2: a backdrop is always text-free, with or without a photo.
      composition: illustrativeSource || backdropProperty ? 'background' : resolveAiComposition(dto.photoReference),
      // US-EDIT-067 AC3: an illustrative image of the listing, text-free, from the answers and the Listing's specs.
      ...(illustrativeSource ? {
        imageKind: 'illustrative-property',
        name: illustrativeSource.listing.name,
        brandName: illustrativeSource.listing.brandName,
        illustrativeProperty: illustrativeSource.request,
      } : {}),
      // US-EDIT-062: a backdrop of the listing. Ids and the agent's mood only; the photo id is a server-side handle.
      ...(backdropProperty && backdrop ? {
        imageKind: 'backdrop',
        backdrop: {
          propertyId: backdropProperty.propertyId,
          requestId: backdrop.requestId,
          hasPhoto: !!backdropPhotoReference,
          ...(backdropProperty.mood ? { mood: backdropProperty.mood } : {}),
          ...(backdrop.shape ? { shape: backdrop.shape } : {}),
          ...(backdropProperty.scene ? { scene: backdropProperty.scene } : {}),
          leftOutFeatures: backdropProperty.leftOutFeatures,
          ...(backdropProperty.addedFeatures.length ? { addedFeatures: backdropProperty.addedFeatures } : {}),
        },
      } : {}),
    };

    // Generate infographic using existing service
    // Note: We'll need to modify InfographicsService to support variations
    // For now, create infographic record and trigger generation with variations
    const templateId = await this.templatesService.selectBestTemplate(propertyData);
    
    let infographic: { id: string };
    try {
      infographic = await this.prisma.infographic.create({
        data: {
          userId,
          organizationId: resolvedOrgId,
          templateId,
          propertyData: propertyData as any,
          imageUrl: '',
          aiModel: tierModel.model,
          status: 'processing',
          ...(illustrativeSource ? { propertyId: illustrativeSource.request.propertyId } : {}),
          ...(backdropProperty && backdrop ? { propertyId: backdropProperty.propertyId, requestId: backdrop.requestId } : {}),
        },
      });
    } catch (createErr: any) {
      // US-EDIT-062 AC3: two copies of one press raced past the lookup above; the unique (userId, requestId) index lets
      // one row in. The other returns that row's id and releases its reservation — nothing is started twice.
      const raced = backdrop && createErr?.code === 'P2002' ? await this.findBackdropRun(userId, backdrop.requestId) : null;
      if (!raced) throw createErr;
      release();
      return { id: raced.id, status: raced.status, conversationId: dto.conversationId };
    }

      // US-EDIT-067 AC6 (ADR-007 §4.1): the agent's choice is evidence. The audit opens with the answers, the note as
      // typed, what was left out and the Terms version, and records the acknowledgement — before any provider call.
      // A run whose audit could not be written does not start.
      if (illustrativeSource && illustrative) {
        try {
          const audit = await this.audits.open(
            { userId, organizationId: resolvedOrgId, runId: infographic.id, kind: 'generated-property', propertyId: illustrativeSource.request.propertyId },
            { ...illustrativeSource.request.answers, leftOutFeatures: illustrativeSource.request.leftOutFeatures ?? [] },
            illustrative.note,
          );
          await this.audits.record(audit.id, { type: 'acknowledged', labelOn: true, clientEventId: infographic.id });
        } catch (auditErr: any) {
          console.error(`❌ [GenerationsService] Audit write failed for ${infographic.id}:`, errorLogFields(auditErr));
          await this.prisma.infographic.update({ where: { id: infographic.id }, data: { status: 'failed', errorMessage: 'Generation could not start — please try again.' } }).catch(() => undefined);
          throw new BadRequestException({ code: 'generation_not_started', message: 'Generation could not start — please try again.' });
        }
      }

      // ADR-007 §2a (owner decision 2026-12-17): a backdrop made with the listing photo is an Illustrative image; its
      // audit record (label changes and exports are recorded against it) opens before any provider call. Structured
      // answers only — never the mood or a listing fact. A run whose audit could not be written does not start.
      // One that shows a feature the Listing lacks, at the agent's choice, is labelled too, photo or not (2026-12-19).
      // So is one showing a typical home for the Listing (2026-12-20).
      if (backdropProperty && (backdropPhotoReference || backdropProperty.scene || backdropProperty.addedFeatures.length)) {
        try {
          await this.audits.open(
            { userId, organizationId: resolvedOrgId, runId: infographic.id, kind: 'background', propertyId: backdropProperty.propertyId },
            {
              usedListingPhoto: !!backdropPhotoReference, ...(backdropProperty.scene ? { showsHome: true } : {}), leftOutFeatures: backdropProperty.leftOutFeatures,
              ...(backdropProperty.addedFeatures.length ? { addedFeatures: backdropProperty.addedFeatures } : {}),
            },
          );
        } catch (auditErr: any) {
          console.error(`❌ [GenerationsService] Audit write failed for ${infographic.id}:`, errorLogFields(auditErr));
          await this.prisma.infographic.update({ where: { id: infographic.id }, data: { status: 'failed', errorMessage: 'Generation could not start — please try again.' } }).catch(() => undefined);
          throw new BadRequestException({ code: 'generation_not_started', message: 'Generation could not start — please try again.' });
        }
      }

      // Emit initial progress
      const progress = this.progressFor(infographic.id);
      progress.emitProgress(infographic.id, {
        status: 'processing',
        step: 0,
        stepLabel: 'Starting generation...',
        progress: 0,
      });

      // Trigger async generation with variations
      Promise.resolve().then(async () => {
        try {
          await this.aiOrchestrator.generateInfographic(
            infographic.id,
            propertyData,
            {
              variations: tierModel.variations,
              style: dto.style,
              orientation: dto.orientation || 'landscape',
              // US-EDIT-009: renderMode is no longer threaded. The orchestrator
              // selects the US-AI-051 text-free prompt from photoReference
              // alone — a fact about the request, not a user preference.
              // US-EDIT-062: a backdrop's staged listing photo (never one from the browser).
              photoReference: backdropProperty ? backdropPhotoReference ?? undefined : dto.photoReference,
              // US-EDIT-063 AC1/AC2: the ledger row and the on-success charge are `background-image` for a backdrop.
              ...(backdropProperty ? { usageAction: 'background-image' as const } : {}),
            },
            progress, // US-EDIT-062 AC4: the socket gateway, with the last step saved for the status endpoint
          );
          
          // Emit completion
          progress.emitProgress(infographic.id, {
            status: 'completed',
            step: 5,
            stepLabel: 'Generation complete!',
            progress: 100,
          });
          
          // Check usage alerts after successful generation
          await this.usageAlertService.checkAndAlert(resolvedOrgId);
        } catch (error: any) {
          console.error(`❌ [GenerationsService] Background generation failed:`, errorLogFields(error));
          release();
          let errorMessage = error?.message || 'Generation failed';

          // Handle specific API errors
          if (error instanceof HttpException) {
            // Photo-unreadable and other HttpExceptions carry user-actionable messages
            // from the orchestrator (AC4 — surfaces the photo error distinctly).
            const response = error.getResponse();
            errorMessage = typeof response === 'string' ? response : error.message;
          } else if (error?.status === 429 || error?.code === 'insufficient_quota') {
            errorMessage = 'AI service quota exceeded. Please try again later or contact support.';
          } else if (error?.code === 'invalid_api_key') {
            errorMessage = 'AI service configuration error. Please contact support.';
          } else if (error?.message?.includes('rate limit')) {
            errorMessage = 'Rate limit exceeded. Please wait a moment and try again.';
          }

          await this.prisma.infographic.update({
            where: { id: infographic.id },
            data: {
              status: 'failed',
              errorMessage,
            },
          });

          // Emit failure
          progress.emitProgress(infographic.id, {
            status: 'failed',
            errorMessage,
          });
        } finally {
          release();
        }
      });

      return {
        id: infographic.id,
        status: 'processing',
        conversationId: dto.conversationId,
      };
    } catch (error: any) {
      release();
      // Re-throw BadRequestException and NotFoundException as-is
      if (error instanceof BadRequestException || error instanceof NotFoundException) {
        throw error;
      }
      
      // Wrap other errors
      console.error(`❌ [GenerationsService] Generation failed:`, errorLogFields(error));
      throw new BadRequestException(
        `Failed to start generation: ${error?.message || 'Unknown error'}`
      );
    }
  }

  /**
   * US-EDIT-067 AC8/AC9 — one lookup for every read or action on a generation: the row must be in the caller's
   * organization. Another organization's generation reads exactly like a missing one (404), before any other work.
   */
  private async findOwnGeneration<S extends Record<string, boolean>>(caller: { id: string }, generationId: string, select?: S) {
    const organizationId = await this.usageLimitService.resolveOrganizationIdForUser(caller.id);
    const row = await this.prisma.infographic.findFirst({
      where: { id: generationId, organizationId },
      ...(select ? { select } : {}),
    });
    if (!row) throw new NotFoundException(`Generation ${generationId} not found`);
    return row as any;
  }

  async getStatus(caller: { id: string }, generationId: string): Promise<GenerationStatus> {
    const infographic = await this.findOwnGeneration(caller, generationId);

    // US-EDIT-062 AC4: additive, and only when the run recorded a step (never on older rows).
    const saved = storedProgress(((infographic as { progress?: unknown }).progress ?? {}) as ProgressPayload);
    return {
      id: infographic.id,
      status: infographic.status as any,
      errorMessage: infographic.errorMessage || undefined,
      ...(saved ?? {}),
    };
  }

  async getVariations(caller: { id: string }, generationId: string): Promise<ResultVariation[]> {
    const infographic = await this.findOwnGeneration(caller, generationId);

    if (infographic.status !== 'completed') {
      return [];
    }

    // Check if variations are stored in propertyData
    const propertyData = infographic.propertyData as any;

    // US-EDIT-011 AC4/AC5 — carry the stored composition out to the client so the
    // canvas branches on a fact instead of inferring from pixels. Deliberately
    // spread rather than defaulted: a row generated before this shipped has no
    // stored value, and the field must arrive ABSENT so the canvas can apply its
    // legacy rule ('background', today's behaviour). Defaulting here would
    // silently relabel every pre-existing poster as a background.
    const composition: AiComposition | undefined =
      propertyData?.composition === 'background' || propertyData?.composition === 'poster'
        ? propertyData.composition
        : undefined;
    const compositionField = composition ? { composition } : {};
    // US-EDIT-018 AC4 — what a poster printed, for the editor's fields. Absent
    // for a background and for anything generated before this shipped (AC6).
    const listingField =
      propertyData?.printedListing && typeof propertyData.printedListing === 'object'
        ? { listing: propertyData.printedListing }
        : {};
    // US-EDIT-067 AC2a/AC3 — what the image is, and the features left out of the note, for the label and the
    // "Add it to Listing" offer. Absent on every other kind of generation.
    if (propertyData?.imageKind === 'illustrative-property') {
      // US-EDIT-068 — the audit id the editor records label changes and exports against (US-EDIT-066).
      let audit: { id: string } | null = null;
      try {
        audit = await this.prisma.aiImageAudit.findUnique({
          where: { runId_kind: { runId: infographic.id, kind: 'generated-property' } }, select: { id: true },
        });
      } catch { audit = null; }
      Object.assign(listingField, {
        imageKind: 'illustrative-property',
        leftOutFeatures: Array.isArray(propertyData?.illustrativeProperty?.leftOutFeatures) ? propertyData.illustrativeProperty.leftOutFeatures : [],
        ...(audit?.id ? { auditId: audit.id } : {}),
      });
    }

    // US-EDIT-063 AC5 — the receipt: what this backdrop run was charged, read from its charge entry (keyed by the run).
    // Absent on every other kind of generation. No provider or model name is added (ADR-006 rule 9).
    if (propertyData?.imageKind === 'backdrop') {
      let charged: { credits: number } | null = null;
      try {
        charged = await this.prisma.creditEntry.findUnique({
          where: { organizationId_kind_idempotencyKey: { organizationId: infographic.organizationId, kind: 'charge', idempotencyKey: infographic.id } },
          select: { credits: true },
        });
      } catch { charged = null; }
      // ADR-007 §2a: whether this backdrop used the listing photo, from the run (the client never guesses). A photo-based
      // backdrop carries its audit id for the Illustrative label.
      const usedPhoto = propertyData?.backdrop?.hasPhoto === true;
      const added: string[] = Array.isArray(propertyData?.backdrop?.addedFeatures) ? propertyData.backdrop.addedFeatures : [];
      let audit: { id: string } | null = null;
      const showsHome = !!propertyData?.backdrop?.scene;
      if (usedPhoto || showsHome || added.length) {
        try {
          audit = await this.prisma.aiImageAudit.findUnique({
            where: { runId_kind: { runId: infographic.id, kind: 'background' } }, select: { id: true },
          });
        } catch { audit = null; }
      }
      Object.assign(listingField, {
        creditsCharged: charged ? Math.abs(charged.credits) : 0,
        backdropUsedPhoto: usedPhoto,
        ...(showsHome ? { backdropShowsHome: true } : {}),
        // Owner decision 2026-12-17: features the Listing lacks are removed from the mood, and the agent is told which.
        leftOutFeatures: Array.isArray(propertyData?.backdrop?.leftOutFeatures) ? propertyData.backdrop.leftOutFeatures : [],
        ...(added.length ? { addedFeatures: added } : {}),
        ...(audit?.id ? { auditId: audit.id } : {}),
      });
    }

    if (propertyData?.variations && Array.isArray(propertyData.variations)) {
      return propertyData.variations.map((v: any) => ({
        id: v.id || `${generationId}_var_${Math.random()}`,
        imageUrl: v.imageUrl,
        title: v.title || 'Generated Infographic',
        description: v.description || 'AI-generated property infographic',
        ...(v.optionName ? { optionName: v.optionName } : {}),
        ...compositionField,
        ...listingField,
      }));
    }

    // Fallback to single variation
    return [
      {
        id: `${generationId}_var_1`,
        imageUrl: infographic.imageUrl,
        title: 'Generated Infographic',
        description: 'AI-generated property infographic',
        ...compositionField,
        ...listingField,
      },
    ];
  }

  /**
   * Return a ComposedDesign for a specific variation when the user clicks "Edit" (AC2).
   *
   * Lazy extraction: this is the ONLY path that calls LayerExtractionService. The generate
   * path (generateFromChat) is untouched — extraction runs exclusively here (AC2, AC7).
   *
   * Metering is handled inside AiOrchestrator.composeDesignForEdit(), which increments
   * costUsd on the existing UsageRecord without touching creditsUsed (STORY.md §Metering).
   *
   * US-LAUNCH-015: this is also where editable-design monetization gates live —
   * FREE tier's lifetime trial (AC1/AC2) and paid tiers' extra-compose credit
   * (AC3/AC4). Both checks happen BEFORE the (possibly $0.09) extraction call,
   * not after, so a blocked request never spends provider money. Cache hits
   * bypass both gates entirely — they cost nothing and were already paid for.
   *
   * @param infographicId   The generation whose variation the user is editing
   * @param variationImageUrl  The flat composition URL chosen by the user
   */
  async getComposedDesign(
    /** US-EDIT-067 AC9 — the JWT caller; the generation must be in their organization. */
    caller: { id: string },
    infographicId: string,
    variationImageUrl: string,
  ): Promise<ComposedDesign> {
    const infographic = await this.findOwnGeneration(caller, infographicId,
      { id: true, propertyData: true, status: true, organizationId: true, composedDesigns: true });

    const existingCache = (infographic.composedDesigns as unknown as Record<string, ComposedDesign> | null) ?? {};
    const cacheKey = composeCacheKey(variationImageUrl);
    const isCacheHit = cacheKey in existingCache;
    // A distinct compose already exists on THIS generation — the next one (if
    // allowed at all) is an "extra" one. Meaningless on the cache-hit path
    // (no new compose happens) and always false on a passing FREE-tier path
    // (see below), so it only ever drives a real charge on paid tiers.
    const isExtraCompose = !isCacheHit && Object.keys(existingCache).length > 0;

    // Cache hits are free and already paid for — no gate, no credit, on any tier.
    let release: () => void = () => undefined;
    if (!isCacheHit) {
      const { planTier } = await this.usageLimitService.getEffectiveTier(infographic.organizationId);
      const tier = (planTier || 'free').toLowerCase();

      if (tier === 'free') {
        // AC1/AC2: FREE gets exactly one compose, ever, org-wide — not per
        // generation. hasUsedEditableTrial is org-wide, so if it's false here,
        // no infographic in the org has a cache entry yet — isExtraCompose
        // (computed from THIS infographic's cache) is therefore also false;
        // a passing FREE request never reaches the extra-credit charge below.
        if (await this.usageLimitService.hasUsedEditableTrial(infographic.organizationId)) {
          throw new EditableRequiresUpgradeException();
        }
      }
      // US-PAY-127 AC3: every new editable version costs credits (the first `make-editable`, each further one
      // `extra-editable`), checked against the balance BEFORE extraction so a refused request never spends the $0.09.
      // This replaces the old monthly design count on extra versions. The charge is written on success.
      release = await this.credits.assertCanSpend(
        infographic.organizationId,
        CREDIT_COSTS[isExtraCompose ? 'extra-editable' : 'make-editable'],
      );
    }

    try {
      return await this.aiOrchestrator.composeDesignForEdit(
        variationImageUrl,
        infographic.propertyData as any,
        infographicId,
        { chargeCredit: isExtraCompose },
      );
    } finally {
      release();
    }
  }

  async regenerate(
    /** US-EDIT-067 AC8 — who pressed regenerate (from the JWT). The generation must be in their organization. */
    caller: { id: string },
    generationId: string,
    modifications: string[],
    style?: string,
    /** US-EDIT-067 AC7 — the agent's acknowledgement for this new run (required for an illustrative row). */
    acknowledged = false,
  ): Promise<{ id: string; status: string }> {
    // US-EDIT-067 AC8 (owner decision 2026-12-15): scoped to the caller's organization. A generation elsewhere reads
    // as missing (404) before any tier, market, credit or audit work.
    const callerOrganizationId = await this.usageLimitService.resolveOrganizationIdForUser(caller.id);
    const original = await this.prisma.infographic.findFirst({
      where: { id: generationId, organizationId: callerOrganizationId },
    });

    if (!original) {
      throw new NotFoundException(`Generation ${generationId} not found`);
    }

    // US-EDIT-067 AC4: a regenerate never invents a house either. Only an illustrative-property run (the agent's own
    // choice, with its stored answers) can be regenerated without a photo; the photo is not stored on the row, so a
    // poster or photo-background row is refused the same way as a new request — before credits.
    const regenIllustrative = isIllustrativePropertyRun(original.propertyData);
    if (!regenIllustrative) throw photoOrChoiceRequired();
    // US-EDIT-067 AC7 (owner decision 2026-12-15): a regenerate is a new run, so it needs its own acknowledgement.
    if (acknowledged !== true) {
      throw new BadRequestException({ code: 'acknowledgement_required', message: 'acknowledged must be true' });
    }
    if (original.organizationId) await this.assertMarketAllows(original.organizationId, 'generatedPropertyImage');

    // US-PAY-126: a regenerate is priced like a new design and checked against credits.
    // US-PAY-128: a regenerate is checked against the plan for the original design's tier and priced by that tier.
    const originalTier = isQualityTier((original.propertyData as any)?.qualityTier) ? (original.propertyData as any).qualityTier as QualityTier : DEFAULT_QUALITY_TIER;
    let release: () => void = () => undefined;
    let regenTrial = false;
    if (original.organizationId) {
      const access = await this.credits.assertTierAccess(original.organizationId, originalTier);
      regenTrial = access.trial;
      try {
        const spend = await this.credits.assertCanSpend(original.organizationId, creditsFor('regenerate-design', originalTier));
        release = () => { spend(); access.release(); };
      } catch (err) {
        access.release();
        throw err;
      }
    }

    // US-PAY-127 AC4: a regenerate runs on the original design's tier — its model and its number of options (3), like
    // a new design. It made 1 image before. A design from before quality tiers is Standard.
    const originalData = (original.propertyData as any) ?? {};
    const regenTier: QualityTier = isQualityTier(originalData.qualityTier) ? originalData.qualityTier : DEFAULT_QUALITY_TIER;
    const regenModel = modelForTier(regenTier);
    const { creditTrial: _previousTrial, ...carried } = originalData;
    const propertyData = { ...carried, qualityTier: regenTier, aiModel: regenModel.model, ...(regenTrial ? { creditTrial: true } : {}) };
    
    // Apply modifications (simplified - would need more sophisticated logic)
    if (modifications) {
      // Parse modifications and update propertyData accordingly
      // For now, just create a new generation
    }

    let newGeneration;
    try {
      newGeneration = await this.prisma.infographic.create({
        data: {
          // US-EDIT-067 AC8 — the new run is the caller's, not the original creator's.
          userId: caller.id,
          organizationId: original.organizationId,
          templateId: original.templateId,
          propertyData: propertyData,
          imageUrl: '',
          aiModel: regenModel.model,
          status: 'processing',
          ...(original.propertyId ? { propertyId: original.propertyId } : {}),
        },
      });
      // US-EDIT-067 AC6/AC7: each run has its own audit. A regenerate carries the original run's answers, points to it,
      // and records its own acknowledgement (required above).
      const carriedRequest = (originalData as { illustrativeProperty?: IllustrativePropertyRequest }).illustrativeProperty;
      if (carriedRequest && original.organizationId) {
        const createdId = newGeneration.id;
        await this.audits.open(
          { userId: caller.id, organizationId: original.organizationId, runId: newGeneration.id, kind: 'generated-property', propertyId: carriedRequest.propertyId },
          { ...carriedRequest.answers, leftOutFeatures: carriedRequest.leftOutFeatures ?? [], regeneratedFrom: original.id },
          carriedRequest.note,
        ).then(async opened => {
          await this.audits.record(opened.id, { type: 'acknowledged', labelOn: true, clientEventId: createdId });
          return opened;
        }).catch(async (auditErr) => {
          await this.prisma.infographic.update({ where: { id: createdId }, data: { status: 'failed', errorMessage: 'Generation could not start — please try again.' } }).catch(() => undefined);
          throw auditErr;
        });
      }
    } catch (err) {
      release();
      throw err;
    }

    const progress = this.progressFor(newGeneration.id);
    progress.emitProgress(newGeneration.id, {
      status: 'processing',
      step: 0,
      stepLabel: 'Starting regeneration...',
      progress: 0,
    });

    Promise.resolve().then(async () => {
      try {
        await this.aiOrchestrator.generateInfographic(
          newGeneration.id,
          propertyData,
          // US-PAY-118: the ledger records this as a regenerate, not a new AI design.
          { style, usageAction: 'regenerate-design', variations: regenModel.variations },
          progress,
        );

        progress.emitProgress(newGeneration.id, {
          status: 'completed',
          step: 5,
          stepLabel: 'Regeneration complete!',
          progress: 100,
        });
      } catch (error: any) {
        await this.prisma.infographic.update({
          where: { id: newGeneration.id },
          data: {
            status: 'failed',
            errorMessage: error?.message || 'Regeneration failed',
          },
        });

        progress.emitProgress(newGeneration.id, {
          status: 'failed',
          errorMessage: error?.message || 'Regeneration failed',
        });
      } finally {
        release();
      }
    });

    return {
      id: newGeneration.id,
      status: 'processing',
    };
  }
}

