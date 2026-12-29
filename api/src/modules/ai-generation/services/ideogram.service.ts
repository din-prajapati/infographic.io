import { Injectable, Inject, HttpException } from '@nestjs/common';
import axios from 'axios';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { getModelCost } from '../../../config/ai-models.config';
import {
  normalizeImageModel,
  orientationToIdeogramAspect,
  orientationToIdeogramAspectV3,
  resolvePhotoRemixModel,
  PhotoRemixModel,
  PHOTO_REMIX_4_6_IMAGE_WEIGHT,
  PHOTO_REMIX_4_6_MODEL_KEY,
  PHOTO_REMIX_4_6_QUALITY,
  PHOTO_REMIX_4_6_SIZE,
} from '../../../config/image-generation.config';
import { logGen, elapsed } from '../../../common/utils/ai-gen-logger';
import { StorageService } from '../../storage/services/storage.service';
import { cropToOrientation, ORIENTATION_ASPECT } from '../utils/crop-to-orientation';

// PHOTO_UPLOADS_DIR is also declared in infographics.controller.ts — update
// both if the upload path ever changes (US-AI-031 AC4 cross-reference).
const PHOTO_UPLOADS_DIR = path.join(os.tmpdir(), 'ai-infographic-uploads');

// ─── Ideogram endpoints ──────────────────────────────────────────────────────
// V4 generate — multipart; json_prompt (magic prompt inherently OFF) XOR text_prompt (magic prompt forced ON)
const IDEOGRAM_V4_GENERATE_URL = 'https://api.ideogram.ai/v1/ideogram-v4/generate';
// V4 magic prompt — converts a text prompt into an art-directed V4JsonPrompt (objects, colors, typography)
const IDEOGRAM_V4_MAGIC_PROMPT_URL = 'https://api.ideogram.ai/v1/ideogram-v4/magic-prompt';
// V4 remix — source-image composition; accepts image + text_prompt + image_weight + rendering_speed + resolution
// Priced at generate tier. Architecture owner chose V4 over V3 on 2026-08-11: the magic-prompt
// determinism argument (V3 has documented magic_prompt=OFF) dissolves once the model no longer
// renders our canonical text at all — US-AI-031b re-renders it as canvas slots instead.
const IDEOGRAM_V4_REMIX_URL = 'https://api.ideogram.ai/v1/ideogram-v4/remix';
// US-EDIT-075 — 4.6 remix on the v2 API (multipart). `prompt` is always read as an editing instruction (no magic
// prompt). Opt-in via IDEOGRAM_PHOTO_REMIX_MODEL=ideogram-4-6. Never add `?dry_run=true`: on 2026-12-21 a dry-run
// request to this endpoint was billed as 8 real images.
const IDEOGRAM_V46_REMIX_URL = 'https://api.ideogram.ai/v2/image/remix/ideogram-4-6';
// V3 generate — multipart; supports text prompt with magic_prompt OFF (production-proven path)
const IDEOGRAM_V3_URL = 'https://api.ideogram.ai/v1/ideogram-v3/generate';
// Legacy V2 — JSON body; only valid for V_2 / V_2_TURBO model enums
const IDEOGRAM_V2_URL = 'https://api.ideogram.ai/generate';

// Source-image weight for V4 Remix.
// ⚠️ UNVERIFIED — value chosen pending a live generation (OQ-2 in SPIKE-031).
// Sweep 40/60/75/90 on one listing photo; pick the lowest where the building is
// still recognisable. The canonical constant moves to image-generation.config.ts (T5).
const REMIX_IMAGE_WEIGHT = 75;

// V4 takes pixel resolutions (24 documented options) instead of aspect-ratio strings
const V4_RESOLUTION: Record<string, string> = {
  landscape: '2560x1440',
  portrait:  '1440x2560',
  square:    '2048x2048',
};

// V4 magic-prompt endpoint takes aspect ratios, not resolutions
const V4_MAGIC_PROMPT_ASPECT: Record<string, string> = {
  landscape: '16x9',
  portrait:  '9x16',
  square:    '1x1',
};

/**
 * User-selected model tier → V4 rendering_speed.
 * DEFAULT is what the Ideogram web UI uses; never hardcode TURBO — the
 * 2026-07-03 experiment showed users picking the default model must get
 * DEFAULT-quality text rendering.
 */
const V4_RENDERING_SPEED: Record<string, string> = {
  'ideogram-4-turbo':   'TURBO',
  'ideogram-4':         'DEFAULT',
  'ideogram-4-quality': 'QUALITY',
};

const V2_MODEL_MAP: Record<string, string> = {
  'ideogram-2':       'V_2',
  'ideogram-2-turbo': 'V_2_TURBO',
};

@Injectable()
export class IdeogramService {
  private readonly apiKey: string;

  /**
   * StorageService is optional for the same reason as in AiOrchestrator — several existing specs
   * construct IdeogramService with no arguments. Absent, readSourcePhoto() falls straight through
   * to the tmp directory, which is exactly the pre-US-INFRA-003 behaviour.
   */
  constructor(@Inject(StorageService) private storageService?: StorageService) {
    this.apiKey = process.env.IDEOGRAM_API_KEY || '';
    if (!this.apiKey) {
      console.warn('⚠️ IDEOGRAM_API_KEY not configured. Image generation will fail with 401. Set IDEOGRAM_API_KEY environment variable to enable real generation.');
    }
  }

  /**
   * 💰 AI CALL — Ideogram V2/V3 image generation (per-image cost, see ai-models.config).
   *
   * Text-prompt path with magic_prompt OFF: the prompt is rendered verbatim.
   * Used by the V2 and V3 model families, and as the fallback when a V4
   * magic-prompt conversion fails.
   */
  async generateImage(
    prompt: string,
    model: string = 'ideogram-4',
    orientation?: string,
    generationId?: string,
    photoReferencePath?: string,
    /** US-EDIT-062 / TC-EDIT-051-07: a text-free backdrop asks for a general style and a negative prompt (V3 only). */
    styleOptions?: { styleType?: 'AUTO' | 'GENERAL' | 'REALISTIC' | 'DESIGN'; negativePrompt?: string;
      /** An exact V3 size, e.g. 4:5. Replaces the aspect ratio: the API takes one or the other. */
      resolution?: string },
  ): Promise<string> {
    const t0 = Date.now();
    const resolvedModel = normalizeImageModel(model);
    const isV2Legacy = resolvedModel in V2_MODEL_MAP;

    const aspectRatio = isV2Legacy
      ? orientationToIdeogramAspect(orientation)   // 'ASPECT_16_9' format (old API)
      : orientationToIdeogramAspectV3(orientation); // '16x9' format (V3 API)

    const requestSize = !isV2Legacy && styleOptions?.resolution
      ? { resolution: styleOptions.resolution }
      : { aspectRatio };
    logGen({ generationId: generationId ?? 'unknown', event: 'image:api:start', imageModel: resolvedModel, ...requestSize });

    try {
      let imageUrl: string | undefined;

      if (isV2Legacy) {
        // Legacy path — old JSON endpoint, only supports V_2 / V_2_TURBO
        const response = await axios.post(
          IDEOGRAM_V2_URL,
          {
            image_request: {
              model: V2_MODEL_MAP[resolvedModel],
              prompt,
              aspect_ratio: aspectRatio,
              magic_prompt_option: 'OFF',
            },
          },
          { headers: { 'Api-Key': this.apiKey, 'Content-Type': 'application/json' } },
        );
        imageUrl = response.data?.data?.[0]?.url;
      } else {
        // V3 API — multipart/form-data; magic_prompt OFF sends the prompt verbatim
        const renderingSpeed = resolvedModel.includes('turbo') ? 'TURBO' : 'DEFAULT';

        const form = new FormData();
        form.append('prompt', prompt);
        form.append('magic_prompt', 'OFF');
        if (styleOptions?.resolution) form.append('resolution', styleOptions.resolution);
        else form.append('aspect_ratio', aspectRatio);
        form.append('style_type', styleOptions?.styleType ?? 'DESIGN');
        if (styleOptions?.negativePrompt) form.append('negative_prompt', styleOptions.negativePrompt);
        form.append('rendering_speed', renderingSpeed);

        // Attach property photo as Ideogram style reference if provided.
        // readSourcePhoto throws HttpException(422) if the file is unreadable (AC4).
        if (photoReferencePath) {
          const photoBuffer = await this.readSourcePhoto(photoReferencePath, generationId);
          const mimeType = photoReferencePath.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
          const photoBlob = new Blob([photoBuffer], { type: mimeType });
          form.append('style_reference_images', photoBlob, photoReferencePath);
        }

        const response = await axios.post(IDEOGRAM_V3_URL, form, {
          // Do NOT set Content-Type here — axios must set the multipart boundary automatically
          headers: { 'Api-Key': this.apiKey },
        });
        imageUrl = response.data?.data?.[0]?.url;
      }

      if (imageUrl) {
        logGen({ generationId: generationId ?? 'unknown', event: 'image:api:ok', imageModel: resolvedModel, durationMs: elapsed(t0) });
        return imageUrl;
      }

      throw new Error('No image URL in response');
    } catch (error: any) {
      logGen({
        generationId: generationId ?? 'unknown',
        event: 'image:api:error',
        imageModel: resolvedModel,
        ...requestSize,
        durationMs: elapsed(t0),
        error: error.response?.data?.message || error.message,
        httpStatus: error.response?.status,
      }, 'error');
      throw new HttpException(
        error.response?.data?.message || 'Failed to generate image',
        error.response?.status || 500,
      );
    }
  }

  /**
   * 💰 AI CALL — Ideogram V4 magic-prompt (one call per V4 generation, all variations share it).
   *
   * Converts our canonical text prompt into an art-directed V4JsonPrompt:
   * layout scaffolding (panels, rules, cards) as obj elements, exact hex
   * colors, per-element typography — the structure V4 was trained to consume.
   * Skipping this step and hand-building the JSON causes the model to invent
   * filler panels full of garbled pseudo-text (experiment 2026-07-03, E1/E2).
   */
  async convertTextPromptToV4Json(
    textPrompt: string,
    orientation?: string,
    generationId?: string,
  ): Promise<Record<string, any>> {
    const t0 = Date.now();
    const aspectRatio = V4_MAGIC_PROMPT_ASPECT[orientation || 'landscape'] || V4_MAGIC_PROMPT_ASPECT.landscape;

    logGen({ generationId: generationId ?? 'unknown', event: 'v4:magicprompt:start', aspectRatio });

    try {
      const response = await axios.post(
        IDEOGRAM_V4_MAGIC_PROMPT_URL,
        { text_prompt: textPrompt, aspect_ratio: aspectRatio },
        { headers: { 'Api-Key': this.apiKey, 'Content-Type': 'application/json' } },
      );

      const jsonPrompt = response.data?.json_prompt;
      if (!jsonPrompt) throw new Error('No json_prompt in magic-prompt response');

      logGen({ generationId: generationId ?? 'unknown', event: 'v4:magicprompt:ok', durationMs: elapsed(t0) });
      return jsonPrompt;
    } catch (error: any) {
      logGen({
        generationId: generationId ?? 'unknown',
        event: 'v4:magicprompt:error',
        durationMs: elapsed(t0),
        error: error.response?.data?.message || error.message,
        httpStatus: error.response?.status,
      }, 'error');
      // Caller falls back to the proven V3 text path — do not swallow silently
      throw new HttpException(
        error.response?.data?.message || 'Magic prompt conversion failed',
        error.response?.status || 500,
      );
    }
  }

  /**
   * 💰 AI CALL — Ideogram V4 image generation (per-image cost, see ai-models.config).
   *
   * json_prompt path: magic prompt is inherently OFF, every text element is
   * rendered verbatim. `model` selects rendering_speed — the quality lever
   * for text fidelity (TURBO only when the user explicitly picked the turbo tier).
   */
  async generateImageV4(
    jsonPrompt: Record<string, any>,
    model: string,
    orientation?: string,
    generationId?: string,
  ): Promise<string> {
    const t0 = Date.now();
    const resolution = V4_RESOLUTION[orientation || 'landscape'] || V4_RESOLUTION.landscape;
    const renderingSpeed = V4_RENDERING_SPEED[normalizeImageModel(model)] || 'DEFAULT';

    logGen({ generationId: generationId ?? 'unknown', event: 'image:api:start', imageModel: 'ideogram-4', aspectRatio: resolution, renderingSpeed });

    try {
      const form = new FormData();
      form.append('json_prompt', JSON.stringify(jsonPrompt));
      form.append('rendering_speed', renderingSpeed);
      form.append('resolution', resolution);

      // `style_reference_images` was previously appended here but is NOT a documented
      // parameter of POST /v1/ideogram-v4/generate. Documented params are:
      // text_prompt, json_prompt, resolution, rendering_speed, enable_copyright_detection.
      // An unexpected multipart field may 400 the whole request — identified in SPIKE-031 §3b
      // as a likely root cause of the open TC-AI-010-02 failure (alternative to the 1×1 px
      // fixture theory). Removed in US-AI-031 T2 to close that risk.
      // Photo-backed generations now use composeWithSourceImage() on the V4 Remix endpoint.

      const response = await axios.post(IDEOGRAM_V4_GENERATE_URL, form, {
        // Do NOT set Content-Type here — axios must set the multipart boundary automatically
        headers: { 'Api-Key': this.apiKey },
      });

      const imageUrl: string | undefined = response.data?.data?.[0]?.url;
      if (imageUrl) {
        logGen({ generationId: generationId ?? 'unknown', event: 'image:api:ok', imageModel: 'ideogram-4', durationMs: elapsed(t0) });
        return imageUrl;
      }

      throw new Error('No image URL in V4 response');
    } catch (error: any) {
      logGen({
        generationId: generationId ?? 'unknown',
        event: 'image:api:error',
        imageModel: 'ideogram-4',
        durationMs: elapsed(t0),
        error: error.response?.data?.message || error.message,
        httpStatus: error.response?.status,
      }, 'error');
      throw new HttpException(
        error.response?.data?.message || 'Failed to generate V4 image',
        error.response?.status || 500,
      );
    }
  }

  /**
   * 💰 AI CALL — Source-image composition via V4 Remix.
   *
   * Uses the agent's uploaded property photo as the source image. The
   * resulting composition contains the recognisable actual building (AC1).
   * Text correctness is NOT a requirement of this call — US-AI-031b extracts
   * geometry and re-renders canonical values as canvas slots.
   *
   * Cost: same per-image rates as V4 generate (remix is priced at generate
   * tier per https://ideogram.ai/api-pricing/). Photo-backed generation is
   * cost-neutral. See ai-models.config.ts REMIX_COST comment.
   *
   * Capability named for the operation, not the vendor — per team rule
   * feedback-generic-ai-naming. Endpoint URL is a vendor fact and stays literal.
   */
  async composeWithSourceImage(
    prompt: string,
    photoPath: string,
    model: string,
    orientation?: string,
    generationId?: string,
    /** US-EDIT-075: which remix model to call; defaults to the IDEOGRAM_PHOTO_REMIX_MODEL switch (off = 4.0). */
    remixModel: PhotoRemixModel = resolvePhotoRemixModel(),
  ): Promise<string> {
    const t0 = Date.now();
    const renderingSpeed = V4_RENDERING_SPEED[normalizeImageModel(model)] || 'DEFAULT';
    const requestedOrientation = orientation && ORIENTATION_ASPECT[orientation] ? orientation : 'landscape';

    // Throws HttpException(422) if file is unreadable (AC4) — deliberate hard-fail.
    // See STORY.md "Behaviour change": the previous warn-and-continue produced a
    // fabricated house and reported success. That is a trust and liability defect.
    const sourceBuffer = await this.readSourcePhoto(photoPath, generationId);

    // BL-43 — the remix output takes the uploaded photo's aspect ratio (see the
    // BL-42 note on the form below), so the photo is cropped to the requested
    // orientation first. A crop failure is NOT fatal: the original photo is
    // sent instead, which is exactly the pre-BL-43 behaviour (correct content,
    // wrong framing). Failing the whole generation over framing would be worse.
    let photoBuffer: Buffer = sourceBuffer;
    let resolutionApplied = 'source-image-aspect';
    try {
      const crop = await cropToOrientation(sourceBuffer, requestedOrientation);
      photoBuffer = crop.buffer;
      resolutionApplied = `${crop.cropped ? 'cropped' : 'already'}-${crop.width}x${crop.height}`;
    } catch (cropErr: any) {
      logGen(
        {
          generationId: generationId ?? 'unknown',
          event: 'image:remix:crop-skipped',
          requestedOrientation,
          error: cropErr?.message ?? String(cropErr),
        },
        'warn',
      );
    }

    if (remixModel === 'ideogram-4-6') {
      return this.remixOnIdeogram46(prompt, photoBuffer, photoPath, t0, requestedOrientation, resolutionApplied, generationId);
    }

    logGen({
      generationId: generationId ?? 'unknown',
      event: 'image:remix:start',
      imageModel: 'ideogram-4-remix',
      requestedOrientation,
      resolutionApplied,
      renderingSpeed,
    });

    const mimeType = photoPath.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
    const photoBlob = new Blob([photoBuffer], { type: mimeType });

    try {
      const form = new FormData();
      form.append('image', photoBlob, photoPath);
      form.append('text_prompt', prompt);
      form.append('image_weight', String(REMIX_IMAGE_WEIGHT));
      form.append('rendering_speed', renderingSpeed);

      // BL-42 — `resolution` is deliberately NOT sent alongside `image_weight`.
      //
      // Ideogram now rejects the pair outright: "Supply either image_weight or a
      // resolution that changes the aspect ratio, not both. Without a resolution,
      // image_weight applies at the source image's aspect ratio." The two were
      // accepted together when this was written — OQ-2's calibration run
      // (2026-08-12) made six remix calls at resolution=2560x1440 with varying
      // image_weight — so this is an upstream API change, not a latent bug. The
      // effect was total: every generation with a photo returned 400.
      //
      // `image_weight` is the parameter that must survive, and it is not a
      // tuning preference. OQ-2 measured the whole range on a real listing
      // photo: at 75 the output is the photograph with NO text, which is exactly
      // what the text-free background path (US-AI-051) asks for. At the API
      // default the model bakes text back in AND invents listing facts — a
      // photorealistic headshot of a person who does not exist and the phone
      // number +91 98765 43210, neither of which appeared in the prompt. Trading
      // image_weight for orientation control would put fabricated contact
      // details into a customer's listing: the BL-40 defect class, reintroduced.
      //
      // The cost: output takes the SOURCE photo's aspect ratio rather than
      // `orientation`. BL-43 restores orientation control by cropping the photo
      // to the target aspect before this call (cropToOrientation, above).

      const response = await axios.post(IDEOGRAM_V4_REMIX_URL, form, {
        // Do NOT set Content-Type here — axios must set the multipart boundary automatically
        headers: { 'Api-Key': this.apiKey },
      });

      const imageUrl: string | undefined = response.data?.data?.[0]?.url;
      if (imageUrl) {
        logGen({
          generationId: generationId ?? 'unknown',
          event: 'image:remix:ok',
          imageModel: 'ideogram-4-remix',
          durationMs: elapsed(t0),
        });
        return imageUrl;
      }

      throw new Error('No image URL in remix response');
    } catch (error: any) {
      if (error instanceof HttpException) throw error;
      logGen({
        generationId: generationId ?? 'unknown',
        event: 'image:remix:error',
        imageModel: 'ideogram-4-remix',
        durationMs: elapsed(t0),
        error: error.response?.data?.message || error.message,
        httpStatus: error.response?.status,
      }, 'error');
      throw new HttpException(
        error.response?.data?.message || 'Failed to compose image with source photo',
        error.response?.status || 500,
      );
    }
  }

  /**
   * 💰 AI CALL — US-EDIT-075: the listing photo on Ideogram 4.6 Remix (v2 API), one image per call.
   *
   * Sends the (already cropped) photo, the prompt, num_images=1, size=source and quality=medium. image_weight is
   * sent only when PHOTO_REMIX_4_6_IMAGE_WEIGHT is set; by default Ideogram chooses it. `size=source` keeps the photo's
   * shape, so a weight never meets a different aspect ratio (a documented 400).
   *
   * An image that failed Ideogram's safety check comes back with an empty url / is_image_safe=false. That is thrown
   * as a failed call (422), never returned, so it cannot become a broken variation. Logs: ids, model, status and
   * durations only — never the prompt (Ideogram echoes it back in data[].prompt).
   */
  private async remixOnIdeogram46(
    prompt: string,
    photoBuffer: Buffer,
    photoPath: string,
    t0: number,
    requestedOrientation: string,
    resolutionApplied: string,
    generationId?: string,
  ): Promise<string> {
    const id = generationId ?? 'unknown';
    logGen({
      generationId: id,
      event: 'image:remix:start',
      imageModel: PHOTO_REMIX_4_6_MODEL_KEY,
      requestedOrientation,
      resolutionApplied,
      quality: PHOTO_REMIX_4_6_QUALITY,
      size: PHOTO_REMIX_4_6_SIZE,
      imageWeight: PHOTO_REMIX_4_6_IMAGE_WEIGHT ?? 'server-chosen',
    });

    const mimeType = photoPath.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
    const photoBlob = new Blob([photoBuffer], { type: mimeType });

    try {
      const form = new FormData();
      form.append('image', photoBlob, photoPath);
      form.append('prompt', prompt);
      // The orchestrator makes one call per option, each with its own prompt.
      form.append('num_images', '1');
      form.append('size', PHOTO_REMIX_4_6_SIZE);
      form.append('quality', PHOTO_REMIX_4_6_QUALITY);
      if (PHOTO_REMIX_4_6_IMAGE_WEIGHT !== undefined) form.append('image_weight', String(PHOTO_REMIX_4_6_IMAGE_WEIGHT));

      const response = await axios.post(IDEOGRAM_V46_REMIX_URL, form, {
        // Do NOT set Content-Type here — axios must set the multipart boundary automatically
        headers: { 'Api-Key': this.apiKey },
      });

      const providerGenerationId: string | undefined = response.data?.generation_id;
      const image = response.data?.data?.[0];
      const imageUrl: string | undefined = image?.url || undefined;
      if (!imageUrl || image?.is_image_safe === false) {
        logGen({
          generationId: id,
          event: 'image:remix:unsafe',
          imageModel: PHOTO_REMIX_4_6_MODEL_KEY,
          providerGenerationId,
          seed: image?.seed,
          isImageSafe: image?.is_image_safe,
          imagesReturned: response.data?.data?.length ?? 0,
          durationMs: elapsed(t0),
        }, 'error');
        throw new HttpException(
          'One of the new pictures did not pass the image safety check, so it was not used. Please try again.',
          422,
        );
      }

      logGen({
        generationId: id,
        event: 'image:remix:ok',
        imageModel: PHOTO_REMIX_4_6_MODEL_KEY,
        providerGenerationId,
        seed: image?.seed,
        resolution: image?.resolution,
        durationMs: elapsed(t0),
      });
      return imageUrl;
    } catch (error: any) {
      if (error instanceof HttpException) throw error;
      logGen({
        generationId: id,
        event: 'image:remix:error',
        imageModel: PHOTO_REMIX_4_6_MODEL_KEY,
        durationMs: elapsed(t0),
        error: error.response?.data?.message || error.message,
        httpStatus: error.response?.status,
      }, 'error');
      throw new HttpException(
        error.response?.data?.message || 'Failed to compose image with source photo',
        error.response?.status || 500,
      );
    }
  }

  getCostPerImage(model: string): number {
    return getModelCost(normalizeImageModel(model));
  }

  /**
   * Read the agent's uploaded property photo from the upload directory.
   *
   * Throws HttpException(422) when the file is unreadable — this is the
   * deliberate hard-fail introduced by US-AI-031 AC4.
   *
   * Both previous callers caught this error, logged a warning, and continued,
   * producing a fabricated house that reported success. That is a trust and
   * liability defect for a product premised on depicting the real listing.
   *
   * Log event names kept compatible with existing dashboards:
   *   image:reference:attached  — file read successfully
   *   image:reference:unreadable — new error event replacing the old 'missing' warn
   */
  private async readSourcePhoto(photoPath: string, generationId?: string): Promise<Buffer> {
    // ── AC4: validate BEFORE constructing any R2 key or filesystem path ──
    //
    // Defence in depth, not the only guard: `generate-from-chat.dto.ts` already rejects anything
    // that is not a UUID basename at the HTTP boundary. This is the check at the SINK, because
    // readSourcePhoto has two call sites and nothing stops a third arriving from a path with no
    // DTO validation. `path.join(PHOTO_UPLOADS_DIR, '../../../etc/passwd')` escapes the upload
    // directory, and the result would be attached to an outbound Ideogram request.
    if (!/^[\w-]+\.(jpg|jpeg|png)$/i.test(photoPath)) {
      logGen(
        { generationId: generationId ?? 'unknown', event: 'image:reference:rejected', photoPath },
        'error',
      );
      throw new HttpException(`Invalid photo reference (${photoPath}).`, 400);
    }

    // ── AC2: R2 first — it is the durable copy ──
    //
    // The tmp directory does not survive a container restart, and Railway restarts on every
    // variable change and every deploy. A generation that begins after such a restart would
    // otherwise fail with a 422 the customer can only resolve by re-uploading.
    if (this.storageService) {
      try {
        const buffer = await this.storageService.download(`source-photos/${photoPath}`);
        logGen({
          generationId: generationId ?? 'unknown',
          event: 'image:reference:attached',
          photoPath,
          source: 'r2',
        });
        return buffer;
      } catch (r2Err: any) {
        // Not fatal on its own — the local copy may still be there (it usually is, since upload
        // and generation normally happen seconds apart in the same container).
        logGen(
          {
            generationId: generationId ?? 'unknown',
            event: 'image:reference:r2-miss',
            photoPath,
            error: r2Err?.message,
          },
          'warn',
        );
      }
    }

    // ── Fallback: the container's tmp dir, the pre-US-INFRA-003 behaviour ──
    const fullPath = path.join(PHOTO_UPLOADS_DIR, photoPath);
    try {
      const buffer = fs.readFileSync(fullPath);
      logGen({
        generationId: generationId ?? 'unknown',
        event: 'image:reference:attached',
        photoPath,
        source: 'tmp',
      });
      return buffer;
    } catch (err: any) {
      logGen(
        { generationId: generationId ?? 'unknown', event: 'image:reference:unreadable', photoPath, error: err?.message },
        'error',
      );
      // AC3: hard-fail, preserving US-AI-031 AC4. Never continue with a fabricated image — the
      // customer asked for a design featuring THEIR property, and silently substituting one
      // would be worse than an error they can act on.
      throw new HttpException(
        `Property photo could not be read (${photoPath}). ` +
          'The file may have expired — please re-upload and try again.',
        422,
      );
    }
  }
}
