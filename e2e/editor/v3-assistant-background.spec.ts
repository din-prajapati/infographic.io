import { test, expect, type Page } from '@playwright/test';
// US-EDIT-051 TC-04 / TC-05 (M-EDIT-13). Vite only: every /api call is mocked, including the generation endpoints, so no
// image is ever generated or paid for. The server contract is US-EDIT-062/063: the browser sends
// backdrop { propertyId, mood, requestId } and never a photo; status carries stepLabel; variations carry creditsCharged.
const id = 'c' + '9'.repeat(24);
const REQUEST_ID = '9b2f6c1e-4d3a-4f2b-8e1c-7a6b5c4d3e2f';
const base = { rotation: 0, opacity: 1, locked: false, visible: true };
const text = (eid: string, content: string, y: number) => ({ ...base, id: eid, type: 'text', name: eid, x: 60, y, width: 500, height: 60, zIndex: 2, content, fontFamily: 'Arial', fontSize: 28, fontWeight: 400, bold: false, italic: false, underline: false, strikethrough: false, color: '#123E62', align: 'left', lineHeight: 1.2, textTransform: 'none', listStyle: 'none' });
const svg = (c: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="8" height="6"><rect width="8" height="6" fill="${c}"/></svg>`;
const svgUrl = (c: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg(c))}`;
const MEDIA = 'https://media.example.test/infographics/gen1';
const COLORS = ['00ff00', '0000ff', 'ffff00'];
const bg = { ...base, id: 'bg', type: 'image', name: 'Background', x: 0, y: 0, width: 800, height: 600, zIndex: 0, src: svgUrl('#ff0000'), isAiImport: true, aiComposition: 'background', aiSourceUrl: 'https://old.example.test/bg.png', objectFit: 'cover', cornerRadius: 0, flipHorizontal: false, flipVertical: false, colorOverlay: null, filters: { brightness: 100, contrast: 100, saturation: 100 } };
const TEXTS = [text('headline', 'LAKE VIEW VILLA', 60), text('price', '₹4.2 Cr', 140)];
const frame = (event: unknown) => `data: ${JSON.stringify(event)}\n\n`;

async function setup(page: Page, { outOfCredits = false, fail = false, usedPhoto = false } = {}) {
  await page.addInitScript(() => { localStorage.setItem('auth_token', 'assistant-test'); localStorage.setItem('auth_user', JSON.stringify({ id: 'assistant', name: 'Tester', email: 'assistant@example.test', plan: 'SOLO' })); });
  const document = { id, name: 'Original', type: 'design', category: 'real-estate', tags: [], canvasData: { canvasWidth: 800, canvasHeight: 600, backgroundColor: '#FFFFFF', elements: [bg, ...TEXTS] } };
  const starts: any[] = [];
  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (/\/designs(?:\/[^/]+)?$/.test(path)) return route.fulfill({ json: document });
    return route.fulfill({ json: [] });
  });
  await page.route('https://media.example.test/**', route => {
    const color = COLORS.find(c => route.request().url().includes(c)) ?? 'ff00ff';
    return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: svg(`#${color}`) });
  });
  await page.route('**/api/proxy-image**', route => {
    const color = COLORS.find(c => decodeURIComponent(route.request().url()).includes(c)) ?? 'ff00ff';
    return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: svg(`#${color}`) });
  });
  await page.route('**/api/v1/usage/credits', route => route.fulfill({ json: { organizationId: 'o1', planTier: 'SOLO', granted: 300, used: 50, remaining: 250, cycleStart: '2026-11-20T06:00:00.000Z', cycleEnd: '2026-12-20T06:00:00.000Z' } }));
  await page.route('**/api/v1/infographics/generations', route => {
    if (route.request().method() !== 'POST') return route.fallback();
    starts.push(route.request().postDataJSON());
    return outOfCredits
      ? route.fulfill({ status: 402, json: { code: 'out_of_credits', message: 'Not enough credits for this action.', remaining: 3, needed: 5, resetsAt: '2026-12-20T06:00:00.000Z' } })
      : route.fulfill({ json: { id: 'gen1', status: 'processing' } });
  });
  await page.route('**/api/v1/infographics/generations/gen1/status', route => route.fulfill({ json: fail
    ? { id: 'gen1', status: 'failed', errorMessage: 'Image generation failed — please try again.' }
    : { id: 'gen1', status: 'completed', step: 5, stepLabel: 'Generation complete!', progress: 100 } }));
  await page.route('**/api/v1/infographics/generations/gen1/variations', route => route.fulfill({
    json: COLORS.map((c, i) => ({ id: `v${i}`, imageUrl: `${MEDIA}/image-v${i}-${c}.svg`, title: `Variation ${i + 1}`, description: '', composition: 'background', creditsCharged: 5,
      backdropUsedPhoto: usedPhoto, ...(usedPhoto ? { auditId: 'audit-bg-1' } : {}) })),
  }));
  await page.route('**/api/v1/assistant/runs', route => {
    const data = { kind: 'background', propertyId: 'prop-1', mood: 'a Diwali evening', requestId: REQUEST_ID, names: ['Diya glow', 'Rangoli warmth', 'Lantern evening'] };
    return route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: [{ type: 'result', actionId: 'generate-background', data }, { type: 'done' }].map(frame).join('') });
  });
  await page.goto(`/editor?editor=v3&designId=${id}`, { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('design-canvas')).toBeVisible();
  await page.getByRole('button', { name: 'AI Assistant', exact: true }).click();
  const panel = page.getByRole('complementary', { name: 'AI Assistant', exact: true });
  await expect(panel).toBeVisible();
  const pill = panel.getByRole('button', { name: /^Generate a background/ });
  await expect(pill).toContainText('5 credits');
  await pill.click();
  await panel.getByRole('button', { name: /^Send/ }).click();
  return { panel, starts };
}
const canvas = (page: Page) => page.getByTestId('design-canvas');

test('TC-EDIT-051-04 pill (5 credits) → 3 backdrops → Keep changes only the backdrop → Undo restores', async ({ page }) => {
  const { panel, starts } = await setup(page);
  const group = panel.getByRole('group', { name: 'Result options' });
  await expect(group.getByRole('button')).toHaveText(['Diya glow', 'Rangoli warmth', 'Lantern evening']);
  expect(starts).toHaveLength(1);
  expect(starts[0].backdrop).toEqual({ propertyId: 'prop-1', mood: 'a Diwali evening', requestId: REQUEST_ID });
  expect(JSON.stringify(starts[0])).not.toMatch(/photoReference|data:|https?:/);
  await expect(panel.getByText('Changed: Backdrop')).toBeVisible();
  await expect(panel.getByText('Not touched: photo, wording, facts')).toBeVisible();
  await expect(panel.getByText('5 credits used · 250 left')).toBeVisible();
  await group.getByRole('button', { name: 'Rangoli warmth' }).click();
  await expect(canvas(page)).toContainText('LAKE VIEW VILLA');
  await panel.getByRole('button', { name: 'Keep', exact: true }).click();
  await expect(canvas(page)).toContainText('LAKE VIEW VILLA');
  await expect(canvas(page)).toContainText('₹4.2 Cr');
  await expect(canvas(page).locator('[style*="0000ff"], img[src*="0000ff"]').first()).toBeAttached();
  await page.keyboard.press('Control+z');
  await expect(canvas(page)).toContainText('LAKE VIEW VILLA');
  await expect(canvas(page).locator('[style*="0000ff"], img[src*="0000ff"]')).toHaveCount(0);
});

test('TC-EDIT-051-05 402 → "Not enough credits" + See plans, no preview, design unchanged', async ({ page }) => {
  const { panel } = await setup(page, { outOfCredits: true });
  await expect(panel.getByText('Not enough credits', { exact: true })).toBeVisible();
  await expect(panel.getByRole('button', { name: 'See plans', exact: true })).toBeVisible();
  await expect(panel.getByRole('group', { name: 'Result options' })).toHaveCount(0);
  await expect(canvas(page)).toContainText('LAKE VIEW VILLA');
});

test('a failed run → "didn\'t finish … No credits were used.", no options', async ({ page }) => {
  const { panel } = await setup(page, { fail: true });
  await expect(panel.getByText("The backdrops didn't finish. Your design is unchanged. No credits were used.")).toBeVisible();
  await expect(panel.getByRole('group', { name: 'Result options' })).toHaveCount(0);
  await expect(canvas(page)).toContainText('LAKE VIEW VILLA');
});

// ADR-007 §2a (owner decision 2026-12-17): TC-EDIT-051-09/10 in the browser.
test('TC-EDIT-051-09 a photo-based backdrop is kept with the "Illustrative image" label', async ({ page }) => {
  const { panel } = await setup(page, { usedPhoto: true });
  await panel.getByRole('group', { name: 'Result options' }).getByRole('button', { name: 'Diya glow' }).click();
  await panel.getByRole('button', { name: 'Keep', exact: true }).click();
  await expect(canvas(page).getByText('Illustrative image', { exact: true })).toBeVisible();
  await expect(panel.getByText(/Made without a listing photo/)).toHaveCount(0);
});

test('TC-EDIT-051-10 a decorative backdrop (no photo) carries no label and says it was made without a photo', async ({ page }) => {
  const { panel } = await setup(page);
  await expect(panel.getByText(/Made without a listing photo/)).toBeVisible();
  await panel.getByRole('button', { name: 'Keep', exact: true }).click();
  await expect(canvas(page).getByText('Illustrative image', { exact: true })).toHaveCount(0);
});
