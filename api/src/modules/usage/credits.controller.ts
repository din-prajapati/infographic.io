import { Controller, Get, Inject, NotFoundException, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { Request } from 'express';
import { CreditsService, type CreditBalance } from './credits.service';
import type { QualityTierAccess } from '@shared/quality';
import { UsageLimitService } from '../infographics/services/usage-limit.service';

type AuthedUser = { id: string };

/** US-PAY-126 — the signed-in user's organization balance. The organization always comes from the session. */
@Controller('usage')
@UseGuards(AuthGuard('jwt'))
export class CreditsController {
  private readonly limits = new UsageLimitService();

  constructor(@Inject(CreditsService) private readonly credits: CreditsService) {}

  @Get('credits')
  async getCredits(@Req() req: Request): Promise<CreditBalance> {
    const user = req.user as AuthedUser;
    const organizationId = await this.limits.resolveOrganizationIdForUser(user.id).catch(() => null);
    if (!organizationId) throw new NotFoundException();
    return this.credits.balance(organizationId);
  }

  /** US-PAY-128 — each quality tier on sale: in the plan, or trials left, and the plan it starts on. */
  @Get('quality')
  async getQuality(@Req() req: Request): Promise<{ tiers: QualityTierAccess[] }> {
    const user = req.user as AuthedUser;
    const organizationId = await this.limits.resolveOrganizationIdForUser(user.id).catch(() => null);
    if (!organizationId) throw new NotFoundException();
    return { tiers: await this.credits.tierAccess(organizationId) };
  }
}
