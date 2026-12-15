/** US-EDIT-066 — the shared AI image label in the V3 editor (TC-EDIT-066-04, plus 02/03/05 in a real browser).
 * MOCKED: only the browser's HTTP boundary is intercepted; the real UI, store, history, serializer and PNG exporter run.
 * No backend, no paid calls.
 */
import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const ID = 'c323456789012345678901234';
const LABEL = 'Illustrative image — not the actual property';
const base = { rotation: 0, opacity: 1, locked: false, visible: true };
const white = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="260"><rect width="400" height="260" fill="#ffffff"/></svg>');

function fixture() {
  const record = {
    property: { name: 'Garden home', headline: 'SUNLIT HOME', address: '14 Garden Lane', description: '', type: 'residential', country: 'US', currency: 'USD', amount: '725000', transaction: 'sale', rentalPeriod: 'month', beds: '3', baths: '2', area: '1800', areaUnit: 'sq ft', status: 'For sale', features: [] as string[] },
    agent: { name: 'Morgan Agent', phone: '555-0100', email: 'morgan@example.test', agency: 'Garden Realty', license: '', photo: '' },
    brand: { name: 'Garden Realty', logo: '', tagline: '', accent: '' }, photos: [] as unknown[],
  };
  return {
    id: ID, name: 'AI label review', type: 'design', category: 'residential', tags: [], thumbnail: '', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z',
    canvasData: {
      version: '1.0', canvasWidth: 640, canvasHeight: 480, backgroundColor: '#ffffff', zoom: 1,
      v3Listing: { version: 1, pending: structuredClone(record), applied: structuredClone(record), bindings: {}, appliedBindings: {}, overrides: {}, detached: [], skipped: [] },
      elements: [
        { ...base, id: 'ai-1', name: 'Generated home', type: 'image', x: 40, y: 40, width: 400, height: 260, zIndex: 1, src: white, objectFit: 'cover', cornerRadius: 0, flipHorizontal: false, flipVertical: false, colorOverlay: null, filters: { brightness: 100, contrast: 100, saturation: 100 },
          aiLabel: { kind: 'illustrative-property', on: true, auditId: 'audit-1' } },
        { ...base, id: 'text-1', name: 'Headline', type: 'text', x: 40, y: 340, width: 400, height: 60, zIndex: 2, content: 'SUNLIT HOME', fontFamily: 'Arial', fontSize: 32, fontWeight: 700, bold: true, italic: false, underline: false, strikethrough: false, color: '#111111', align: 'left', lineHeight: 1.2, textTransform: 'none', listStyle: 'none' },
      ],
    },
  };
}

async function setup(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem('auth_token', 'ai-label-test');
    localStorage.setItem('auth_user', JSON.stringify({ id: 'ai-label', name: 'Tester', email: 'ai-label@example.test', plan: 'SOLO' }));
    localStorage.setItem('theme', 'light');
  });
  const model = { design: fixture() as any, writes: [] as any[], events: [] as { auditId: string; body: any }[] };
  await page.route('**/api/**', route => {
    const pathname = new URL(route.request().url()).pathname;
    const method = route.request().method();
    const event = pathname.match(/\/ai-image-audits\/([^/]+)\/events$/);
    if (event && method === 'POST') { model.events.push({ auditId: decodeURIComponent(event[1]), body: route.request().postDataJSON() }); return route.fulfill({ json: { stored: true } }); }
    if (/\/usage\/quota$/.test(pathname)) return route.fulfill({ json: { planTier: 'solo', current: 0, limit: 50, remaining: 50 } });
    if (/\/designs(?:\/[^/]+)?$/.test(pathname)) {
      if (method === 'GET') return route.fulfill({ json: pathname.endsWith('/designs') ? [model.design] : model.design });
      const body = route.request().postDataJSON(); model.writes.push(body); model.design = { ...model.design, ...body, id: ID };
      return route.fulfill({ json: model.design });
    }
    return route.fulfill({ json: [] });
  });
  await page.goto(`/editor?editor=v3&designId=${ID}`, { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('design-canvas').getByText('SUNLIT HOME', { exact: true })).toBeVisible();
  return model;
}
/** The XMP text of a PNG's iTXt "XML:com.adobe.xmp" chunk, or '' when there is none. */
function xmpPacket(png: Buffer): string {
  for (let i = 8; i < png.length;) {
    const length = png.readUInt32BE(i);
    const type = png.toString('latin1', i + 4, i + 8);
    if (type === 'iTXt' && png.toString('latin1', i + 8, i + 26) === 'XML:com.adobe.xmp\0') return png.toString('utf8', i + 8 + 22, i + 8 + length);
    i += 12 + length;
  }
  return '';
}
const chip = (page: Page) => page.getByTestId('design-canvas').getByRole('note', { name: `AI image label: ${LABEL}` });

test('TC-EDIT-066-03/04/05 label on by default; remove needs a confirm; Review & export lists it, Turn label on restores it; export records the state', async ({ page }, info) => {
  const model = await setup(page);
  await expect(chip(page)).toHaveText(LABEL);

  // Cancel changes nothing.
  await chip(page).getByRole('button', { name: 'Remove AI image label' }).click();
  await expect(page.getByRole('alertdialog')).toContainText("I'll disclose this elsewhere where required.");
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(chip(page)).toBeVisible();
  expect(model.events).toEqual([]);

  // Confirm removes it and records label-removed; Undo brings it back in one step.
  await chip(page).getByRole('button', { name: 'Remove AI image label' }).click();
  await page.getByRole('button', { name: 'Remove label', exact: true }).click();
  await expect(chip(page)).toHaveCount(0);
  await expect.poll(() => model.events.map(e => [e.auditId, e.body.type, e.body.labelOn])).toEqual([['audit-1', 'label-removed', false]]);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(chip(page)).toBeVisible();
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  await expect(chip(page)).toHaveCount(0);

  // Review & export lists the AI image, reminds once, and Turn label on restores it.
  await page.getByRole('button', { name: 'Review & export', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Review & export', exact: true });
  const ai = dialog.getByRole('region', { name: 'AI in this design' });
  await expect(ai).toContainText(LABEL);
  await expect(ai).toContainText('Label off');
  await expect(ai).toContainText('Many listing rules ask you to disclose edited or generated images');
  await ai.getByRole('button', { name: 'Turn label on', exact: true }).click();
  await expect(ai).toContainText('Label on');
  await expect.poll(() => model.events.at(-1)?.body.type).toBe('label-restored');

  // Nothing blocks export; the download records `exported` with the label state and draws the chip.
  await expect(dialog.getByText('Automated checks passed.', { exact: false })).toBeVisible();
  await dialog.getByRole('checkbox', { name: 'I reviewed the facts, photos and any custom values.', exact: true }).check();
  const downloadPromise = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Download PNG', exact: true }).click();
  const download = await downloadPromise;
  await expect.poll(() => model.events.at(-1)?.body).toMatchObject({ type: 'exported', labelOn: true, format: 'png', provenance: 'xmp' });
  const file = info.outputPath('labelled.png'); await download.saveAs(file);
  // US-EDIT-072 (TC-EDIT-072-05) — the file carries the provenance XMP with the three fields, and nothing private.
  const xmp = xmpPacket(await readFile(file));
  expect(xmp).toContain('Iptc4xmpExt:DigitalSourceType="http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia"');
  expect(xmp).toContain('xmp:CreatorTool="Buildographic"');
  expect(xmp).toContain('Contains an illustrative image made with AI. It is not a photo of the actual property.');
  expect(xmp).not.toMatch(/audit-1|ai-1|Garden|Morgan|ideogram/i);
  const dark = await page.evaluate(async encoded => {
    const img = new Image(); img.src = 'data:image/png;base64,' + encoded; await img.decode();
    const out = document.createElement('canvas'); out.width = img.width; out.height = img.height;
    const ctx = out.getContext('2d')!; ctx.drawImage(img, 0, 0);
    // Lower-left strip of the white image (40..440 × 40..300 at scale 1): the dark chip must be there.
    const px = ctx.getImageData(44, 260, 200, 36).data;
    let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] < 60 && px[i + 1] < 60 && px[i + 2] < 80) n++;
    return n;
  }, (await readFile(file)).toString('base64'));
  expect(dark).toBeGreaterThan(500);

  // The label state is saved with the design.
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect.poll(() => model.writes.at(-1)?.canvasData?.elements?.find((el: any) => el.id === 'ai-1')?.aiLabel).toEqual({ kind: 'illustrative-property', on: true, auditId: 'audit-1' });
});
