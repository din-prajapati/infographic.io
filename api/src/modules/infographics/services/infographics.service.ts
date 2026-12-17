import { Injectable, NotFoundException, BadRequestException, Inject } from '@nestjs/common';
import { prisma } from '../../../database/prisma.client';
import { AiOrchestrator, photoOrChoiceRequired } from '../../ai-generation/services/ai-orchestrator.service';
import { TemplatesService } from '../../templates/services/templates.service';
import { GenerateInfographicDto } from '../dto/generate-infographic.dto';
import { UsageLimitService } from './usage-limit.service';

@Injectable()
export class InfographicsService {
  constructor(
    @Inject(AiOrchestrator) private aiOrchestrator: AiOrchestrator,
    @Inject(TemplatesService) private templatesService: TemplatesService,
    @Inject(UsageLimitService) private usageLimitService: UsageLimitService,
  ) {}

  async generate(dto: GenerateInfographicDto, userId: string, organizationId: string | null) {
    // US-EDIT-071 (ADR-007 §3): this old route has no way to carry a listing photo or the agent's choice to generate an
    // illustrative image — `dto.photos` never reaches the image prompt — so every request would get the "property
    // photo as full background" poster, a house the agent never chose. Refused first, before the organization lookup
    // or default-organization create, the usage check, the template, the row and any provider call. Ids only in logs.
    console.warn(JSON.stringify({ msg: 'legacy_generate_refused', code: 'photo_or_choice_required', userId }));
    throw photoOrChoiceRequired();
  }

  async findOne(id: string) {
    const infographic = await prisma.infographic.findUnique({
      where: { id },
      include: {
        template: true,
        usageRecord: true,
      },
    });

    if (!infographic) {
      throw new NotFoundException(`Infographic ${id} not found`);
    }

    // Ensure createdAt is properly serialized for frontend
    return {
      ...infographic,
      createdAt: infographic.createdAt instanceof Date ? infographic.createdAt.toISOString() : infographic.createdAt,
    };
  }

  async findByUser(userId: string) {
    const infographics = await prisma.infographic.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        template: {
          select: {
            name: true,
            category: true,
          },
        },
      },
    });

    // Ensure createdAt is properly serialized for frontend
    return infographics.map(inf => ({
      ...inf,
      createdAt: inf.createdAt instanceof Date ? inf.createdAt.toISOString() : inf.createdAt,
    }));
  }
}
