import type { StorageService } from '../../storage/services/storage.service';

export const GENERATED_IMAGE_STORAGE_TIMEOUT_MS = 20_000;

/** Provider generation is already paid for; rehosting may improve durability but must not hold delivery indefinitely. */
export async function storeGeneratedImage(
  storage: StorageService | undefined,
  sourceUrl: string,
  storageKey: string,
  onFailure: (error: unknown) => void,
  onOrphan?: (key: string) => void,
  timeoutMs: number = GENERATED_IMAGE_STORAGE_TIMEOUT_MS,
): Promise<{ url: string; uploadedKey: string | null }> {
  if (!storage || !sourceUrl || !storage.isConfigured()) return { url: sourceUrl, uploadedKey: null };

  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const error = new Error('Generated image storage timed out');
      controller.abort(error);
      reject(error);
    }, timeoutMs);
  });
  const store = async () => {
    const response = await fetch(sourceUrl, { signal: controller.signal });
    controller.signal.throwIfAborted();
    if (!response.ok) throw new Error(`fetch ${response.status} from provider CDN`);
    const buffer = Buffer.from(await response.arrayBuffer());
    controller.signal.throwIfAborted();
    const contentType = /\.png(\?|$)/i.test(sourceUrl) ? 'image/png' : 'image/jpeg';
    const url = await storage.upload(buffer, storageKey, contentType, controller.signal);
    if (controller.signal.aborted) {
      // A transport that ignores cancellation may still create an object after fallback. It must never replace the delivered URL.
      onOrphan?.(storageKey);
      controller.signal.throwIfAborted();
    }
    return { url, uploadedKey: storageKey };
  };

  try {
    return await Promise.race([store(), deadline]);
  } catch (error) {
    controller.abort();
    onFailure(error);
    return { url: sourceUrl, uploadedKey: null };
  } finally {
    clearTimeout(timer);
  }
}
