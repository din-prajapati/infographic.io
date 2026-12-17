/**
 * US-EDIT-072 — AI provenance metadata in exported PNGs (ADR-007 §4.3).
 *
 *   TC-EDIT-072-01  one valid iTXt XMP chunk right after IHDR; every CRC correct; the image data untouched
 *   TC-EDIT-072-02  an AI image with its label OFF still gets the packet
 *   TC-EDIT-072-03  no AI image, or a thumbnail → no packet
 *   TC-EDIT-072-04  no provider/model name, ids, address or price in the packet
 *   TC-EDIT-072-06  the exported audit event carries provenance: 'xmp' when the packet was written
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { crc32 } from 'node:zlib';

const { recordEvent } = vi.hoisted(() => ({ recordEvent: vi.fn() }));
vi.mock('../api', async original => ({ ...(await original<typeof import('../api')>()), aiImageAuditsApi: { recordEvent } }));

import { addXmpToPng, buildProvenanceXmp, PROVENANCE_DESCRIPTIONS, withAiProvenance, writesProvenance, DIGITAL_SOURCE_TYPE } from '../exportProvenance';
import { recordAiLabelExport } from '../../components/editor/v3/AiImageLabel';
import type { CanvasElement, ImageElement } from '../canvasTypes';

// A valid 1×1 PNG.
const PNG_1x1 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const dataUrl = `data:image/png;base64,${PNG_1x1}`;
const bytesOf = (url: string) => Uint8Array.from(Buffer.from(url.slice('data:image/png;base64,'.length), 'base64'));

function chunks(png: Uint8Array) {
  const out: { type: string; data: Uint8Array; crcOk: boolean }[] = [];
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  for (let i = 8; i < png.length;) {
    const length = view.getUint32(i);
    const typeAndData = png.subarray(i + 4, i + 8 + length);
    out.push({ type: Buffer.from(png.subarray(i + 4, i + 8)).toString('latin1'), data: png.subarray(i + 8, i + 8 + length), crcOk: crc32(typeAndData) === view.getUint32(i + 8 + length) });
    i += 12 + length;
  }
  return out;
}
const xmpOf = (png: Uint8Array) => {
  const itxt = chunks(png).find(c => c.type === 'iTXt');
  return itxt ? Buffer.from(itxt.data).toString('utf8') : null;
};

const image = (kind: ImageElement['aiLabel'] extends infer L ? L extends { kind: infer K } ? K : never : never, patch: Partial<ImageElement> = {}): ImageElement => ({
  id: `img-${kind}`, type: 'image', name: 'Image', x: 0, y: 0, width: 10, height: 10, rotation: 0, opacity: 1, zIndex: 1, visible: true, locked: false,
  src: 'https://cdn.example.test/x.jpg', cornerRadius: 0, flipHorizontal: false, flipVertical: false, colorOverlay: null,
  filters: { brightness: 100, contrast: 100, saturation: 100 }, aiLabel: { kind, on: true, auditId: 'audit-secret-123' }, ...patch,
}) as ImageElement;
const plain = { ...image('illustrative'), id: 'plain', aiLabel: undefined } as ImageElement;

beforeEach(() => { recordEvent.mockReset().mockResolvedValue({ stored: true }); });

describe('exportProvenance', () => {
  it('TC-EDIT-072-01 inserts one valid iTXt XMP chunk right after IHDR; every CRC is correct; other chunks unchanged', () => {
    const before = bytesOf(dataUrl);
    const after = bytesOf(withAiProvenance(dataUrl, [image('illustrative-property')]));
    const list = chunks(after);
    expect(list.map(c => c.type)).toEqual(['IHDR', 'iTXt', 'IDAT', 'IEND']);
    expect(list.every(c => c.crcOk)).toBe(true);
    expect(Buffer.from(list[1].data.subarray(0, 18)).toString('latin1')).toBe('XML:com.adobe.xmp\0');
    expect(Array.from(list[1].data.subarray(18, 22))).toEqual([0, 0, 0, 0]); // uncompressed, no language or translation
    expect(chunks(before).filter(c => c.type !== 'iTXt').map(c => Buffer.from(c.data).toString('hex')))
      .toEqual(list.filter(c => c.type !== 'iTXt').map(c => Buffer.from(c.data).toString('hex')));
    expect(after.length - before.length).toBeLessThan(2048);
    const xmp = xmpOf(after)!;
    expect(xmp).toContain(`Iptc4xmpExt:DigitalSourceType="${DIGITAL_SOURCE_TYPE.composite}"`);
    expect(DIGITAL_SOURCE_TYPE.composite).toBe('http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia');
    expect(xmp).toContain('xmp:CreatorTool="Buildographic"');
    expect(xmp).toContain('<rdf:li xml:lang="x-default">Contains an illustrative image made with AI. It is not a photo of the actual property.</rdf:li>');
  });

  it('uses the exact description per kind, joined in the fixed order, each once', () => {
    expect(PROVENANCE_DESCRIPTIONS).toEqual({
      'illustrative-property': 'Contains an illustrative image made with AI. It is not a photo of the actual property.',
      illustrative: 'Contains an illustrative image made with AI.',
      'digitally-enhanced': 'Contains a photo that was digitally enhanced with AI.',
      'virtually-staged': 'Contains a photo that was virtually staged with AI.',
    });
    const xmp = buildProvenanceXmp(['virtually-staged', 'illustrative-property', 'virtually-staged', 'digitally-enhanced']);
    expect(xmp).toContain('Contains an illustrative image made with AI. It is not a photo of the actual property. Contains a photo that was digitally enhanced with AI. Contains a photo that was virtually staged with AI.');
  });

  it('TC-EDIT-072-02 an AI image whose label is OFF still gets the packet', () => {
    const elements = [image('digitally-enhanced', { aiLabel: { kind: 'digitally-enhanced', on: false, auditId: 'a' } })];
    expect(writesProvenance(elements)).toBe(true);
    expect(xmpOf(bytesOf(withAiProvenance(dataUrl, elements)))).toContain('digitally enhanced');
  });

  it('TC-EDIT-072-03 no AI image, a hidden AI image only, a thumbnail, or a non-PNG → unchanged, no packet', () => {
    expect(withAiProvenance(dataUrl, [plain])).toBe(dataUrl);
    expect(withAiProvenance(dataUrl, [image('illustrative', { visible: false })])).toBe(dataUrl);
    expect(withAiProvenance(dataUrl, [image('illustrative')], { thumbnail: true })).toBe(dataUrl);
    const jpeg = 'data:image/jpeg;base64,/9j/4AAQ';
    expect(withAiProvenance(jpeg, [image('illustrative')])).toBe(jpeg);
    expect(addXmpToPng(Uint8Array.from([1, 2, 3]), 'x')).toEqual(Uint8Array.from([1, 2, 3]));
  });

  it('TC-EDIT-072-04 the packet carries no provider or model name, ids, names, address or price', () => {
    const designed = image('illustrative-property', { name: '12 Carter Road ₹4.2 Cr', aiSourceUrl: 'https://ideogram.ai/api/images/abc', src: 'https://cdn.example.test/v.jpg' } as Partial<ImageElement>);
    const xmp = xmpOf(bytesOf(withAiProvenance(dataUrl, [designed])))!;
    for (const forbidden of ['ideogram', 'openai', 'gemini', 'gpt', 'audit-secret-123', 'img-', 'Carter', '4.2', 'cdn.example']) {
      expect(xmp.toLowerCase()).not.toContain(forbidden.toLowerCase());
    }
  });

  it('TC-EDIT-072-06 the exported event records provenance: xmp when the packet was written, and not otherwise', () => {
    recordAiLabelExport([image('illustrative-property')], 'png');
    expect(recordEvent).toHaveBeenLastCalledWith('audit-secret-123', expect.objectContaining({ type: 'exported', format: 'png', provenance: 'xmp' }));
    recordEvent.mockClear();
    recordAiLabelExport([image('illustrative-property')], 'jpg');
    expect(recordEvent.mock.calls[0][1]).not.toHaveProperty('provenance');
    recordEvent.mockClear();
    recordAiLabelExport([image('illustrative-property', { visible: false })], 'png');
    expect(recordEvent.mock.calls[0][1]).not.toHaveProperty('provenance');
  });
});
