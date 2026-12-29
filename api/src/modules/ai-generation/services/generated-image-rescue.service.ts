import { Inject, Injectable, type OnApplicationBootstrap, type OnModuleDestroy } from '@nestjs/common';
import { PrismaService } from '../../../common/services/prisma.service';
import { StorageService } from '../../storage/services/storage.service';
import { logGen } from '../../../common/utils/ai-gen-logger';
import { errorLogFields } from '../../../common/utils/log-privacy';
import { storeGeneratedImage } from './generated-image-storage';
import { composeCacheKey } from './compose-cache-key';
import { hasTemporaryImage, isTemporaryImageUrl, swapImageUrls, type SavedImage } from './temporary-image-url';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
/** The provider's links stop working about 24 hours after the run. */
export const PROVIDER_LINK_LIFETIME_MS = 24 * HOUR;
/** Waits before each attempt; the last one repeats until the link expires. */
export const RESCUE_DELAYS_MS = [MINUTE / 2, 2 * MINUTE, 10 * MINUTE, 30 * MINUTE, HOUR] as const;
/** Nobody is waiting for this copy, so it may take longer than the one made during the run. */
export const RESCUE_IMAGE_TIMEOUT_MS = 3 * MINUTE;
const WRITE_ATTEMPTS = 3;

type Json = Record<string, any>;

/**
 * US-EDIT-073 AC6 (owner decision 2026-12-20) — finishes saving images whose copy to our storage failed during the run.
 *
 * Such a run is delivered with the provider's link, which expires after about a day. This copies the image again in the
 * background and then replaces the link in the run and in saved designs that use it. It never calls the image provider's
 * generate API and never charges. Attempts live in memory; after a restart they are picked up again from the database.
 */
@Injectable()
export class GeneratedImageRescueService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  private stopped = false;

  constructor(
    @Inject(PrismaService) private prisma: PrismaService,
    @Inject(StorageService) private storage: StorageService,
  ) {}

  onApplicationBootstrap(): void {
    // Not awaited: a slow database must not hold up the start of the app.
    void this.resume();
  }

  onModuleDestroy(): void {
    this.stopped = true;
    this.timers.forEach((timer) => clearTimeout(timer));
    this.timers.clear();
  }

  /** Picks up recent runs that still hold a provider link, e.g. after a restart. */
  async resume(now = Date.now()): Promise<void> {
    if (!this.storage.isConfigured()) return;
    try {
      const rows = await this.prisma.infographic.findMany({
        where: {
          status: 'completed',
          createdAt: { gt: new Date(now - PROVIDER_LINK_LIFETIME_MS) },
          OR: [{ propertyData: { path: ['imagesUnsaved'], equals: true } }, { imageUrl: { contains: '://ideogram.ai/' } }],
        },
        select: { id: true },
      });
      for (const { id } of rows) this.schedule(id);
    } catch (err) {
      logGen({ generationId: 'all', event: 'storage:rescue:resume-failed', ...errorLogFields(err) }, 'warn');
    }
  }

  schedule(generationId: string, attempt = 0): void {
    if (this.stopped || this.timers.has(generationId)) return;
    const delay = RESCUE_DELAYS_MS[Math.min(attempt, RESCUE_DELAYS_MS.length - 1)];
    const timer = setTimeout(async () => {
      let outcome: 'done' | 'retry' = 'retry';
      try {
        outcome = await this.rescue(generationId);
      } catch (err) {
        logGen({ generationId, event: 'storage:rescue:error', ...errorLogFields(err) }, 'warn');
      }
      this.timers.delete(generationId);
      if (outcome === 'retry') this.schedule(generationId, attempt + 1);
    }, delay);
    timer.unref?.();
    this.timers.set(generationId, timer);
  }

  /** One attempt. `done` when nothing is left to save, or nothing more can be done. */
  async rescue(generationId: string, now = Date.now()): Promise<'done' | 'retry'> {
    const row = await this.prisma.infographic.findUnique({ where: { id: generationId } });
    const variations = (row?.propertyData as Json | null)?.variations;
    if (!row || !Array.isArray(variations)) return 'done';
    const unsaved = variations
      .map((v: Json, index: number) => ({ index, url: v?.imageUrl as unknown }))
      .filter((v): v is { index: number; url: string } => isTemporaryImageUrl(v.url));

    if (unsaved.length && now - row.createdAt.getTime() > PROVIDER_LINK_LIFETIME_MS) {
      logGen({ generationId, event: 'storage:rescue:expired', images: unsaved.length }, 'error');
      return 'done';
    }
    const results = await Promise.all(unsaved.map(async ({ index, url }) => {
      const stored = await storeGeneratedImage(this.storage, url, `infographics/${generationId}/image-v${index}.jpg`,
        (err) => logGen({ generationId, event: 'storage:rescue:warn', image: index, ...errorLogFields(err) }, 'warn'),
        undefined, RESCUE_IMAGE_TIMEOUT_MS);
      return stored.uploadedKey ? { from: url, to: stored.url } : null;
    }));
    const saved = results.filter((r): r is SavedImage => r !== null);
    if (saved.length) {
      if (!(await this.updateRun(generationId, saved))) return 'retry';
      await this.updateDesigns(row.organizationId, row.createdAt, saved);
      logGen({ generationId, event: 'storage:rescue:ok', images: saved.length });
    }
    return saved.length === unsaved.length ? 'done' : 'retry';
  }

  private async updateRun(id: string, saved: SavedImage[]): Promise<boolean> {
    return this.updateRow(id, (row) => {
      const data = swapImageUrls(row.propertyData as Json, saved);
      const { imagesUnsaved: _done, ...rest } = data;
      const left = data.variations.some((v: Json) => isTemporaryImageUrl(v?.imageUrl));
      const earlier = Array.isArray(data.savedImages) ? (row.propertyData as Json).savedImages as SavedImage[] : [];
      // An editable version already made is found by its image, so it must not be paid for twice.
      const cache = row.composedDesigns as Json | null;
      const moved = cache && Object.fromEntries(saved
        .filter(({ from }) => composeCacheKey(from) in cache)
        .map(({ from, to }) => [composeCacheKey(to), cache[composeCacheKey(from)]]));
      return {
        imageUrl: saved.find(({ from }) => from === row.imageUrl)?.to ?? row.imageUrl,
        // Kept so that a design saved later from an open editor gets the permanent link too.
        propertyData: { ...rest, ...(left ? { imagesUnsaved: true } : {}), savedImages: [...earlier, ...saved] },
        ...(moved && Object.keys(moved).length ? { composedDesigns: { ...cache, ...moved } } : {}),
      };
    });
  }

  private async updateDesigns(organizationId: string, since: Date, saved: SavedImage[]): Promise<void> {
    const designs = await this.prisma.infographic.findMany({
      where: { organizationId, aiModel: 'canvas-editor', updatedAt: { gte: since } },
      select: { id: true, propertyData: true },
    });
    for (const design of designs) {
      if (!hasTemporaryImage(design.propertyData, saved)) continue;
      const ok = await this.updateRow(design.id, (row) => ({
        imageUrl: swapImageUrls(row.imageUrl, saved), propertyData: swapImageUrls(row.propertyData, saved),
      }));
      if (!ok) logGen({ generationId: design.id, event: 'storage:rescue:design-busy' }, 'warn');
    }
  }

  /** Writes only over the version that was read, so a save made at the same moment is never lost. */
  private async updateRow(id: string, change: (row: any) => Json): Promise<boolean> {
    for (let attempt = 0; attempt < WRITE_ATTEMPTS; attempt++) {
      const row = await this.prisma.infographic.findUnique({ where: { id } });
      if (!row) return true;
      const { count } = await this.prisma.infographic.updateMany({ where: { id, updatedAt: row.updatedAt }, data: change(row) as any });
      if (count) return true;
    }
    return false;
  }
}
