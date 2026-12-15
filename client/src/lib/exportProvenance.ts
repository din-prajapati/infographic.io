/**
 * US-EDIT-072 (ADR-007 §4.3; from the US-EDIT-070 spike, owner decision 2026-12-15) — unsigned provenance metadata
 * for exported PNGs, so disclosure survives removal of the visible label. Signed Content Credentials (C2PA) come later,
 * only when a portal or regulator asks.
 *
 * Adds one XMP packet (PNG iTXt chunk "XML:com.adobe.xmp", right after IHDR) carrying the IPTC
 * `Iptc4xmpExt:DigitalSourceType` for a design that contains an AI image, `xmp:CreatorTool` "Buildographic" and a
 * plain-language description. No provider or model name (ADR-006 rule 9). Pure: bytes in, bytes out.
 */
import type { AiImageLabelKind, CanvasElement, ImageElement } from './canvasTypes';

export const DIGITAL_SOURCE_TYPE = {
  /** The whole file is one generated image. */
  generated: 'http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia',
  /** A design that combines a generated or AI-edited image with other content (our usual case). */
  composite: 'http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia',
} as const;

/** One sentence per label kind; several kinds join in this order (US-EDIT-072 T1). No ids, names or listing facts. */
export const PROVENANCE_DESCRIPTIONS: Readonly<Record<AiImageLabelKind, string>> = Object.freeze({
  'illustrative-property': 'Contains an illustrative image made with AI. It is not a photo of the actual property.',
  illustrative: 'Contains an illustrative image made with AI.',
  'digitally-enhanced': 'Contains a photo that was digitally enhanced with AI.',
  'virtually-staged': 'Contains a photo that was virtually staged with AI.',
});
const KIND_ORDER = Object.keys(PROVENANCE_DESCRIPTIONS) as AiImageLabelKind[];

/** The AI images in a design: every visible image with an `aiLabel`, whether its visible label is on or off. */
export function aiImagesIn(elements: CanvasElement[]): ImageElement[] {
  return elements.filter((el): el is ImageElement => el.type === 'image' && el.visible && !!el.aiLabel);
}
/** Whether a PNG export of these elements carries the packet (the same rule `withAiProvenance` applies). */
export const writesProvenance = (elements: CanvasElement[]): boolean => aiImagesIn(elements).length > 0;

const xmlEscape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function buildProvenanceXmp(kinds: AiImageLabelKind[], composite = true): string {
  const present = new Set(kinds);
  const description = KIND_ORDER.filter(kind => present.has(kind)).map(kind => PROVENANCE_DESCRIPTIONS[kind]).join(' ');
  return `<?xpacket begin="﻿" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
 <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
  <rdf:Description rdf:about=""
    xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/"
    xmlns:xmp="http://ns.adobe.com/xap/1.0/"
    xmlns:dc="http://purl.org/dc/elements/1.1/"
    Iptc4xmpExt:DigitalSourceType="${composite ? DIGITAL_SOURCE_TYPE.composite : DIGITAL_SOURCE_TYPE.generated}"
    xmp:CreatorTool="Buildographic">
   <dc:description><rdf:Alt><rdf:li xml:lang="x-default">${xmlEscape(description)}</rdf:li></rdf:Alt></dc:description>
  </rdf:Description>
 </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;
}

// ── PNG chunk writing ──────────────────────────────────────────────────────────────────────────────────────────
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; table[n] = c >>> 0; }
  return table;
})();
function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  const typeAndData = new Uint8Array(4 + data.length);
  typeAndData.set(new TextEncoder().encode(type), 0);
  typeAndData.set(data, 4);
  out.set(typeAndData, 4);
  view.setUint32(8 + data.length, crc32(typeAndData));
  return out;
}

/** Inserts the XMP packet as an uncompressed iTXt chunk after IHDR. Leaves the input unchanged if it isn't a PNG. */
export function addXmpToPng(png: Uint8Array, xmp: string): Uint8Array {
  if (png.length < 33 || SIGNATURE.some((b, i) => png[i] !== b)) return png;
  const ihdrLength = new DataView(png.buffer, png.byteOffset).getUint32(8);
  const afterIhdr = 8 + 12 + ihdrLength;
  const encoder = new TextEncoder();
  const keyword = encoder.encode('XML:com.adobe.xmp');
  const text = encoder.encode(xmp);
  // keyword \0 compressionFlag(0) compressionMethod(0) languageTag \0 translatedKeyword \0 text
  const data = new Uint8Array(keyword.length + 5 + text.length);
  data.set(keyword, 0);
  data.set([0, 0, 0, 0, 0], keyword.length);
  data.set(text, keyword.length + 5);
  const itxt = chunk('iTXt', data);
  const out = new Uint8Array(png.length + itxt.length);
  out.set(png.subarray(0, afterIhdr), 0);
  out.set(itxt, afterIhdr);
  out.set(png.subarray(afterIhdr), afterIhdr + itxt.length);
  return out;
}

/** Data URL in, data URL out: adds provenance only to a PNG of a design with an AI image, never to a thumbnail. */
export function withAiProvenance(dataUrl: string, elements: CanvasElement[], options: { thumbnail?: boolean } = {}): string {
  const ai = aiImagesIn(elements);
  if (options.thumbnail || !ai.length || !dataUrl.startsWith('data:image/png;base64,')) return dataUrl;
  const binary = atob(dataUrl.slice('data:image/png;base64,'.length));
  const bytes = Uint8Array.from(binary, ch => ch.charCodeAt(0));
  const tagged = addXmpToPng(bytes, buildProvenanceXmp(ai.map(el => el.aiLabel!.kind)));
  let out = '';
  for (let i = 0; i < tagged.length; i += 0x8000) out += String.fromCharCode(...tagged.subarray(i, i + 0x8000));
  return `data:image/png;base64,${btoa(out)}`;
}
