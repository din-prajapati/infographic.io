import { Injectable, Logger } from '@nestjs/common';
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';

/**
 * US-INFRA-001 — the single place this codebase talks to object storage.
 *
 * Cloudflare R2 speaks the S3 API, so `@aws-sdk/client-s3` is the client; the only R2-specific
 * parts are the endpoint (derived from the account id) and `region: 'auto'`, which R2 requires
 * because it has no regions in the AWS sense.
 *
 * Workspace saves can roll back objects created by that same request when persistence is rejected.
 * remove() is internal: there is no public delete route and saved/shared media is never collected here.
 *
 * ## Why the client is lazy
 *
 * `getPublicUrl()` must work with no network and no credentials (AC2), and it is the method the
 * pricing/rendering paths would reach for. Constructing `S3Client` eagerly in the constructor
 * would make this service unconstructable in any environment where R2 is unprovisioned — which
 * is every environment today, since the human task only just completed. The client is built on
 * first `upload()` instead, so an unconfigured deployment fails at the point it actually tries
 * to store something, not at boot.
 */
@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private client: S3Client | null = null;

  isConfigured(): boolean {
    return ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET_NAME', 'R2_PUBLIC_URL']
      .every(key => !!process.env[key]?.trim());
  }

  /** Built on first use — see the class doc on why this is not done in the constructor. */
  private getClient(): S3Client {
    if (this.client) return this.client;

    const accountId = process.env.R2_ACCOUNT_ID;
    const accessKeyId = process.env.R2_ACCESS_KEY_ID;
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;

    const missing = [
      !accountId && 'R2_ACCOUNT_ID',
      !accessKeyId && 'R2_ACCESS_KEY_ID',
      !secretAccessKey && 'R2_SECRET_ACCESS_KEY',
    ].filter(Boolean);

    if (missing.length > 0) {
      // Named explicitly rather than letting the SDK fail with a generic credentials error —
      // "R2 is not configured" is a much faster thing to read at 2am than "Resolved credential
      // object is not valid".
      throw new Error(
        `StorageService cannot upload: R2 is not configured (missing ${missing.join(', ')}). ` +
          `See docs/setup/CLOUDFLARE_R2_SETUP.md.`,
      );
    }

    this.client = new S3Client({
      // R2 has no regions; 'auto' is what Cloudflare's S3 compatibility layer expects.
      region: 'auto',
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: accessKeyId as string, secretAccessKey: secretAccessKey as string },
    });
    return this.client;
  }

  /**
   * Store a buffer and return the permanent, Buildographic-owned URL it is served from.
   *
   * Re-throws on failure (AC3) rather than returning null or a sentinel. Callers decide what a
   * storage failure means for them — `US-INFRA-002` degrades to the provider's own URL rather
   * than failing a generation, and that is its decision to make, not this service's. A method
   * that silently swallowed the error would take that choice away and make the fallback
   * indistinguishable from success.
   */
  async upload(buffer: Buffer, key: string, contentType?: string, abortSignal?: AbortSignal): Promise<string> {
    const bucket = process.env.R2_BUCKET_NAME;
    if (!bucket) {
      throw new Error(
        'StorageService cannot upload: R2_BUCKET_NAME is not set. See docs/setup/CLOUDFLARE_R2_SETUP.md.',
      );
    }

    await this.getClient().send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: buffer,
        // TC-INFRA-001-04: an absent contentType must not become `undefined` on the object —
        // R2 would serve it with no Content-Type and browsers would download rather than render.
        ContentType: contentType ?? 'application/octet-stream',
      }),
      ...(abortSignal ? [{ abortSignal }] : []),
    );

    return this.getPublicUrl(key);
  }

  /**
   * Read an object back out of R2.
   *
   * Added by US-INFRA-003, which needs the source photo back on the server to attach to the
   * Ideogram request. `US-INFRA-001` deliberately shipped only `upload()`/`getPublicUrl()`, and
   * `delete()`/`list()` are still out of scope — this is the one addition an actual consumer
   * demanded, rather than a capability added speculatively.
   *
   * Goes through the authenticated S3 API rather than fetching `getPublicUrl(key)`. Both would
   * work today because the bucket is public-read, but a source photo is a customer's own upload
   * rather than a marketing asset they intend to publish — reading it should not depend on it
   * being world-readable. If the bucket is ever split or made private, this keeps working.
   *
   * Re-throws on failure, like `upload()`: the caller decides what a miss means.
   */
  async download(key: string): Promise<Buffer> {
    const bucket = process.env.R2_BUCKET_NAME;
    if (!bucket) {
      throw new Error(
        'StorageService cannot download: R2_BUCKET_NAME is not set. See docs/setup/CLOUDFLARE_R2_SETUP.md.',
      );
    }

    const res = await this.getClient().send(
      new GetObjectCommand({ Bucket: bucket, Key: key }),
    );
    if (!res.Body) throw new Error(`R2 returned no body for key "${key}"`);

    // transformToByteArray() is the SDK's own stream collector — avoids hand-rolling stream
    // buffering, which differs between Node streams and web streams across SDK versions.
    const bytes = await (res.Body as { transformToByteArray: () => Promise<Uint8Array> })
      .transformToByteArray();
    return Buffer.from(bytes);
  }

  /** Internal rollback only; callers must own the just-created key. */
  async remove(key: string): Promise<void> {
    const bucket = process.env.R2_BUCKET_NAME;
    if (!bucket) throw new Error('StorageService cannot remove: R2_BUCKET_NAME is not set.');
    await this.getClient().send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
  }

  /**
   * The public URL an object key is served from. Synchronous, no network call (AC2) — it is
   * string concatenation against `R2_PUBLIC_URL`, which differs per environment (the production
   * custom domain, the staging r2.dev host).
   *
   * The trailing-slash strip is not decoration: `R2_PUBLIC_URL` is human-entered into an env
   * file, and a trailing slash would produce `//` in every asset URL the product emits.
   */
  getPublicUrl(key: string): string {
    const base = (process.env.R2_PUBLIC_URL ?? '').replace(/\/+$/, '');
    const cleanKey = key.replace(/^\/+/, '');
    return `${base}/${cleanKey}`;
  }
}
