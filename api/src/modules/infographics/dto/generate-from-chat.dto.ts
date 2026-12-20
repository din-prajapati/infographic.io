import {
  IsString, IsOptional, IsEnum, IsIn, IsNumber, IsInt, Min, Max, IsArray, ValidateNested, Matches, Equals, MaxLength, ArrayMaxSize, IsDefined,
  IsUUID, Validate, ValidatorConstraint, type ValidatorConstraintInterface, type ValidationArguments,
} from 'class-validator';
import { Type } from 'class-transformer';
import { QUALITY_TIERS, type QualityTier } from '@shared/quality';
import { LOCALES, type LocaleId } from '@shared/locale';
import { PROPERTY_FEATURES } from '@shared/property-features';

class AgentDto {
  @IsString()
  @IsOptional()
  name?: string;

  @IsString()
  @IsOptional()
  brokerage?: string;

  @IsString()
  @IsOptional()
  phone?: string;

  @IsString()
  @IsOptional()
  email?: string;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  brandColors?: string[];
}
import { ApiProperty } from '@nestjs/swagger';

/** US-EDIT-067 (ADR-007 §3) — the three quick answers, as structured choices. */
export const ILLUSTRATIVE_VIEWS = ['exterior', 'living-room', 'bedroom', 'balcony-view', 'amenities'] as const;
export const ILLUSTRATIVE_HOME_TYPES = ['apartment', 'villa', 'independent-house', 'row-house', 'penthouse', 'studio'] as const;
export const ILLUSTRATIVE_STYLES = ['modern', 'classic', 'traditional-indian', 'minimal'] as const;
export const ILLUSTRATIVE_NOTE_MAX = 300;

export class IllustrativeAnswersDto {
  @IsIn(ILLUSTRATIVE_VIEWS)
  view: (typeof ILLUSTRATIVE_VIEWS)[number];

  @IsIn(ILLUSTRATIVE_HOME_TYPES)
  homeType: (typeof ILLUSTRATIVE_HOME_TYPES)[number];

  @IsIn(ILLUSTRATIVE_STYLES)
  style: (typeof ILLUSTRATIVE_STYLES)[number];

  @IsInt()
  @Min(1)
  @Max(60)
  @IsOptional()
  storeys?: number;

  @IsInt()
  @Min(0)
  @Max(200)
  @IsOptional()
  floor?: number;

  /** Listed features only — the server checks them against the Property (400 feature_not_in_listing). */
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(80, { each: true })
  features: string[];
}

/**
 * US-EDIT-067 AC1 — the agent chose "Generate an image instead" for a listing with no photo. Cannot be combined with
 * `photoReference` (or US-EDIT-062's `backdrop`); the service answers 400 when it is.
 */
export class IllustrativePropertyDto {
  @IsString()
  @MaxLength(64)
  propertyId: string;

  /** The per-run acknowledgement on the Generate card. Must be exactly `true`. */
  @IsDefined()
  @Equals(true, { message: 'acknowledged must be true' })
  acknowledged: true;

  @IsDefined()
  @ValidateNested()
  @Type(() => IllustrativeAnswersDto)
  answers: IllustrativeAnswersDto;

  @IsString()
  @MaxLength(ILLUSTRATIVE_NOTE_MAX)
  @IsOptional()
  note?: string;
}

/** US-EDIT-062 — the longest mood a backdrop request may carry. */
export const BACKDROP_MOOD_MAX = 200;

/**
 * US-EDIT-062 AC1 — a text-free backdrop for a saved listing. The server finds and stages the listing photo itself; the
 * browser sends no photo URL, `data:` URL or `photoReference`. `requestId` is one per press, reused on a retry.
 */
export class BackdropRequestDto {
  @IsString()
  @MaxLength(64)
  propertyId: string;

  @IsString()
  @MaxLength(BACKDROP_MOOD_MAX)
  @IsOptional()
  mood?: string;

  /** Features the Listing lacks that the agent was asked about and chose to keep. Any other is left out of the mood. */
  @IsArray()
  @ArrayMaxSize(PROPERTY_FEATURES.length)
  @IsIn(PROPERTY_FEATURES, { each: true })
  @IsOptional()
  acceptedFeatures?: string[];

  /** The canvas is 4:5. Without it the image is 9:16 on a portrait canvas, and about 30% of its height is cropped. */
  @IsIn(['4x5'])
  @IsOptional()
  shape?: '4x5';

  @IsUUID('4')
  requestId: string;
}

/** US-EDIT-063 AC4 — backdrops are Standard quality only. */
@ValidatorConstraint({ name: 'backdropStandardOnly', async: false })
class BackdropStandardOnlyConstraint implements ValidatorConstraintInterface {
  validate(value: unknown, args: ValidationArguments): boolean {
    if (value === undefined || value === null) return true;
    const quality = (args.object as { quality?: unknown }).quality;
    return quality === undefined || quality === 'standard';
  }

  defaultMessage(): string {
    return 'backdrop is available in standard quality only';
  }
}

/** US-EDIT-062 AC5 — `backdrop` cannot be combined with `photoReference` or `illustrativeProperty`. */
@ValidatorConstraint({ name: 'backdropExclusive', async: false })
class BackdropExclusiveConstraint implements ValidatorConstraintInterface {
  validate(value: unknown, args: ValidationArguments): boolean {
    if (value === undefined || value === null) return true;
    const body = args.object as { photoReference?: unknown; illustrativeProperty?: unknown };
    return !body.photoReference && !body.illustrativeProperty;
  }

  defaultMessage(): string {
    return 'backdrop cannot be combined with photoReference or illustrativeProperty';
  }
}

export class GenerateFromChatDto {
  @ApiProperty({ 
    example: '3BR house in Austin for $450k with pool',
    description: 'Natural language prompt describing the property'
  })
  @IsString()
  prompt: string;

  @ApiProperty({ 
    example: 'ext_123456789',
    description: 'Optional extraction ID if extraction was done separately',
    required: false
  })
  @IsString()
  @IsOptional()
  extractionId?: string;

  @ApiProperty({ 
    example: 'conv_123',
    description: 'Optional conversation ID',
    required: false
  })
  @IsString()
  @IsOptional()
  conversationId?: string;

  @ApiProperty({ 
    example: 'modern',
    description: 'Style preset name',
    required: false,
    enum: ['modern', 'classic', 'luxury', 'minimal', 'vibrant', 'professional']
  })
  @IsString()
  @IsOptional()
  style?: string;

  @ApiProperty({
    example: 'standard',
    description: 'Output quality. The server picks the model for the tier; HD and Ultra are refused until tiers launch (US-PAY-119).',
    required: false,
    enum: QUALITY_TIERS,
    default: 'standard',
  })
  @IsIn(QUALITY_TIERS)
  @IsOptional()
  quality?: QualityTier;

  /**
   * @deprecated US-PAY-119 (ADR-006 rule 8): accepted so older clients don't fail validation, but IGNORED — the browser
   * never chooses a model. The tier's model comes from api/src/config/quality-tiers.config.ts.
   */
  @ApiProperty({
    description: 'Deprecated and ignored. Use quality.',
    required: false,
    deprecated: true,
    enum: ['ideogram-turbo', 'ideogram-v2', 'nano-banana-pro', 'ideogram-3', 'ideogram-4']
  })
  @IsEnum(['ideogram-turbo', 'ideogram-v2', 'nano-banana-pro', 'ideogram-3', 'ideogram-4'])
  @IsOptional()
  model?: 'ideogram-turbo' | 'ideogram-v2' | 'nano-banana-pro' | 'ideogram-3' | 'ideogram-4';

  @ApiProperty({
    example: 'Stunning Hilltop Retreat',
    description: 'Optional headline text (max 35 chars). When provided the backend skips the LLM headline call.',
    required: false,
  })
  @IsString()
  @IsOptional()
  headline?: string;

  @ApiProperty({
    example: 'landscape',
    description: 'Infographic layout orientation',
    required: false,
    enum: ['landscape', 'portrait', 'square'],
    default: 'landscape',
  })
  @IsEnum(['landscape', 'portrait', 'square'])
  @IsOptional()
  orientation?: 'landscape' | 'portrait' | 'square';

  /** The canvas is 4:5. Without it a portrait image is 9:16 and is cropped. A backdrop carries its own `shape`. */
  @IsIn(['4x5'])
  @IsOptional()
  shape?: '4x5';

  /** The Listing's type ("Villa"), for a design made from its photo. Reduced to a fixed word before any prompt. */
  @IsString()
  @MaxLength(100)
  @IsOptional()
  homeType?: string;

  @ApiProperty({
    example: 3,
    description: 'Deprecated and ignored (US-PAY-119): the number of options is fixed per quality tier.',
    deprecated: true,
    required: false,
    default: 3
  })
  @IsNumber()
  @Min(1)
  @Max(5)
  @IsOptional()
  variations?: number;

  @ApiProperty({
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890.jpg',
    description: 'Photo ID from a prior /infographics/upload-photo call; the image is used as a style reference in generation',
    required: false,
  })
  @IsString()
  // AC5 — path-traversal guard: photoReference flows into path.join(PHOTO_UPLOADS_DIR, ...)
  // and fs.readFileSync. A bare @IsString() allows '../../etc/passwd' to read arbitrary files.
  // Only a UUID basename + permitted extension is valid; anything else is rejected at the boundary.
  @Matches(
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png)$/i,
    { message: 'photoReference must be a UUID filename with .jpg, .jpeg or .png extension' },
  )
  @IsOptional()
  photoReference?: string;

  @ApiProperty({
    example: 'en-IN',
    description:
      'Output locale for on-image formatting (currency, numbering, area unit, room vocabulary). ' +
      'Resolved client-side because the currency symbol the user typed does not survive extraction. ' +
      'Omit for passthrough. Unrelated to billing currency.',
    required: false,
    enum: Object.keys(LOCALES),
  })
  @IsEnum(Object.keys(LOCALES))
  @IsOptional()
  locale?: LocaleId;

  @ApiProperty({
    example: 'AED',
    description:
      'The currency token the user actually typed. Echoed verbatim when `locale` is absent or ' +
      'unrecognised, so an unsupported market still renders its own currency instead of "$".',
    required: false,
  })
  @IsString()
  @IsOptional()
  currencyToken?: string;

  @ValidateNested()
  @Type(() => AgentDto)
  @IsOptional()
  agent?: AgentDto;

  /**
   * DEPRECATED — US-EDIT-009. Accepted and ignored; nothing reads it.
   *
   * Generation is always flat now, so this carries no meaning. It stays
   * declared purely so a browser running yesterday's bundle keeps working:
   * main.ts sets `forbidNonWhitelisted: true`, which turns any undeclared
   * property into a 400. Deleting this outright would fail every generate
   * from a stale tab — a user mid-session would see their next generation
   * break for no reason they could act on.
   *
   * Deliberately untyped and unvalidated: a compatibility shim should accept
   * whatever the old client sends, including values an older build might have
   * produced, and discard them. It is omitted from Swagger so it cannot read
   * as a supported option.
   *
   * Remove once no deployed client sends it.
   */
  @IsOptional()
  renderMode?: unknown;

  @ApiProperty({
    description: 'US-EDIT-067: generate an illustrative image of the listing from its specs and three answers, when there is no photo. ' +
      'Requires acknowledged: true; cannot be combined with photoReference.',
    required: false,
  })
  @ValidateNested()
  @Type(() => IllustrativePropertyDto)
  @IsOptional()
  illustrativeProperty?: IllustrativePropertyDto;

  @ApiProperty({
    description: 'US-EDIT-062: a text-free backdrop from the saved listing\'s first photo and an optional mood. ' +
      'requestId (UUID v4) makes the start idempotent per user. Cannot be combined with photoReference or illustrativeProperty.',
    required: false,
  })
  @Validate(BackdropExclusiveConstraint)
  @Validate(BackdropStandardOnlyConstraint)
  @ValidateNested()
  @Type(() => BackdropRequestDto)
  @IsOptional()
  backdrop?: BackdropRequestDto;
}

export class RegenerateDto {
  @ApiProperty({ 
    example: ['add pool', 'make it more luxury'],
    description: 'List of modifications to apply',
    required: false
  })
  @IsOptional()
  modifications?: string[];

  @ApiProperty({ 
    example: 'luxury',
    description: 'New style preset',
    required: false
  })
  @IsString()
  @IsOptional()
  style?: string;

  /**
   * US-EDIT-067 AC7 — regenerating an illustrative image of the listing is a new run and needs its own
   * acknowledgement (the agent pressed the button that states it). Ignored for other rows.
   */
  @ApiProperty({ required: false, description: 'Required (true) to regenerate an illustrative property image.' })
  @Equals(true, { message: 'acknowledged must be true' })
  @IsOptional()
  acknowledged?: true;
}

