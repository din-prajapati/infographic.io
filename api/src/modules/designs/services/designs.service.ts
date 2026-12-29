import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { prisma } from '../../../database/prisma.client';
import { CreateDesignDto } from '../dto/create-design.dto';
import type { MarketId, PhotoSetId } from '@shared/locale';
import { normalizeTemplateTransactions } from '@shared/templateTransactions';
import { resolveTemplateForMarket } from './template-market';
import { hasTemporaryImage, swapImageUrls, type SavedImage } from '../../ai-generation/services/temporary-image-url';
import { LISTING_COUNTRIES } from '@shared/listingWorkflow';
import { legacyListingCountry } from '../../properties/properties.service';

@Injectable()
export class DesignsService {
  /**
   * The Property a saved V3 design is linked to: its *applied* listing (canvasData.v3Listing.appliedListingId), never
   * the pending selection. Linked only when that Property belongs to the caller's organization; otherwise null.
   * Stored on Infographic.propertyId (indexed) so property → designs lookups never scan canvas JSON.
   */
  private async linkedPropertyId(organizationId: string, canvasData: unknown): Promise<string | null> {
    const applied = (canvasData as { v3Listing?: { appliedListingId?: unknown } } | null | undefined)?.v3Listing?.appliedListingId;
    if (typeof applied !== 'string' || !applied || applied.length > 100) return null;
    const property = await prisma.property.findFirst({ where: { id: applied, organizationId }, select: { id: true } });
    return property?.id ?? null;
  }

  /**
   * US-EDIT-073 AC6 — an editor that was open while a generated image was being saved still holds the provider's
   * temporary link. Use the permanent one from the run, so the saved design doesn't lose its image a day later.
   */
  private async withSavedImages(organizationId: string, design: CreateDesignDto): Promise<CreateDesignDto> {
    if (!hasTemporaryImage([design.canvasData, design.thumbnail])) return design;
    const runs = await prisma.infographic.findMany({
      where: { organizationId, propertyData: { path: ['savedImages', '0', 'to'], string_starts_with: 'https://' } },
      select: { propertyData: true }, orderBy: { createdAt: 'desc' }, take: 100,
    });
    const saved = runs.flatMap(run => (run.propertyData as { savedImages?: SavedImage[] } | null)?.savedImages ?? []);
    return { ...design, canvasData: swapImageUrls(design.canvasData, saved), thumbnail: swapImageUrls(design.thumbnail, saved) };
  }

  /**
   * Create or update a design
   * Uses Infographic model to store canvas designs
   */
  async save(userId: string, organizationId: string, input: CreateDesignDto, designId?: string) {
    const designDto = await this.withSavedImages(organizationId, input);
    // Get or create a default template for canvas designs
    const defaultTemplate = await prisma.template.findFirst({
      where: { category: 'listing', isActive: true },
    });

    if (!defaultTemplate) {
      throw new BadRequestException('No default template found');
    }

    if (designId) {
      // Update existing design
      const existing = await prisma.infographic.findFirst({
        where: {
          id: designId,
          userId,
        },
      });

      if (!existing) {
        throw new NotFoundException(`Design ${designId} not found`);
      }

      const existingCanvasDesign = (existing.propertyData as any)?.canvasDesign || {};
      const propertyId = await this.linkedPropertyId(organizationId, designDto.canvasData);
      const updated = await prisma.infographic.update({
        where: { id: designId },
        data: {
          propertyId,
          propertyData: {
            ...(existing.propertyData as any || {}),
            canvasDesign: {
              name: designDto.name,
              type: designDto.type,
              category: designDto.category,
              thumbnail: designDto.thumbnail,
              canvasData: designDto.canvasData,
              tags: designDto.tags,
              // Preserve existing visibility if not explicitly provided in the update
              visibility: designDto.visibility ?? existingCanvasDesign.visibility ?? 'private',
              // Only the seed may grant trusted template metadata, never a request.
              version: existingCanvasDesign.version,
              proven: existingCanvasDesign.proven,
              sourceTemplateId: designDto.sourceTemplateId ?? existingCanvasDesign.sourceTemplateId,
              sourceTemplateVersion: designDto.sourceTemplateVersion ?? existingCanvasDesign.sourceTemplateVersion,
            },
          },
        },
      });

      const canvasDesign = (updated.propertyData as any)?.canvasDesign;
      return {
        id: updated.id,
        name: canvasDesign.name,
        type: canvasDesign.type || 'design',
        category: canvasDesign.category,
        thumbnail: canvasDesign.thumbnail,
        canvasData: canvasDesign.canvasData,
        tags: canvasDesign.tags,
        visibility: canvasDesign.visibility || 'private',
        version: canvasDesign.version,
        proven: canvasDesign.proven,
        sourceTemplateId: canvasDesign.sourceTemplateId,
        sourceTemplateVersion: canvasDesign.sourceTemplateVersion,
        createdAt: updated.createdAt instanceof Date ? updated.createdAt.toISOString() : String(updated.createdAt),
        updatedAt: updated.updatedAt instanceof Date ? updated.updatedAt.toISOString() : String(updated.updatedAt),
      };
    } else {
      // Create new design
      const propertyId = await this.linkedPropertyId(organizationId, designDto.canvasData);
      const created = await prisma.infographic.create({
        data: {
          userId,
          organizationId,
          propertyId,
          templateId: defaultTemplate.id,
          propertyData: {
            canvasDesign: {
              name: designDto.name,
              type: designDto.type,
              category: designDto.category,
              thumbnail: designDto.thumbnail,
              canvasData: designDto.canvasData,
              tags: designDto.tags,
              visibility: designDto.visibility ?? 'private',
              sourceTemplateId: designDto.sourceTemplateId,
              sourceTemplateVersion: designDto.sourceTemplateVersion,
            },
          },
          imageUrl: designDto.thumbnail || '',
          aiModel: 'canvas-editor',
          status: 'completed',
        },
      });

      const canvasDesign = (created.propertyData as any)?.canvasDesign;
      return {
        id: created.id,
        name: canvasDesign.name,
        type: canvasDesign.type || 'design',
        category: canvasDesign.category,
        thumbnail: canvasDesign.thumbnail,
        canvasData: canvasDesign.canvasData,
        tags: canvasDesign.tags,
        visibility: canvasDesign.visibility || 'private',
        version: canvasDesign.version,
        proven: canvasDesign.proven,
        sourceTemplateId: canvasDesign.sourceTemplateId,
        sourceTemplateVersion: canvasDesign.sourceTemplateVersion,
        createdAt: created.createdAt instanceof Date ? created.createdAt.toISOString() : String(created.createdAt),
        updatedAt: created.updatedAt instanceof Date ? created.updatedAt.toISOString() : String(created.updatedAt),
      };
    }
  }

  /**
   * Get all designs/templates for a user (canvas-editor rows only — user-owned)
   */
  async findAll(userId: string) {
    const infographics = await prisma.infographic.findMany({
      where: {
        userId,
        aiModel: 'canvas-editor',
      },
      orderBy: { createdAt: 'desc' },
      include: { property: { select: { record: true, locale: true, currency: true } } },
    });

    const designs = infographics.map(inf => {
      const canvasDesign = (inf.propertyData as any)?.canvasDesign;
      if (!canvasDesign) return null;
      const recordCountry = (inf.property?.record as { property?: { country?: unknown } } | null)?.property?.country;
      const country = inf.property
        ? typeof recordCountry === 'string' && (LISTING_COUNTRIES as readonly string[]).includes(recordCountry)
          ? recordCountry : legacyListingCountry(inf.property)
        : undefined;

      return {
        id: inf.id,
        name: canvasDesign.name,
        type: canvasDesign.type || 'design',
        category: canvasDesign.category,
        thumbnail: canvasDesign.thumbnail,
        canvasData: canvasDesign.canvasData,
        tags: canvasDesign.tags,
        visibility: canvasDesign.visibility || 'private',
        version: canvasDesign.version,
        proven: canvasDesign.proven,
        sourceTemplateId: canvasDesign.sourceTemplateId,
        sourceTemplateVersion: canvasDesign.sourceTemplateVersion,
        ...(inf.property ? { country } : {}),
        createdAt: inf.createdAt instanceof Date ? inf.createdAt.toISOString() : String(inf.createdAt),
        updatedAt: inf.updatedAt instanceof Date ? inf.updatedAt.toISOString() : String(inf.updatedAt),
      };
    }).filter(Boolean);

    return designs;
  }

  /**
   * Get all admin-curated templates (canvas-template rows — not user-owned).
   * These are created exclusively by the seed-premium-templates migration script
   * and are visible to all authenticated users.
   */
  async findAdminCuratedTemplates(market?: MarketId) {
    const infographics = await prisma.infographic.findMany({
      where: { aiModel: 'canvas-template' },
      orderBy: { createdAt: 'asc' },
    });

    return infographics.map(inf => {
      const canvasDesign = (inf.propertyData as any)?.canvasDesign;
      if (!canvasDesign) return null;
      // Rows predating market metadata remain available in every market.
      if (market && Array.isArray(canvasDesign.markets) && !canvasDesign.markets.includes(market)) return null;
      const transactions = normalizeTemplateTransactions(canvasDesign.transactions);

      return resolveTemplateForMarket({
        id: inf.id,
        name: canvasDesign.name,
        type: (canvasDesign.type || 'template') as string,
        category: canvasDesign.category as string | undefined,
        thumbnail: canvasDesign.thumbnail as string | undefined,
        canvasData: canvasDesign.canvasData,
        tags: canvasDesign.tags as string[] | undefined,
        visibility: 'admin_curated' as const,
        version: canvasDesign.version ?? 1,
        proven: canvasDesign.proven ?? false,
        description: canvasDesign.description as string | undefined,
        badge: canvasDesign.badge as string | undefined,
        markets: canvasDesign.markets as MarketId[] | undefined,
        photoSets: canvasDesign.photoSets as Partial<Record<PhotoSetId, Record<string, string>>> | undefined,
        ...(transactions ? { transactions } : {}),
        createdAt: inf.createdAt instanceof Date ? inf.createdAt.toISOString() : String(inf.createdAt),
        updatedAt: inf.updatedAt instanceof Date ? inf.updatedAt.toISOString() : String(inf.updatedAt),
      }, market);
    }).filter(Boolean);
  }

  /**
   * Get a design/template by ID.
   * Checks the user's own canvas-editor records first; falls back to
   * admin_curated canvas-template rows (visible to all authenticated users).
   */
  async findOne(id: string, userId: string, market?: MarketId) {
    const infographic = await prisma.infographic.findFirst({
      where: {
        id,
        OR: [
          // User's own design or template
          { userId, aiModel: 'canvas-editor' },
          // Admin-curated template — visible to all authenticated users
          { aiModel: 'canvas-template' },
        ],
      },
    });

    if (!infographic) {
      throw new NotFoundException(`Design ${id} not found`);
    }

    const canvasDesign = (infographic.propertyData as any)?.canvasDesign;
    if (!canvasDesign) {
      throw new NotFoundException(`Design ${id} has no canvas data`);
    }

    const template = {
      id: infographic.id,
      name: canvasDesign.name,
      type: canvasDesign.type || 'design',
      category: canvasDesign.category,
      thumbnail: canvasDesign.thumbnail,
      canvasData: canvasDesign.canvasData,
      tags: canvasDesign.tags,
      visibility: canvasDesign.visibility || 'private',
      version: canvasDesign.version,
      proven: canvasDesign.proven,
      sourceTemplateId: canvasDesign.sourceTemplateId,
      sourceTemplateVersion: canvasDesign.sourceTemplateVersion,
      description: canvasDesign.description,
      badge: canvasDesign.badge,
      createdAt: infographic.createdAt instanceof Date ? infographic.createdAt.toISOString() : String(infographic.createdAt),
      updatedAt: infographic.updatedAt instanceof Date ? infographic.updatedAt.toISOString() : String(infographic.updatedAt),
    };
    if (infographic.aiModel !== 'canvas-template') return template;
    const transactions = normalizeTemplateTransactions(canvasDesign.transactions);
    return resolveTemplateForMarket({
      ...template,
      markets: canvasDesign.markets as MarketId[] | undefined,
      photoSets: canvasDesign.photoSets as Partial<Record<PhotoSetId, Record<string, string>>> | undefined,
      ...(transactions ? { transactions } : {}),
    }, market);
  }

  /**
   * Delete a design
   */
  async delete(id: string, userId: string) {
    const infographic = await prisma.infographic.findFirst({
      where: {
        id,
        userId,
        aiModel: 'canvas-editor',
      },
    });

    if (!infographic) {
      throw new NotFoundException(`Design ${id} not found`);
    }

    // ADR-005 rule 5 (US-EDIT-059): deleting a design deletes its Asks with their messages (cascade). Asks are the
    // caller's own; panel conversations stay in the person's history.
    await prisma.$transaction([
      prisma.assistantConversation.deleteMany({ where: { designId: id, userId, surface: 'ask' } }),
      prisma.infographic.delete({ where: { id } }),
    ]);

    return { success: true };
  }
}

