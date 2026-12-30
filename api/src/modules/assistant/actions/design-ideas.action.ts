import { errorLogFields } from '../../../common/utils/log-privacy';
import { Logger } from '@nestjs/common';
import { prisma } from '../../../database/prisma.client';
import { ideasSentence, propertyKind, rankIdeas, templateDeals, type IdeaListing } from '@shared/designIdeasFit';
import type { AssistantActionHandler } from './registry';

const logger = new Logger('DesignIdeasAction');
const object = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};

export const designIdeasAction: AssistantActionHandler = async function* ({ args, context, user, signal }) {
  if (signal.aborted) return;

  try {
    // Curated templates are shared with every authenticated caller, unlike user-owned designs.
    const rows = await prisma.infographic.findMany({
      where: { aiModel: 'canvas-template' },
      select: { id: true, propertyData: true },
      orderBy: { createdAt: 'asc' },
    });
    if (signal.aborted) return;

    const proven = rows.flatMap(row => {
      const design = object(object(row.propertyData).canvasDesign);
      if (design.proven !== true || typeof design.name !== 'string' || !design.name.trim()) return [];
      const canvas = object(design.canvasData);
      return [{ id: row.id, name: design.name, width: canvas.canvasWidth, height: canvas.canvasHeight, markets: design.markets, deals: templateDeals(design.transactions) }];
    });
    const { canvasWidth, canvasHeight } = context.design ?? {};
    const size = typeof canvasWidth === 'number' && Number.isFinite(canvasWidth) && canvasWidth > 0
      && typeof canvasHeight === 'number' && Number.isFinite(canvasHeight) && canvasHeight > 0
      ? { width: canvasWidth, height: canvasHeight } : null;
    // US-EDIT-083 AC3: the template this design was made from is never one of the ideas.
    const current = new Set([context.design?.sourceTemplateId, typeof object(args).currentTemplateId === 'string' ? object(args).currentTemplateId as string : undefined].filter(Boolean));
    const property = context.property;
    const listing: (IdeaListing & { type?: string; beds?: string }) | null = property ? {
      kind: propertyKind(`${property.type} ${property.name}`),
      deal: property.transaction === 'rent' ? 'rent' : property.transaction === 'sale' ? 'sale' : null,
      country: property.country?.trim() || null,
      type: property.type, beds: property.beds,
    } : null;
    const currentName = proven.find(template => current.has(template.id))?.name;
    const templates = rankIdeas(proven.filter(template => !current.has(template.id)), listing, size)
      .map(({ id, name }) => ({ id, name }));
    if (templates.length === 0) yield { type: 'text', text: 'No proven templates are available. Pick a template to get started.' };
    yield {
      type: 'result', actionId: 'design-ideas',
      data: {
        kind: 'design-ideas', templates,
        assumed: ideasSentence(listing, size),
        // US-EDIT-086 AC1: the template this design came from, so the card can say "Template: A → B".
        ...(currentName ? { currentTemplate: currentName } : {}),
      },
    };
  } catch (error) {
    if (signal.aborted) return;
    logger.error(JSON.stringify({ msg: 'assistant_templates_failed', actionId: 'design-ideas', userId: user.id, ...errorLogFields(error) }));
    yield { type: 'error', code: 'unavailable', message: 'Design ideas could not load templates. Please try again.' };
  }
  yield { type: 'done' };
};
