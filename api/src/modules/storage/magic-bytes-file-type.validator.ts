import { FileTypeValidator, Logger } from '@nestjs/common';
import { loadEsm } from 'load-esm';

type FileTypeModule = { fileTypeFromBuffer(buffer: Uint8Array | ArrayBuffer): Promise<{ ext: string; mime: string } | undefined> };

const logger = new Logger('MagicBytesFileTypeValidator');
let fileType: Promise<FileTypeModule> | undefined;

/**
 * Loads `file-type` (ESM-only) by its bare name. Nest 11's FileTypeValidator passes
 * `require.resolve('file-type')` to import(); on Node >= 22.12 that resolves (via the
 * package's "module-sync" export) to a plain `D:\...` path, which import() rejects on
 * Windows (ERR_UNSUPPORTED_ESM_URL_SCHEME). Nest swallows that error and returns false,
 * so every valid image became a 400 locally. A bare specifier resolves on every Node and OS.
 * load-esm keeps a real import(); TypeScript would otherwise compile it to require() here.
 */
const loadFileType = (): Promise<FileTypeModule> => {
  fileType ??= loadEsm<FileTypeModule>('file-type').catch(error => {
    fileType = undefined; // retry on the next upload instead of caching the failure
    throw error;
  });
  return fileType;
};

/**
 * Drop-in for Nest's FileTypeValidator with the same magic-byte check: the detected type, never
 * the declared mimetype, must match `fileType`. A file with no recognisable signature, or a
 * failure to load the detector, is rejected (fails closed) and the failure is logged.
 */
export class MagicBytesFileTypeValidator extends FileTypeValidator {
  async isValid(file?: Parameters<FileTypeValidator['isValid']>[0]): Promise<boolean> {
    if (!file?.buffer || typeof file.mimetype !== 'string') return false;
    try {
      const { fileTypeFromBuffer } = await loadFileType();
      const detected = await fileTypeFromBuffer(file.buffer);
      return !!detected && !!detected.mime.match(this.validationOptions.fileType);
    } catch (error) {
      logger.error(JSON.stringify({ msg: 'file_type_detection_failed', error: error instanceof Error ? error.message : String(error) }));
      return false;
    }
  }
}
