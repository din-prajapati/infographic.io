import { errorLogFields } from '../../../common/utils/log-privacy';
import { Logger } from '@nestjs/common';
import { prisma } from '../../../database/prisma.client';
import type { AssistantActionHandler } from './registry';

const logger = new Logger('DesignIdeasAction');
const object = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};

export const designIdeasAction: AssistantActionHandler = async function* ({ context, user, signal }) {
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
      return [{ id: row.id, name: design.name, width: canvas.canvasWidth, height: canvas.canvasHeight }];
    });
    const { canvasWidth, canvasHeight } = context.design ?? {};
    const hasSize = typeof canvasWidth === 'number' && Number.isFinite(canvasWidth) && canvasWidth > 0
      && typeof canvasHeight === 'number' && Number.isFinite(canvasHeight) && canvasHeight > 0;
    const matches = (template: typeof proven[number]) =>
      hasSize && template.width === canvasWidth && template.height === canvasHeight;
    const templates = [...proven.filter(matches), ...proven.filter(template => !matches(template))]
      .slice(0, 3)
      .map(({ id, name }) => ({ id, name }));

    if (templates.length === 0) yield { type: 'text', text: 'No proven templates are available. Pick a template to get started.' };
    yield {
      type: 'result', actionId: 'design-ideas',
      data: {
        kind: 'design-ideas', templates,
        assumed: hasSize
          ? 'Design directions from proven templates, preferring your current canvas size.'
          : 'Design directions from proven templates, because no current canvas size is available.',
      },
    };
  } catch (error) {
    if (signal.aborted) return;
    logger.error(JSON.stringify({ msg: 'assistant_templates_failed', actionId: 'design-ideas', userId: user.id, ...errorLogFields(error) }));
    yield { type: 'error', code: 'unavailable', message: 'Design ideas could not load templates. Please try again.' };
  }
  yield { type: 'done' };
};
