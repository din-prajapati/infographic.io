import { test, expect, type Page } from '@playwright/test';
// US-EDIT-051 TC-04 / TC-05 / TC-06. Vite only: every /api call is mocked, including the generation endpoints.
const id = 'c' + '9'.repeat(24);
const base = { rotation: 0, opacity: 1, locked: false, visible: true };
const text = (eid: string, content: string) => ({ ...base, id: eid, type: 'text', name: eid, x: 60, y: 60, width: 500, height: 60, zIndex: 2, content, fontFamily: 'Arial', fontSize: 28, fontWeight: 400, bold: false, italic: false, underline: false, strikethrough: false, color: '#123E62', align: 'left', lineHeight: 1.2, textTransform: 'none', listStyle: 'none' });
const svg = (c: string) => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="8" height="6"><rect width="8" height="6" fill="${c}"/></svg>`)}`;
const bg = { ...base, id: 'bg', type: 'image', name: 'Background', x: 0, y: 0, width: 800, height: 600, zIndex: 0, src: svg('#ff0000'), isAiImport: true, aiComposition: 'background', aiSourceUrl: 'https://old.example.test/bg.png', objectFit: 'cover', cornerRadius: 0, flipHorizontal: false, flipVertical: false, colorOverlay: null, filters: { brightness: 100, contrast: 100, saturation: 100 } };
const frame = (event: unknown) => `data: ${JSON.stringify(event)}\n\n`;

async function setup(page: Page, { quota = false, fail = false } = {}) {
  await page.addInitScript(() => { localStorage.setItem('auth_token', 'assistant-test'); localStorage.setItem('auth_user', JSON.stringify({ id: 'assistant', name: 'Tester', email: 'assistant@example.test', plan: 'SOLO' })); });
  const document = { id, name: 'Original', type: 'design', category: 'real-estate', tags: [], canvasData: { canvasWidth: 800, canvasHeight: 600, backgroundColor: '#FFFFFF', elements: [bg, text('headline', 'LAKE VIEW VILLA')] } };
  const starts: any[] = [];
  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (/\/designs(?:\/[^/]+)?$/.test(path)) return route.fulfill({ json: document });
    return route.fulfill({ json: [] });
  });
  await page.route('**/api/v1/infographics/generations/usage/quota', route => route.fulfill({ json: { organizationId: 'o', planTier: 'SOLO', current: 39, limit: 50, remaining: 11 } }));
  await page.route('**/api/v1/infographics/generations', route => {
    if (route.request().method() !== 'POST') return route.fallback();
    starts.push(route.request().postDataJSON());
    return quota ? route.fulfill({ status: 402, json: { message: 'Monthly limit reached' } }) : route.fulfill({ json: { id: 'gen1', status: 'pending' } });
  });
  await page.route('**/api/v1/infographics/generations/gen1/status', route => route.fulfill({ json: { id: 'gen1', status: fail ? 'failed' : 'completed' } }));
  await page.route('**/api/v1/infographics/generations/gen1/variations', route => route.fulfill({ json: ['#00ff00', '#0000ff', '#ffff00'].map((c, i) => ({ id: `v${i}`, imageUrl: svg(c), title: '', description: '', composition: 'background' })) }));
  await page.route('**/api/v1/assistant/runs', route => {
    // AC6 (2026-12-02): a generation starts only with a usable https listing photo, so the mocked result carries one.
    const data = { kind: 'background', prompt: 'Text-free dusk backdrop', photoReference: 'https://cdn.example.com/listing.jpg', names: ['Warm dusk', 'Diya glow', 'Soft sky'] };
    return route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: [{ type: 'result', actionId: 'generate-background', data }, { type: 'done' }].map(frame).join('') });
  });
  await page.goto(`/editor?editor=v3&designId=${id}`, { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('design-canvas')).toBeVisible();
  await page.getByRole('button', { name: 'AI Assistant', exact: true }).click();
  const panel = page.getByRole('complementary', { name: 'AI Assistant', exact: true });
  await expect(panel).toBeVisible();
  await panel.getByRole('button', { name: /^Generate a background/ }).click();
  await panel.getByRole('button', { name: /^Send/ }).click();
  return { panel, starts };
}
const canvas = (page: Page) => page.getByTestId('design-canvas');

test('TC-04 pill -> 3 backdrops -> Keep -> background changed, text identical -> Undo restores', async ({ page }) => {
  const { panel, starts } = await setup(page);
  const group = panel.getByRole('group', { name: 'Result options' });
  await expect(group.getByRole('button')).toHaveText(['Warm dusk', 'Diya glow', 'Soft sky']);
  expect(starts).toHaveLength(1);
  await expect(panel.getByText('Backdrop', { exact: true })).toBeVisible();
  await expect(panel.getByText('Not touched: photo, wording, facts')).toBeVisible();
  await expect(panel.getByText('1 credit used · 11 left')).toBeVisible();
  await group.getByRole('button', { name: 'Diya glow' }).click();
  await expect(canvas(page)).toContainText('LAKE VIEW VILLA');
  await panel.getByRole('button', { name: 'Keep', exact: true }).click();
  await expect(canvas(page)).toContainText('LAKE VIEW VILLA');
  await expect(canvas(page).locator('[style*="0000ff"], img[src*="0000ff"]').first()).toBeAttached();
  await page.keyboard.press('Control+z');
  await expect(canvas(page)).toContainText('LAKE VIEW VILLA');
  await expect(canvas(page).locator('[style*="0000ff"], img[src*="0000ff"]')).toHaveCount(0);
});

test('TC-05 quota exhausted -> "0 left this month" + See plans, no preview', async ({ page }) => {
  const { panel } = await setup(page, { quota: true });
  await expect(panel.getByText(/0 left this month/)).toBeVisible();
  await expect(panel.getByRole('button', { name: 'See plans', exact: true })).toBeVisible();
  await expect(panel.getByRole('group', { name: 'Result options' })).toHaveCount(0);
  await expect(canvas(page)).toContainText('LAKE VIEW VILLA');
});

test('generation failure -> design unchanged message, no options', async ({ page }) => {
  const { panel } = await setup(page, { fail: true });
  await expect(panel.getByText("The backdrops didn't finish. Your design is unchanged.")).toBeVisible();
  await expect(panel.getByRole('group', { name: 'Result options' })).toHaveCount(0);
  await expect(canvas(page)).toContainText('LAKE VIEW VILLA');
});
