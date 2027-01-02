import { test, expect, type Page, type Route } from '@playwright/test';
// US-EDIT-023 TC-03…09. Vite only: every /api call is answered here; /assistant/runs returns a mocked text/event-stream.
const id = 'c' + '7'.repeat(24);
const base = { rotation: 0, opacity: 1, locked: false, visible: true };
const headline = { ...base, id: 'headline', type: 'text', name: 'Headline', x: 60, y: 60, width: 500, height: 60, zIndex: 1, content: 'Lake View Villa', fontFamily: 'Arial', fontSize: 28, fontWeight: 400, bold: false, italic: false, underline: false, strikethrough: false, color: '#123E62', align: 'left', lineHeight: 1.2, textTransform: 'none', listStyle: 'none' };
const record = { property: { name: 'Lake View Villa', headline: '', address: '1 Lake Road', description: '', type: 'residential', country: 'US', currency: 'USD', amount: '900000', transaction: 'sale', rentalPeriod: 'month', beds: '3', baths: '2', area: '1800', areaUnit: 'sq ft', status: 'Active', features: [] }, agent: { name: '', phone: '', email: '', agency: '', license: '', photo: '' }, brand: { name: '', logo: '', tagline: '', accent: '' }, photos: [] };
const frame = (event: unknown) => `data: ${JSON.stringify(event)}\n\n`;

type RunHandler = (route: Route, body: any) => Promise<void> | void;
async function setup(page: Page, { theme = 'light', elements = [headline] as any[] } = {}) {
  await page.addInitScript(theme => { localStorage.setItem('auth_token', 'assistant-test'); localStorage.setItem('auth_user', JSON.stringify({ id: 'assistant', name: 'Tester', email: 'assistant@example.test', plan: 'SOLO' })); localStorage.setItem('theme', theme); }, theme);
  const v3Listing = { version: 1, pending: record, applied: record, bindings: {}, appliedBindings: {}, overrides: {}, detached: [], skipped: [] };
  const document = { id, name: 'Assistant review', type: 'design', category: 'real-estate', tags: [], canvasData: { canvasWidth: 800, canvasHeight: 600, backgroundColor: '#FFFFFF', elements, v3Listing } };
  const runs: any[] = [];
  const state = { handler: (async route => route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: frame({ type: 'done' }) })) as RunHandler };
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
const sse = (events: unknown[]): RunHandler => route => route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: events.map(frame).join('') });
const panel = (page: Page) => page.getByRole('complementary', { name: 'AI Assistant', exact: true });
const openPanel = async (page: Page) => { await page.getByRole('button', { name: 'AI Assistant', exact: true }).click(); await expect(panel(page)).toBeVisible(); };
const ask = async (page: Page, text: string) => { await panel(page).getByRole('textbox', { name: 'Ask the Assistant' }).fill(text); await panel(page).getByRole('button', { name: /^Send/ }).click(); };

test('TC-03 top-bar button opens the docked panel home with the listing card, version chips and no cost labels on free actions; AIChatBox is gone', async ({ page }) => {
  await setup(page);
  await openPanel(page);
  const p = panel(page);
  await expect(p.getByRole('heading', { name: 'Assistant', exact: true })).toBeVisible();
  await expect(p.getByRole('button', { name: 'History' })).toBeVisible();
  await expect(p.getByRole('heading', { name: 'What do you want to make?' })).toBeVisible();
  const card = p.locator('.v3-assistant-listing-card');
  await expect(card.getByText('Lake View Villa', { exact: true })).toBeVisible();
  await expect(card.getByText(/· 0 photos$/)).toBeVisible();
  const ideas = p.getByRole('button', { name: /^Design ideas from my listing/ });
  await expect(ideas).toBeVisible();
  await expect(ideas).not.toContainText(/Free|credit/);
  // Contract change (US-EDIT-051, M-EDIT-13): the server-backed Generate a background ships, with its cost on the pill.
  await expect(p.getByRole('button', { name: /^Generate a background/ })).toContainText('5 credits');
  // M-EDIT-09: the version chips are visible on the home card (no expander).
  for (const version of ['Open house', 'Sold', 'Price improved']) await expect(p.getByRole('button', { name: version, exact: true })).toBeVisible();
  await expect(page.locator('.ai-chat-box, [data-testid="ai-chat-box"]')).toHaveCount(0);
  await p.getByRole('button', { name: 'Close Assistant' }).click();
  await expect(panel(page)).toBeHidden();
  await expect(page.getByRole('button', { name: 'AI Assistant', exact: true })).toBeFocused();
});

test('TC-04 send streams steps + text, paid pill shows cost on Send, Stop aborts and keeps the draft', async ({ page }) => {
  const api = await setup(page);
  await openPanel(page);
  api.respond(sse([{ type: 'step', label: 'Reading your request' }, { type: 'step', label: 'Picking a palette' }, { type: 'text', text: 'Here is a warmer take' }, { type: 'done' }]));
  await ask(page, 'make it warmer');
  const p = panel(page);
  await expect(p.getByText('Here is a warmer take')).toBeVisible();
  // M-EDIT-11: settled steps fold into "Done · N steps"; the list opens on click.
  await p.getByText('Done · 2 steps').click();
  await expect(p.getByRole('list', { name: 'Steps' }).getByRole('listitem')).toHaveText(['Reading your request', 'Picking a palette']);
  await expect(p.getByRole('heading', { name: 'What do you want to make?' })).toHaveCount(0);
  expect(api.runs[0]).toMatchObject({ designId: id, surface: 'panel', request: { kind: 'message', text: 'make it warmer' } });
  expect(JSON.stringify(api.runs[0])).not.toMatch(/900000|Lake Road/);

  let release!: () => void;
  api.respond(route => new Promise<void>(resolve => { release = () => { void route.abort().catch(() => {}); resolve(); }; }));
  await ask(page, 'slow request');
  await p.getByRole('button', { name: 'Stop' }).click();
  await expect(p.getByRole('textbox', { name: 'Ask the Assistant' })).toHaveValue('slow request');
  await expect(p.getByRole('button', { name: /^Send/ })).toBeVisible();
  release();
});

test('TC-05 unavailable, 401 and 429 show their messages and never replay', async ({ page }) => {
  const api = await setup(page);
  await openPanel(page);
  const p = panel(page);
  api.respond(sse([{ type: 'error', code: 'unavailable', message: 'raw' }, { type: 'done' }]));
  await ask(page, 'first');
  await expect(p.locator('.v3-assistant-error').getByText("This isn't available yet")).toBeVisible();
  await expect(p.getByRole('textbox', { name: 'Ask the Assistant' })).toHaveValue('first');
  api.respond(route => route.fulfill({ status: 401, json: { message: 'Unauthorized' } }));
  await ask(page, 'second');
  await expect(p.locator('.v3-assistant-error').getByText(/sign in/i)).toBeVisible();
  api.respond(route => route.fulfill({ status: 429, json: { message: 'Too many' } }));
  await ask(page, 'third');
  await expect(p.locator('.v3-assistant-error').getByText('Too many requests — try again in a minute')).toBeVisible();
  expect(api.runs.map(run => run.request.text)).toEqual(['first', 'second', 'third']);
});

test('TC-06 History: two conversations, switching back restores the first thread', async ({ page }) => {
  const api = await setup(page);
  await openPanel(page);
  const p = panel(page);
  api.respond(sse([{ type: 'text', text: 'Reply one' }, { type: 'done' }]));
  await ask(page, 'first thread');
  await expect(p.getByText('Reply one')).toBeVisible();
  await p.getByRole('button', { name: 'History' }).click();
  await p.getByRole('button', { name: 'New conversation' }).click();
  await expect(p.getByRole('heading', { name: 'What do you want to make?' })).toBeVisible();
  api.respond(sse([{ type: 'text', text: 'Reply two' }, { type: 'done' }]));
  await ask(page, 'second thread');
  await expect(p.getByText('Reply two')).toBeVisible();
  await p.getByRole('button', { name: 'History' }).click();
  const items = p.getByRole('navigation', { name: 'Conversations' }).getByRole('listitem');
  await expect(items.locator('.v3-assistant-history-title')).toHaveText(['second thread', 'first thread']);
  await items.filter({ hasText: 'first thread' }).getByRole('button', { name: 'first thread', exact: true }).click();
  await expect(p.getByText('Reply one')).toBeVisible();
  await expect(p.getByText('Reply two')).toHaveCount(0);
});

test('TC-07 empty canvas shows the empty-canvas cards; Pick a template lives in the + menu only', async ({ page }) => {
  await setup(page, { elements: [] });
  await openPanel(page);
  const p = panel(page);
  await expect(p.getByRole('button', { name: /^Design from my listing/ })).toBeVisible();
  // Contract change (US-EDIT-051, M-EDIT-13): the server-backed Generate a background ships on the empty canvas too.
  await expect(p.getByRole('button', { name: /^Generate a background/ })).toContainText('5 credits');
  await expect(p.getByRole('button', { name: /^Pick a template/ })).toHaveCount(0);
  await p.getByRole('button', { name: 'Add photo, template or listing' }).click();
  await p.getByRole('menuitem', { name: 'Pick a template' }).click();
  await expect(page.getByRole('complementary', { name: 'Templates panel', exact: true })).toBeVisible();
});

test('TC-08 dark theme at 390px: bottom sheet, token colours', async ({ page }) => {
  // The canvas pill is hidden on phones (pre-existing v3-responsive rule), so open on desktop and then narrow the viewport.
  await setup(page, { theme: 'dark' });
  await openPanel(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(panel(page)).toBeVisible();
  const box = await panel(page).boundingBox();
  expect(box!.width).toBeGreaterThanOrEqual(389);
  expect(box!.y + box!.height).toBeGreaterThan(600);
  const colours = await panel(page).evaluate(el => { const s = getComputedStyle(el); const root = getComputedStyle(el.closest('.v3-editor')!); return { bg: s.backgroundColor, surface: root.getPropertyValue('--v3-surface').trim() }; });
  expect(colours.surface).toBe('#1e2228');
  expect(colours.bg).toBe('rgb(30, 34, 40)');
});

test('TC-09 keyboard: Escape from a version chip closes the panel, keeps the draft and never runs anything', async ({ page }) => {
  const api = await setup(page);
  await openPanel(page);
  const p = panel(page);
  // D8: the paid pill is hidden, so the draft is typed; the keyboard contract (popover first, draft kept, nothing runs) is unchanged.
  await p.getByRole('textbox', { name: 'Ask the Assistant' }).fill('Generate a background');
  await p.getByRole('button', { name: 'Open house', exact: true }).focus();
  await page.keyboard.press('Escape');
  await expect(panel(page)).toBeHidden();
  expect(api.runs).toHaveLength(0);
  await page.getByRole('button', { name: 'AI Assistant', exact: true }).click();
  await expect(p.getByRole('textbox', { name: 'Ask the Assistant' })).toHaveValue('Generate a background');
});

test('TC-08b phone 390px: pill visible, opens the bottom sheet, Close restores focus to the pill', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setup(page);
  const pill = page.getByRole('button', { name: 'AI Assistant', exact: true });
  await expect(pill).toBeVisible();
  const pillBox = (await pill.boundingBox())!;
  expect(pillBox.x + pillBox.width).toBeLessThanOrEqual(390);
  for (const name of ['Layers', 'Zoom level']) {
    const other = page.getByRole('button', { name, exact: true });
    if (!(await other.count()) || !(await other.first().isVisible())) continue;
    const box = (await other.first().boundingBox())!;
    const overlaps = pillBox.x < box.x + box.width && box.x < pillBox.x + pillBox.width && pillBox.y < box.y + box.height && box.y < pillBox.y + pillBox.height;
    expect(overlaps, `pill overlaps ${name}`).toBe(false);
  }
  await pill.tap().catch(() => pill.click());
  await expect(panel(page)).toBeVisible();
  const sheet = (await panel(page).boundingBox())!;
  expect(sheet.width).toBeGreaterThanOrEqual(389);
  await panel(page).getByRole('button', { name: 'Close Assistant' }).click();
  await expect(panel(page)).toBeHidden();
  await expect(pill).toBeFocused();
});

test('TC-10 home shows Fix N things before export with the export review findings; Open Listing leaves for the Listing panel', async ({ page }) => {
  await setup(page);
  await openPanel(page);
  const card = panel(page).getByRole('region', { name: /^Fix \d+ things? before export$/ });
  await expect(card).toBeVisible();
  // M-EDIT-11: the card starts collapsed with a count and summary; the chevron lists every fix.
  await card.getByRole('button', { name: /^Show all \d+$/ }).click();
  await expect(card.getByText('Add the property headline.')).toBeVisible();
  await expect(card.getByText('Select or enter the agent name.')).toBeVisible();
  if (process.env.SHOT_DIR) {
    await card.screenshot({ path: `${process.env.SHOT_DIR}/fix-card-light.png` });
  }
  await card.getByRole('button', { name: 'Open Listing' }).first().click();
  await expect(page.getByRole('button', { name: 'Listing', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('TC-10b dark theme: the Fix things card uses theme tokens', async ({ page }) => {
  await setup(page, { theme: 'dark' });
  await openPanel(page);
  const card = panel(page).getByRole('region', { name: /before export$/ });
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: /^Show all \d+$/ }).click();
  const ink = await card.locator('li span').first().evaluate(el => getComputedStyle(el).color);
  expect(ink).not.toBe('rgb(0, 0, 0)');
  if (process.env.SHOT_DIR) await card.screenshot({ path: `${process.env.SHOT_DIR}/fix-card-dark.png` });
});

test('TC-11 a recorded reply shows thumbs; thumbs down + reason posts feedback for that run', async ({ page }) => {
  const { respond } = await setup(page);
  const feedback: any[] = [];
  await page.route('**/api/v1/assistant/feedback', async route => { feedback.push(route.request().postDataJSON()); await route.fulfill({ json: { rating: 'down' } }); });
  respond(sse([{ type: 'meta', runId: 'run-e2e' }, { type: 'step', label: 'Reading your request' }, { type: 'text', text: 'Try a warmer headline.' }, { type: 'done' }]));
  await openPanel(page);
  await ask(page, 'ideas for the headline');
  const p = panel(page);
  await p.getByRole('button', { name: 'Bad reply' }).click();
  await p.getByRole('button', { name: 'Looks bad' }).click();
  await expect(p.getByText('Thanks for the feedback')).toBeVisible();
  expect(feedback).toEqual([{ runId: 'run-e2e', rating: 'down' }, { runId: 'run-e2e', rating: 'down', reason: 'looks-bad' }]);
  if (process.env.SHOT_DIR) await p.locator('.v3-assistant-message').last().screenshot({ path: `${process.env.SHOT_DIR}/thumbs-light.png` });
});

test('TC-11b dark theme: thumbs and reasons use theme tokens', async ({ page }) => {
  const { respond } = await setup(page, { theme: 'dark' });
  await page.route('**/api/v1/assistant/feedback', route => route.fulfill({ json: { rating: 'down' } }));
  respond(sse([{ type: 'meta', runId: 'run-dark' }, { type: 'text', text: 'Try a warmer headline.' }, { type: 'done' }]));
  await openPanel(page);
  await ask(page, 'ideas for the headline');
  const p = panel(page);
  await p.getByRole('button', { name: 'Bad reply' }).click();
  const chip = p.getByRole('button', { name: 'Wrong facts' });
  await expect(chip).toBeVisible();
  expect(await chip.evaluate(el => getComputedStyle(el).backgroundColor)).not.toBe('rgb(255, 255, 255)');
  if (process.env.SHOT_DIR) await p.locator('.v3-assistant-message').last().screenshot({ path: `${process.env.SHOT_DIR}/thumbs-dark.png` });
});

test('TC-12 a conversation is saved on the server and comes back from History after a reload', async ({ page }) => {
  const store = new Map<string, any>();
  const { respond } = await setup(page);
  // Registered after setup(): Playwright picks the most recently added matching route.
  // US-EDIT-055: the panel creates the conversation, then appends each message (ADR-005); no full-thread PUT.
  await page.route('**/api/v1/assistant/conversations**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    const parts = url.pathname.split('/');
    const tail = parts.pop()!;
    const now = new Date().toISOString();
    if (request.method() === 'PUT') return route.fulfill({ status: 410, json: {} });
    if (request.method() === 'POST' && tail === 'conversations') {
      const body = request.postDataJSON();
      if (!store.has(body.id)) store.set(body.id, { id: body.id, title: body.title, designId: body.designId, updatedAt: now, messages: [], currentLeafId: null });
      return route.fulfill({ json: { id: body.id } });
    }
    if (request.method() === 'POST' && tail === 'messages') {
      const saved = store.get(parts.pop()!);
      if (!saved) return route.fulfill({ status: 404, json: {} });
      const message = request.postDataJSON();
      if (!saved.messages.some((m: any) => m.id === message.id)) saved.messages.push({ request: null, runId: null, meta: null, ...message, createdAt: now });
      saved.currentLeafId = message.id;
      return route.fulfill({ json: message });
    }
    if (tail === 'conversations') return route.fulfill({ json: [...store.values()].map(({ messages, ...rest }) => ({ ...rest, messageCount: messages.length })) });
    const saved = store.get(tail);
    if (request.method() === 'PATCH' && saved) { Object.assign(saved, request.postDataJSON()); return route.fulfill({ json: { id: tail } }); }
    return saved ? route.fulfill({ json: { ...saved, messageCount: saved.messages.length } }) : route.fulfill({ status: 404, json: {} });
  });
  respond(sse([{ type: 'meta', runId: 'run-1' }, { type: 'text', text: 'Saved answer for later.' }, { type: 'done' }]));
  await openPanel(page);
  await ask(page, 'remember this one');
  await expect(panel(page).getByText('Saved answer for later.')).toBeVisible();
  await expect.poll(() => store.size).toBe(1);
  await expect.poll(() => [...store.values()][0].messages.map((m: any) => m.role)).toEqual(['user', 'assistant']);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('design-canvas')).toBeVisible();
  await openPanel(page);
  await panel(page).getByRole('button', { name: 'History' }).click();
  await panel(page).getByRole('button', { name: 'remember this one', exact: true }).click();
  await expect(panel(page).getByText('Saved answer for later.')).toBeVisible();
  await expect(panel(page).getByRole('button', { name: 'Good reply' })).toBeVisible();
});

for (const theme of ['light', 'dark'] as const) {
  test(`TC-13 ${theme}: @ opens the mention picker; picking adds a chip and the request carries the mention`, async ({ page }) => {
    const { runs } = await setup(page, { theme });
    await openPanel(page);
    const box = panel(page).getByRole('textbox', { name: 'Ask the Assistant' });
    await box.pressSequentially('make @Hea');
    const list = panel(page).getByRole('listbox', { name: 'Mention' });
    await expect(list.getByRole('option', { name: /Headline/ })).toBeVisible();
    if (process.env.SHOT_DIR) await panel(page).screenshot({ path: `${process.env.SHOT_DIR}/mention-picker-${theme}.png` });
    await box.press('Enter');
    await expect(box).toHaveValue('make @Headline ');
    await expect(panel(page).locator('.v3-assistant-chip-mention')).toContainText('@Headline');
    await box.pressSequentially('bigger');
    if (process.env.SHOT_DIR) await panel(page).locator('.v3-assistant-composer').screenshot({ path: `${process.env.SHOT_DIR}/mention-chip-${theme}.png` });
    await panel(page).getByRole('button', { name: /^Send/ }).click();
    await expect.poll(() => runs.length).toBe(1);
    expect(runs[0].context).toEqual([{ kind: 'element', id: 'headline', role: 'target', label: 'Headline' }]);
  });
}

test('TC-14 / opens Skills; picking one runs it as a skill request', async ({ page }) => {
  const { runs, respond } = await setup(page);
  respond(sse([{ type: 'step', label: 'Using Fresh layouts' }, { type: 'text', text: 'Here are three layouts.' }, { type: 'done' }]));
  await openPanel(page);
  const box = panel(page).getByRole('textbox', { name: 'Ask the Assistant' });
  await box.pressSequentially('/');
  const list = panel(page).getByRole('listbox', { name: 'Skills' });
  // M-EDIT-11: grouped Skills panel with a detail card; Just listed is new.
  await expect(list.getByRole('option', { name: /just-listed/ })).toBeVisible();
  await expect(panel(page).getByRole('button', { name: 'Use skill' })).toBeVisible();
  if (process.env.SHOT_DIR) await panel(page).screenshot({ path: `${process.env.SHOT_DIR}/skills-menu.png` });
  await list.getByRole('option', { name: /fresh-layouts/ }).click();
  await expect.poll(() => runs.length).toBe(1);
  expect(runs[0].request).toEqual({ kind: 'skill', skillId: 'fresh-layouts' });
  await expect(panel(page).getByText('Here are three layouts.')).toBeVisible();
});
