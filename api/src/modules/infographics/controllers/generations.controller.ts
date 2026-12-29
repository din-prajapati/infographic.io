import { errorLogFields } from '../../../common/utils/log-privacy';
import { Controller, Post, Get, Body, Param, UseGuards, Req, Inject, Optional } from '@nestjs/common';
import { CreditsService } from '../../usage/credits.service';
import { CREDIT_COSTS } from '@shared/credits';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiSecurity } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { GenerationsService } from '../services/generations.service';
import { UsageLimitService } from '../services/usage-limit.service';
import { GenerateFromChatDto, RegenerateDto } from '../dto/generate-from-chat.dto';
import { EmailVerifiedGuard } from '../../../common/guards/email-verified.guard';
import { ValidatedBody } from '../../../common/validated-body.decorator';

@ApiTags('infographics-generations')
@Controller('infographics/generations')
export class GenerationsController {
  constructor(
    @Inject(GenerationsService) private readonly generationsService: GenerationsService,
    @Inject(UsageLimitService) private readonly usageLimitService: UsageLimitService,
    @Optional() @Inject(CreditsService) private readonly credits: CreditsService = new CreditsService(),
  ) {}

  @Get('usage/quota')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current monthly generation quota for the organization' })
  async getUsageQuota(@Req() req: any) {
    // US-PAY-126 AC5: the old designs-shaped quota, now read from the credit balance (designs = credits ÷ 10) so older
    // clients keep working until US-PAY-129 moves them to GET /usage/credits.
    const organizationId = await this.usageLimitService.resolveOrganizationIdForUser(req.user.id);
    const balance = await this.credits.balance(organizationId);
    const designs = (credits: number) => (credits < 0 ? -1 : Math.floor(credits / CREDIT_COSTS['ai-design']));
    return {
      organizationId,
      planTier: balance.planTier,
      current: designs(balance.used),
      limit: designs(balance.granted),
      remaining: designs(balance.remaining),
    };
  }

  /**
   * US-PAY-103 — display-only editable-design remaining count. Separate route (not merged
   * into usage/quota above) since it's a distinct concern with its own shape; AC3: computed
   * entirely server-side from real UsageRecord/composedDesigns data.
   */
  @Get('usage/quota/editable')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current editable-design remaining count for the organization' })
  async getEditableUsageQuota(@Req() req: any) {
    return this.usageLimitService.getEditableUsageQuotaForUser(req.user.id);
  }

  // US-LAUNCH-014 AC8 — cost-bearing route: EmailVerifiedGuard runs after the JWT guard.
  @Post()
  @UseGuards(AuthGuard('jwt'), EmailVerifiedGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Generate infographic from AI chat prompt' })
  async generateFromChat(@ValidatedBody(GenerateFromChatDto) dto: GenerateFromChatDto, @Req() req: any) {
    console.log('\n🟢 ========== GENERATION REQUEST RECEIVED ==========');
    // Ids and sizes only — never prompt text or listing facts (CLAUDE.md security / observability rules).
    console.log(`📝 [GenerationsController] user=${req.user.id} promptChars=${dto.prompt?.length ?? 0} orient=${dto.orientation}`);
    console.log('===================================================\n');
    const userId = req.user.id;
    const organizationId = req.user.organizationId ?? null;
    
    try {
      // Validate input
      if (!dto.prompt || dto.prompt.trim().length === 0) {
        throw new Error('Prompt is required and cannot be empty');
      }

      const result = await this.generationsService.generateFromChat(dto, userId, organizationId);
      console.log(`✅ [GenerationsController] Generation started: ${result.id}`);
      return result;
    } catch (error: any) {
      console.error(`❌ [GenerationsController] Generation failed:`, errorLogFields(error));
      throw error; // Let NestJS handle the error response
    }
  }

  @Get(':id/status')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get generation status' })
  async getStatus(@Param('id') id: string, @Req() req: any) {
    try {
      // US-EDIT-067 AC9 — scoped to the caller's organization (404 otherwise).
      return await this.generationsService.getStatus({ id: req.user.id }, id);
    } catch (error: any) {
      console.error(`❌ [GenerationsController] Status check failed:`, errorLogFields(error));
      throw error;
    }
  }

  @Get(':id/variations')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get generated variations' })
  async getVariations(@Param('id') id: string, @Req() req: any) {
    try {
      // US-EDIT-067 AC9 — scoped to the caller's organization (404 otherwise).
      return await this.generationsService.getVariations({ id: req.user.id }, id);
    } catch (error: any) {
      console.error(`❌ [GenerationsController] Get variations failed:`, errorLogFields(error));
      throw error;
    }
  }

  // US-LAUNCH-014 AC8 — cost-bearing route: EmailVerifiedGuard runs after the JWT guard.
  @Post(':id/regenerate')
  @UseGuards(AuthGuard('jwt'), EmailVerifiedGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Regenerate infographic with modifications' })
  async regenerate(@Param('id') id: string, @ValidatedBody(RegenerateDto) dto: RegenerateDto, @Req() req: any) {
    try {
      // US-EDIT-067 AC8 — the caller comes from the JWT; the service scopes the generation to their organization.
      return await this.generationsService.regenerate({ id: req.user.id }, id, dto.modifications || [], dto.style, dto.acknowledged === true);
    } catch (error: any) {
      console.error(`❌ [GenerationsController] Regenerate failed:`, errorLogFields(error));
      throw error;
    }
  }

  /**
   * POST /:id/compose
   *
   * Lazy layer extraction — called when the user presses "Edit elements" on a
   * design already placed on the canvas (US-EDIT-009; previously this was
   * reached from AI Chat's pre-generation Flat/Editable toggle).
   * Runs Ideogram Layerize-Text on the chosen variation, binds text blocks to canonical
   * listing fields, and returns a ComposedDesign for the client canvas loader (US-AI-032 T4).
   *
   * AC2 of US-AI-031b: extraction is lazy (on edit, not on generate).
   * AC8 of US-AI-032: verifyAndRepairV4JsonPrompt is NOT called on this path —
   * composeDesignForEdit() goes straight to layerize-text + mapBlocksToFields.
   */
  // US-LAUNCH-014 AC8 — cost-bearing route (Ideogram layerize-text): EmailVerifiedGuard
  // runs after the JWT guard.
  @Post(':id/compose')
  @UseGuards(AuthGuard('jwt'), EmailVerifiedGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Compose an editable design — runs lazy layer extraction on the chosen variation',
  })
  async composeDesign(
    @Param('id') id: string,
    @Body() body: { imageUrl: string },
    @Req() req: any,
  ) {
    try {
      // US-EDIT-067 AC9 — scoped to the caller's organization (404 otherwise).
      return await this.generationsService.getComposedDesign({ id: req.user.id }, id, body.imageUrl);
    } catch (error: any) {
      console.error(`❌ [GenerationsController] Compose failed:`, errorLogFields(error));
      throw error;
    }
  }
}

