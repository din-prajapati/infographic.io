import { test, expect, type Page, type Route } from '@playwright/test';
// US-AI-015 TC-01/02/03/05/07. Vite only: every /api call is answered here; /assistant/runs returns a mocked text/event-stream.
const id = 'c' + '5'.repeat(24);
const base = { rotation: 0, opacity: 1, locked: false, visible: true };
const text = (over: Record<string, unknown>) => ({ ...base, type: 'text', fontFamily: 'Arial', fontSize: 28, fontWeight: 400, bold: false, italic: false, underline: false, strikethrough: false, color: '#123E62', align: 'left', lineHeight: 1.2, textTransform: 'none', listStyle: 'none', ...over });
const headline = text({ id: 'headline', name: 'Headline', x: 280, y: 60, width: 500, height: 60, zIndex: 1, content: 'Spacious 3 BHK home near the park' });
const price = text({ id: 'price', name: 'Price', x: 280, y: 200, width: 300, height: 60, zIndex: 2, content: '₹1.45 Cr', slot: 'property.price' });
const record = { property: { name: 'Park View', headline: '', address: '1 Park Road', description: '', type: 'residential', country: 'IN', currency: 'INR', amount: '14500000', transaction: 'sale', rentalPeriod: 'month', beds: '3', baths: '2', area: '1800', areaUnit: 'sq ft', status: 'Active', features: [] }, agent: { name: '', phone: '', email: '', agency: '', license: '', photo: '' }, brand: { name: '', logo: '', tagline: '', accent: '' }, photos: [] };
const frame = (event: unknown) => `data: ${JSON.stringify(event)}\n\n`;
const VARIANTS = ['Bright 3 BHK by the park', 'Premium 3 BHK, park-facing', 'A warm 3 BHK home by the park'];
const RESULT = { type: 'result', actionId: 'rewrite-text', data: { kind: 'element-patches', variants: VARIANTS.map((content, i) => ({ name: `Option ${i + 1}`, patches: [{ id: 'headline', patch: { content } }] })) } };
const ORIGINAL = 'Spacious 3 BHK home near the park';

type RunHandler = (route: Route, body: any) => Promise<void> | void;
const sse = (events: unknown[]): RunHandler => route => route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: events.map(frame).join('') });

async function setup(page: Page) {
  await page.addInitScript(() => { localStorage.setItem('auth_token', 'quick-edit-test'); localStorage.setItem('auth_user', JSON.stringify({ id: 'quick', name: 'Tester', email: 'quick@example.test', plan: 'SOLO' })); localStorage.setItem('theme', 'light'); });
  const elements = [headline, price];
  const v3Listing = { version: 1, pending: record, applied: record, bindings: { price: { slot: 'property.price' } }, appliedBindings: { price: { slot: 'property.price' } }, overrides: {}, detached: [], skipped: [] };
  const document = { id, name: 'Quick edit', type: 'design', category: 'real-estate', tags: [], canvasData: { canvasWidth: 800, canvasHeight: 600, backgroundColor: '#FFFFFF', elements, v3Listing } };
  const runs: any[] = [];
  const state = { handler: sse([{ type: 'done' }]) };
  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (/\/designs(?:\/[^/]+)?$/.test(path)) return route.fulfill({ json: document });
    return route.fulfill({ json: [] });
  });
  await page.route('**/api/v1/assistant/runs', async route => { const body = route.request().postDataJSON(); runs.push(body); await state.handler(route, body); });
  await page.goto(`/editor?editor=v3&designId=${id}`, { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('design-canvas')).toBeVisible();
  return { runs, respond: (handler: RunHandler) => { state.handler = handler; } };
}
const art = (page: Page, elementId: string) => page.getByTestId('design-canvas').locator(`[data-element-id="${elementId}"]`);
const box = (page: Page) => page.locator('[data-v3-quick-edit]');
// Dispatch the click on the element node: the headless canvas offsets draggable elements, so hit-testing by pixel is unreliable here.
const pick = (page: Page, elementId: string, shiftKey = false) => art(page, elementId).dispatchEvent('click', { shiftKey });
const select = async (page: Page, elementId: string) => { await pick(page, elementId); await expect(page.getByRole('toolbar')).toBeVisible(); };
// US-EDIT-056 (board C2-1): Quick edit is the toolbar's ✦ AI mode — top actions, "Describe a change" and "⋯ All AI actions".
const modeRadio = (page: Page, name: 'Design' | 'AI') => page.getByRole('radiogroup', { name: 'Toolbar mode' }).getByRole('radio', { name });
const describe = (page: Page) => page.getByRole('textbox', { name: 'Describe a change' });
const openQuickEdit = async (page: Page) => {
  if (await modeRadio(page, 'AI').getAttribute('aria-checked') !== 'true') await modeRadio(page, 'AI').click();
  await expect(describe(page)).toBeVisible();
};
const chooseAi = async (page: Page, option: string) => {
  await page.getByRole('button', { name: 'All AI actions' }).click();
  await page.getByRole('menu', { name: 'All AI actions' }).getByRole('menuitem', { name: option, exact: true }).click();
};
const runTyped = async (page: Page, text: string) => { await describe(page).fill(text); await describe(page).press('Enter'); };

// US-EDIT-057 (board C2-2): results preview on the canvas with a floating bar — ‹ › / ← → flip options, Enter keeps,
// holding B shows the element before the change.
test('TC-01 Shorter previews three options on the canvas; → flips, B shows before, Enter keeps as one undo step', async ({ page }) => {
  const api = await setup(page);
  api.respond(sse([RESULT, { type: 'done' }]));
  await select(page, 'headline');
  await openQuickEdit(page);
  await expect(page.locator('[data-v3-ai-bar] .v3-ai-chip')).toHaveText(['Shorter', 'More premium', 'Translate']);
  await page.locator('[data-v3-ai-bar]').getByRole('button', { name: 'Shorter', exact: true }).click();
  await expect(box(page)).toHaveAttribute('aria-label', 'Preview of Shorter');
  await expect(box(page)).toContainText('Option 1 of 3');
  expect(api.runs).toHaveLength(1);
  expect(api.runs[0]).toMatchObject({ surface: 'quick-edit', designId: id, request: { kind: 'action', actionId: 'rewrite-text', args: { targetId: 'headline', tone: 'shorter' } } });
  await expect(art(page, 'headline')).toContainText(VARIANTS[0]);
  await page.keyboard.press('ArrowRight');
  await expect(art(page, 'headline')).toContainText(VARIANTS[1]);
  await expect(box(page)).toContainText('Option 2 of 3');
  await page.keyboard.down('b');
  await expect(art(page, 'headline')).toContainText(ORIGINAL);
  await page.keyboard.up('b');
  await expect(art(page, 'headline')).toContainText(VARIANTS[1]);
  await page.keyboard.press('Enter');
  await expect(box(page)).toHaveCount(0);
  await expect(art(page, 'headline')).toContainText(VARIANTS[1]);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(art(page, 'headline')).toContainText(ORIGINAL);
});

test('TC-02 a linked price has no wording actions, offers Change in Listing and shows the server refusal', async ({ page }) => {
  const api = await setup(page);
  const refusal = 'Listing facts like price, size and contact details come from Listing. Change them in Listing and the design updates.';
  api.respond(sse([{ type: 'text', text: refusal }, { type: 'done' }]));
  await select(page, 'price');
  await openQuickEdit(page);
  const bar = page.locator('[data-v3-ai-bar]');
  await expect(bar.locator('.v3-ai-chip, .v3-ai-link')).toHaveText(['Fit to box', 'Change in Listing →']);
  await page.getByRole('button', { name: 'All AI actions' }).click();
  const all = page.getByRole('menu', { name: 'All AI actions' });
  await expect(all.getByRole('menuitem', { name: 'Rewrite · linked to Listing' })).toBeDisabled();
  await expect(all.getByRole('group', { name: 'Language' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  expect(api.runs).toHaveLength(0);
  await runTyped(page, 'make the price 95 lakh');
  await expect(box(page)).toContainText(refusal);
  expect(api.runs[0].selection[0]).toMatchObject({ id: 'price', slot: 'property.price' });
  await bar.getByRole('button', { name: 'Change in Listing →' }).click();
  await expect(box(page)).toHaveCount(0);
  await expect(page.getByRole('complementary', { name: /Listing/ })).toBeVisible();
  await expect(art(page, 'price')).toContainText('₹1.45 Cr');
});

test('TC-03 a whole-design request hands over to the Assistant panel and runs nothing', async ({ page }) => {
  const api = await setup(page);
  api.respond(sse([{ type: 'handover', text: 'new background', actionId: 'generate-background' }, { type: 'done' }]));
  await select(page, 'headline');
  await openQuickEdit(page);
  await runTyped(page, 'new background');
  await expect(box(page)).toHaveCount(0);
  await expect(page.getByText('That changes the whole design, so it is in the Assistant now. Press Enter to run it.')).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'AI Assistant', exact: true })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Ask the Assistant' })).toHaveValue('new background');
  expect(api.runs).toHaveLength(1);
});

// US-EDIT-057 AC4 (board C2-2): Escape discards; clicking away keeps.
test('TC-05 Escape discards an unkept preview; selecting another element keeps it', async ({ page }) => {
  const api = await setup(page);
  api.respond(sse([RESULT, { type: 'done' }]));
  await select(page, 'headline');
  await openQuickEdit(page);
  await chooseAi(page, 'Hinglish');
  await expect(art(page, 'headline')).toContainText(VARIANTS[0]);
  await page.keyboard.press('Escape');
  await expect(box(page)).toHaveCount(0);
  await expect(art(page, 'headline')).toContainText(ORIGINAL);
  await openQuickEdit(page);
  await chooseAi(page, 'Warmer');
  await expect(art(page, 'headline')).toContainText(VARIANTS[0]);
  await pick(page, 'price');
  await expect(box(page)).toHaveCount(0);
  await expect(art(page, 'headline')).toContainText(VARIANTS[0]);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(art(page, 'headline')).toContainText(ORIGINAL);
});

test('TC-07 two selected elements hide the Design | AI switch', async ({ page }) => {
  await setup(page);
  await select(page, 'headline');
  await expect(page.getByRole('radiogroup', { name: 'Toolbar mode' })).toBeVisible();
  await pick(page, 'price', true);
  await expect(page.getByRole('radiogroup', { name: 'Toolbar mode' })).toHaveCount(0);
});

test('AC7 a failed rewrite shows the retry copy and keeps the prompt', async ({ page }) => {
  const api = await setup(page);
  api.respond(sse([{ type: 'error', code: 'model_unavailable', message: 'The assistant is not available right now.' }, { type: 'done' }]));
  await select(page, 'headline');
  await openQuickEdit(page);
  await runTyped(page, 'make it shorter please');
  await expect(box(page)).toContainText("Couldn't rewrite this — try again");
  await expect(describe(page)).toHaveValue('make it shorter please');
  await expect(art(page, 'headline')).toContainText(ORIGINAL);
});
