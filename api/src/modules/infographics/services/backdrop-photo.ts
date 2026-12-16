/**
 * US-EDIT-062 AC1 — the listing photo a backdrop is made from, found and staged by the server.
 *
 * The browser never sends a photo URL or a `data:` image for a backdrop. The server takes the Property's first durable
 * listing photo (an https source that passes `isListingMedia`, the filter `properties.service.ts` uses; legacy refs that
 * are generation ids or inline data URLs are skipped) and stages it as an uploaded-photo reference: a UUID file in the
 * same directory `POST /infographics/upload-photo` writes to, which `ideogram.service.ts` reads.
 *
 * Only photos stored in this app's own bucket are staged. The server never fetches an arbitrary URL a listing record
 * holds (that would let a saved record point the API at any host), so a photo hosted elsewhere means the backdrop is
 * made without a photo, as when the Property has none. Logs carry ids and sizes only.
 */
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { randomUUID } from 'crypto';
import sharp from 'sharp';
import { isListingMedia, type ListingRecord } from '@shared/listingWorkflow';

/** Same directory as infographics.controller.ts and ideogram.service.ts — keep the three in step. */
export const PHOTO_UPLOADS_DIR = path.join(os.tmpdir(), 'ai-infographic-uploads');

/** Large enough for the image model's reference, small enough to keep the request light. */
const STAGED_MAX_EDGE = 2048;
/** The media upload limit (media.controller.ts) — anything larger did not come from our upload path. */
const STAGED_MAX_SOURCE_BYTES = 10 * 1024 * 1024;

export interface BackdropPhotoStore {
  download(key: string): Promise<Buffer>;
  upload(buffer: Buffer, key: string, contentType?: string): Promise<string>;
}

/** The Property's first durable listing photo: the saved record's gallery first, else the legacy `photoRefs`. */
export function firstListingPhoto(row: { record?: unknown; photoRefs?: string[] | null }): string | null {
  const record = row.record && typeof row.record === 'object' ? (row.record as Partial<ListingRecord>) : null;
  const sources = Array.isArray(record?.photos)
    ? record!.photos.map(photo => (photo && typeof photo === 'object' ? photo.src : undefined))
    : (row.photoRefs ?? []);
  for (const src of sources) {
    if (typeof src === 'string' && src && isListingMedia(src) && /^https:\/\//i.test(src)) return src;
  }
  return null;
}

/** The folder media.controller.ts uploads an owner's media to. */
export function mediaOwnerFolder(owner: string): string {
  return owner.replace(/[^a-zA-Z0-9_-]/g, '');
}

/** Where listing photos are uploaded (media.controller.ts). Nothing outside it is staged. */
const LISTING_MEDIA_PREFIX = 'design-media/';

/**
 * The object key of a listing upload served from this app's bucket (`R2_PUBLIC_URL`), or null for any other host or
 * any key outside the listing-media prefix. Dot segments are resolved by the URL parser before this check.
 */
export function ownStorageKey(src: string, publicBase = process.env.R2_PUBLIC_URL ?? '', owners?: readonly string[]): string | null {
  const base = publicBase.replace(/\/+$/, '');
  if (!/^https:\/\//i.test(base)) return null;
  let url: URL;
  let baseUrl: URL;
  try { url = new URL(src); baseUrl = new URL(base); } catch { return null; }
  if (url.origin !== baseUrl.origin || url.search || url.hash) return null;
  const basePath = baseUrl.pathname.replace(/\/+$/, '');
  if (!url.pathname.startsWith(`${basePath}/`)) return null;
  let key: string;
  try { key = decodeURIComponent(url.pathname.slice(basePath.length + 1)); } catch { return null; }
  if (!key.startsWith(LISTING_MEDIA_PREFIX)) return null;
  if (key.split('/').some(part => part === '' || part === '.' || part === '..') || key.includes('\\')) return null;
  // Only the caller's own uploads (media.controller.ts names the folder after the organization, or `user-<id>`).
  if (owners && !owners.some(owner => owner && key.startsWith(`${LISTING_MEDIA_PREFIX}${mediaOwnerFolder(owner)}/`))) return null;
  return key;
}

/**
 * Stages the listing photo as an uploaded-photo reference (`<uuid>.jpg`) and returns its id, or null when the Property
 * has no photo this server can stage. Never throws: a photo that cannot be read means a text-free run without one.
 */
export async function stageListingPhoto(
  src: string | null,
  store: BackdropPhotoStore | null | undefined,
  ids: { propertyId: string; organizationId: string; userId: string },
): Promise<string | null> {
  if (!src || !store) return null;
  const key = ownStorageKey(src, undefined, [ids.organizationId, `user-${ids.userId}`]);
  if (!key) {
    console.log(`🖼️ [BackdropPhoto] property=${ids.propertyId} photo=external staged=false`);
    return null;
  }
  try {
    const source = await store.download(key);
    if (source.length > STAGED_MAX_SOURCE_BYTES) {
      console.warn(`⚠️ [BackdropPhoto] property=${ids.propertyId} sourceBytes=${source.length} staged=false reason=too-large`);
      return null;
    }
    // Re-encode as JPEG: the reference reader accepts .jpg/.png only, and listing uploads may be WebP, GIF or AVIF.
    const jpeg = await sharp(source, { limitInputPixels: 50_000_000 })
      .rotate()
      .resize({ width: STAGED_MAX_EDGE, height: STAGED_MAX_EDGE, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 90 })
      .toBuffer();
    const photoId = `${randomUUID()}.jpg`;
    fs.mkdirSync(PHOTO_UPLOADS_DIR, { recursive: true });
    fs.writeFileSync(path.join(PHOTO_UPLOADS_DIR, photoId), jpeg);
    // The durable copy the reference reader tries first (US-INFRA-003). Non-fatal, like the upload-photo route.
    await store.upload(jpeg, `source-photos/${photoId}`, 'image/jpeg').catch((err: unknown) => {
      console.warn(`⚠️ [BackdropPhoto] property=${ids.propertyId} photoId=${photoId} durable=false error=${(err as Error)?.name ?? 'Error'}`);
    });
    console.log(`🖼️ [BackdropPhoto] property=${ids.propertyId} photoId=${photoId} sourceBytes=${source.length} stagedBytes=${jpeg.length}`);
    return photoId;
  } catch (err: unknown) {
    console.warn(`⚠️ [BackdropPhoto] property=${ids.propertyId} staged=false error=${(err as Error)?.name ?? 'Error'}`);
    return null;
  }
}
