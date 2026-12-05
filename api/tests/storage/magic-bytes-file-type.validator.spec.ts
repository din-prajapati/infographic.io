import { describe, expect, it } from 'vitest';
import { MagicBytesFileTypeValidator } from '../../src/modules/storage/magic-bytes-file-type.validator';

// 1×1 PNG and the 6-byte GIF89a signature: genuine magic bytes for the detector.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
const GIF = Buffer.concat([Buffer.from('GIF89a'), Buffer.alloc(32)]);
const file = (buffer: Buffer | undefined, mimetype = 'image/png') => ({ fieldname: 'file', originalname: 'photo', encoding: '7bit', size: buffer?.length ?? 0, mimetype, buffer }) as any;
const images = new MagicBytesFileTypeValidator({ fileType: /^image\/(jpeg|png|webp|gif|avif)$/ });

describe('MagicBytesFileTypeValidator (contract: the detected type, never the declared mimetype, decides)', () => {
  it('accepts a real PNG', async () => {
    expect(await images.isValid(file(PNG))).toBe(true);
  });
  it('rejects HTML declared as image/png', async () => {
    expect(await images.isValid(file(Buffer.from('<html><script>alert(1)</script></html>')))).toBe(false);
  });
  it('rejects a real image whose detected type is not allowed', async () => {
    expect(await new MagicBytesFileTypeValidator({ fileType: /^image\/png$/ }).isValid(file(GIF, 'image/png'))).toBe(false);
  });
  it('rejects a file without a buffer', async () => {
    expect(await images.isValid(file(undefined))).toBe(false);
  });
});
