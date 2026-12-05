import { test, expect, type Page, type Route } from '@playwright/test';
// US-EDIT-059 (board C2-5) — ✦ Ask on an element. Vite only: every /api call is answered here; /assistant/runs returns a
// mocked text/event-stream and the Ask conversation routes record what the editor stores.
const id = 'c' + '7'.repeat(24);
const base = { rotation: 0, opacity: 1, locked: false, visible: true };
const text = (over: Record<string, unknown>) => ({ ...base, type: 'text', fontFamily: 'Arial', fontSize: 28, fontWeight: 400, bold: false, italic: false, underline: false, strikethrough: false, color: '#123E62', align: 'left', lineHeight: 1.2, textTransform: 'none', listStyle: 'none', ...over });
const ORIGINAL = 'Spacious 3 BHK home near the park';
const headline = text({ id: 'headline', name: 'Headline', x: 140, y: 60, width: 500, height: 60, zIndex: 1, content: ORIGINAL });
const tagline = text({ id: 'tagline', name: 'Tagline', x: 140, y: 240, width: 500, height: 60, zIndex: 2, content: 'Move in this Diwali' });
const frame = (event: unknown) => `data: ${JSON.stringify(event)}\n\n`;
const VARIANTS = ['Refined 3 BHK by the park', 'Premium park-side 3 BHK', 'Quiet luxury by the park'];
const result = (elementId: string, contents = VARIANTS) => ({ type: 'result', actionId: 'rewrite-text', data: { kind: 'element-patches', variants: contents.map((content, i) => ({ name: `Option ${i + 1}`, patches: [{ id: elementId, patch: { content } }] })) } });

type RunHandler = (route: Route, body: any) => Promise<void> | void;
const sse = (events: unknown[]): RunHandler => route => route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: events.map(frame).join('') });

async function setup(page: Page, saved: { summaries?: unknown[]; details?: Record<string, unknown> } = {}) {
  await page.addInitScript(() => { localStorage.setItem('auth_token', 'ask-test'); localStorage.setItem('auth_user', JSON.stringify({ id: 'ask', name: 'Tester', email: 'ask@example.test', plan: 'SOLO' })); localStorage.setItem('theme', 'light'); localStorage.removeItem('v3.toolbarMode'); });
  const document = { id, name: 'Ask', type: 'design', category: 'real-estate', tags: [], canvasData: { canvasWidth: 800, canvasHeight: 600, backgroundColor: '#FFFFFF', elements: [headline, tagline] } };
  const runs: any[] = [];
  const stored = { created: [] as any[], appended: [] as { id: string; body: any }[], patched: [] as { id: string; body: any }[], continued: [] as { id: string; body: any }[] };
  const copies: Record<string, any> = {};
  const state = { handler: sse([result('headline'), { type: 'done' }]) };
  await page.route('**/api/**', route => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    const method = route.request().method();
    if (/\/designs(?:\/[^/]+)?$/.test(path)) return route.fulfill({ json: document });
    if (path.endsWith('/assistant/conversations') && method === 'GET') return route.fulfill({ json: url.searchParams.get('surface') === 'ask' ? saved.summaries ?? [] : [] });
    if (path.endsWith('/assistant/conversations') && method === 'POST') { const body = route.request().postDataJSON(); stored.created.push(body); return route.fulfill({ json: { ...body, messageCount: 0, status: 'open' } }); }
    // US-EDIT-060: the handoff copies the Ask's messages into a panel conversation with new ids, as the server does.
    const handoff = path.match(/\/assistant\/conversations\/([^/]+)\/continue$/);
    if (handoff) {
      const body = route.request().postDataJSON();
      const askId = decodeURIComponent(handoff[1]);
      stored.continued.push({ id: askId, body });
      const source = stored.appended.filter(item => item.id === askId).map(item => item.body);
      let parentId: string | null = null;
      const messages = source.map((message, index) => { const copy = { ...message, id: `ho_${index}`, parentId, request: null, runId: message.runId ?? null, meta: { ...(message.meta ?? {}), from: message.id }, createdAt: new Date(Date.now() + index).toISOString() }; parentId = copy.id; return copy; });
      copies[body.targetId] = { id: body.targetId, title: body.title, designId: id, updatedAt: new Date().toISOString(), messageCount: messages.length, surface: 'panel', status: 'open', currentLeafId: parentId, anchor: null, continuedInId: null, messages };
      return route.fulfill({ json: { ...copies[body.targetId], messages: undefined } });
    }
    const message = path.match(/\/assistant\/conversations\/([^/]+)\/messages$/);
    if (message) { const body = route.request().postDataJSON(); stored.appended.push({ id: message[1], body }); return route.fulfill({ json: body }); }
    const one = path.match(/\/assistant\/conversations\/([^/]+)$/);
    if (one && method === 'PATCH') { const body = route.request().postDataJSON(); stored.patched.push({ id: one[1], body }); return route.fulfill({ json: body }); }
    if (one && method === 'GET') return route.fulfill({ json: copies[decodeURIComponent(one[1])] ?? saved.details?.[decodeURIComponent(one[1])] ?? {} });
    return route.fulfill({ json: [] });
  });
  await page.route('**/api/v1/assistant/runs', async route => { const body = route.request().postDataJSON(); runs.push(body); await state.handler(route, body); });
  await page.goto(`/editor?editor=v3&designId=${id}`, { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('design-canvas')).toBeVisible();
  return { runs, stored, respond: (handler: RunHandler) => { state.handler = handler; } };
}
const art = (page: Page, elementId: string) => page.getByTestId('design-canvas').locator(`[data-element-id="${elementId}"]`);
// Dispatch on the element node: the headless canvas offsets draggable elements, so hit-testing by pixel is unreliable.
const select = async (page: Page, elementId: string) => { await art(page, elementId).dispatchEvent('click'); await expect(page.getByRole('toolbar', { name: 'text formatting' })).toBeVisible(); };
const card = (page: Page) => page.locator('[data-v3-ask-card]');
const reply = (page: Page) => card(page).getByRole('textbox', { name: 'Reply to refine' });
const markers = (page: Page) => page.locator('.v3-ask-marker');
const summary = (page: Page) => page.getByRole('group', { name: 'Asks' });

test('TC-01 Ctrl J on a selected text opens an Ask; a typed request previews, ‹ › flips, Keep applies and stores the Ask', async ({ page }) => {
  const api = await setup(page);
  await select(page, 'headline');
  await page.keyboard.press('Control+j');
  await expect(card(page)).toBeVisible();
  await expect(card(page)).toContainText('@Headline');
  await expect(card(page)).toContainText('text · wording only');
  await expect(markers(page)).toHaveCount(1);
  await reply(page).fill('Make it feel more premium, under 6 words');
  await reply(page).press('Enter');
  await expect(art(page, 'headline')).toContainText(VARIANTS[0]);
  expect(api.runs).toHaveLength(1);
  expect(api.runs[0]).toMatchObject({ surface: 'ask', designId: id, request: { kind: 'message', text: 'Make it feel more premium, under 6 words', sourceText: ORIGINAL }, selection: [{ id: 'headline', type: 'text' }] });
  await expect(card(page)).toContainText('Buildographic · changed wording only · free');
  await expect(card(page)).toContainText('Option 1 of 3');
  await expect(card(page)).toContainText('Previewing on canvas');
  await card(page).getByRole('button', { name: 'Next option' }).click();
  await expect(art(page, 'headline')).toContainText(VARIANTS[1]);
  await card(page).getByRole('button', { name: 'Keep', exact: true }).first().click();
  await expect(card(page)).toHaveCount(0);
  await expect(art(page, 'headline')).toContainText(VARIANTS[1]);
  // Kept markers show only with Show asks.
  await expect(markers(page)).toHaveCount(0);
  await summary(page).getByRole('button', { name: 'Show asks' }).click();
  await expect(markers(page)).toHaveCount(1);
  await expect(markers(page).first()).toHaveAttribute('data-ask-state', 'kept');
  await expect.poll(() => api.stored.patched.map(item => item.body.status)).toEqual(['kept']);
  expect(api.stored.created).toHaveLength(1);
  expect(api.stored.created[0]).toMatchObject({ designId: id, surface: 'ask', anchor: { elementId: 'headline', x: 640, y: 60 } });
  expect(api.stored.appended.map(item => item.body.role)).toEqual(['user', 'assistant']);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(art(page, 'headline')).toContainText(ORIGINAL);
});

test('TC-02 Ask mode: Ctrl J arms, a click opens; a whole-poster request offers Only the Headline; Esc closes and the Ask stays; Discard removes it', async ({ page }) => {
  const api = await setup(page);
  await page.keyboard.press('Control+j');
  await expect(page.getByRole('status').filter({ hasText: 'Click a text to ask about it · Esc cancels' })).toBeVisible();
  await art(page, 'headline').dispatchEvent('click', { clientX: 400, clientY: 200 });
  await expect(card(page)).toBeVisible();
  api.respond(sse([{ type: 'handover', text: 'Also make the whole poster feel warmer.' }, { type: 'done' }]));
  await reply(page).fill('Also make the whole poster feel warmer.');
  await reply(page).press('Enter');
  await expect(card(page)).toContainText('That changes more than the Headline. The Assistant can plan it across the design.');
  await expect(art(page, 'headline')).toContainText(ORIGINAL);
  api.respond(sse([result('headline', ['Warm, refined 3 BHK by the park']), { type: 'done' }]));
  await card(page).getByRole('button', { name: 'Only the Headline' }).click();
  await expect(art(page, 'headline')).toContainText('Warm, refined 3 BHK by the park');
  expect(api.runs[1]).toMatchObject({ surface: 'ask', request: { kind: 'action', actionId: 'rewrite-text', args: { targetId: 'headline', instruction: 'Also make the whole poster feel warmer.' } } });
  await reply(page).press('Escape');
  await expect(card(page)).toHaveCount(0);
  await expect(art(page, 'headline')).toContainText(ORIGINAL);
  await expect(markers(page)).toHaveCount(1);
  await expect(markers(page).first()).toHaveAttribute('data-ask-state', 'open');
  await markers(page).first().click();
  await expect(card(page)).toBeVisible();
  await expect(art(page, 'headline')).toContainText('Warm, refined 3 BHK by the park');
  await card(page).getByRole('button', { name: 'Discard' }).click();
  await expect(markers(page)).toHaveCount(0);
  await expect(art(page, 'headline')).toContainText(ORIGINAL);
  await expect.poll(() => api.stored.patched.map(item => item.body.status)).toEqual(['discarded']);
});

test('TC-03 written asks wait on dashed markers; Run 2 asks runs one per ask in one activity group', async ({ page }) => {
  const api = await setup(page);
  await select(page, 'headline');
  await page.keyboard.press('Control+j');
  await reply(page).fill('Make it feel more premium');
  await reply(page).press('Escape');
  await expect(markers(page).first()).toHaveAttribute('data-ask-state', 'written');
  await art(page, 'tagline').dispatchEvent('contextmenu', { clientX: 300, clientY: 400 });
  await page.getByRole('menu', { name: 'Ask' }).getByRole('menuitem', { name: /Ask Buildographic/ }).click();
  await expect(card(page)).toContainText('@Tagline');
  await reply(page).fill('Shorter, festive');
  await reply(page).press('Escape');
  await expect(summary(page)).toContainText('2 asks · 2 open');
  expect(api.runs).toHaveLength(0);
  api.respond((route, body) => sse([result(body.selection[0].id, [`New ${body.selection[0].id}`]), { type: 'done' }])(route, body));
  await summary(page).getByRole('button', { name: 'Run 2 asks' }).click();
  const group = page.getByRole('region', { name: 'Run 2 asks' });
  await expect(group).toContainText('Ran 2 asks');
  expect(api.runs.map(run => [run.surface, run.selection[0].id, run.request.text])).toEqual([['ask', 'headline', 'Make it feel more premium'], ['ask', 'tagline', 'Shorter, festive']]);
  await expect(markers(page).nth(0)).toHaveAttribute('data-ask-state', 'open');
  await group.getByRole('button', { name: 'Open' }).first().click();
  await expect(card(page)).toContainText('@Headline');
  await expect(art(page, 'headline')).toContainText('New headline');
});

test('TC-04 Ctrl J never fires while typing in a field; a saved design loads its Asks', async ({ page }) => {
  const summaryRow = { id: 'ask_saved1', title: 'Make it premium', designId: id, updatedAt: '2026-12-04T10:00:00Z', messageCount: 1, surface: 'ask', status: 'open', currentLeafId: 'm1', anchor: { elementId: 'tagline', x: 600, y: 250 }, continuedInId: null };
  const detail = { ...summaryRow, messages: [{ id: 'm1', parentId: null, role: 'user', parts: [{ type: 'text', text: 'Make it premium' }], request: null, runId: null, meta: null, createdAt: '2026-12-04T09:59:00Z' }] };
  await setup(page, { summaries: [summaryRow], details: { ask_saved1: detail } });
  await expect(markers(page)).toHaveCount(1);
  await expect(markers(page).first()).toHaveAttribute('aria-label', 'Ask 1: Make it premium · written, not run');
  await expect(summary(page)).toContainText('1 ask · 1 open');
  await select(page, 'headline');
  await page.getByRole('radiogroup', { name: 'Toolbar mode' }).getByRole('radio', { name: 'AI' }).click();
  await page.getByRole('textbox', { name: 'Describe a change' }).click();
  await page.keyboard.press('Control+j');
  await expect(card(page)).toHaveCount(0);
});

// US-EDIT-060 (board C2-5): Ask → Assistant. The same thread, the @Headline chip and the open preview move to the panel;
// nothing is run again; the marker stays as "Continued in Assistant" and leads back to the conversation.
const panel = (page: Page) => page.getByRole('complementary', { name: 'AI Assistant' });
const composer = (page: Page) => panel(page).getByRole('textbox', { name: 'Ask the Assistant' });

test('TC-05 Open in Assistant moves the thread, chip and option to the panel without a run; the marker leads back', async ({ page }) => {
  const api = await setup(page);
  await select(page, 'headline');
  await page.keyboard.press('Control+j');
  await reply(page).fill('Make it feel more premium, under 6 words');
  await reply(page).press('Enter');
  await expect(art(page, 'headline')).toContainText(VARIANTS[0]);
  await card(page).getByRole('button', { name: 'Next option' }).click();
  await expect(art(page, 'headline')).toContainText(VARIANTS[1]);
  await card(page).getByRole('button', { name: 'Open in Assistant ↗' }).click();
  await expect(card(page)).toHaveCount(0);
  await expect(panel(page)).toBeVisible();
  await expect(panel(page)).toContainText('Make it feel more premium, under 6 words');
  await expect(composer(page)).toHaveValue(/^@Headline/);
  // The open preview is carried over: the option the Ask was showing, not kept yet.
  await expect(page.locator('.v3-canvas-caption', { hasText: 'Preview · not kept yet' })).toBeVisible();
  await expect(page.getByTestId('design-canvas').locator('[data-element-id="headline"]')).toContainText(VARIANTS[1]);
  expect(api.runs).toHaveLength(1);
  expect(api.stored.continued).toHaveLength(1);
  expect(api.stored.continued[0].body).toMatchObject({ targetId: expect.stringMatching(/^c_/), title: 'Make it feel more premium, under 6 words' });
  // Discard the panel's preview and close the dock: the marker stays and opens the same conversation, no new handoff.
  await panel(page).getByRole('button', { name: 'Discard', exact: true }).click();
  await expect(page.locator('.v3-canvas-caption', { hasText: 'Preview · not kept yet' })).toHaveCount(0);
  await panel(page).getByRole('button', { name: 'Close Assistant' }).click();
  const marker = markers(page).first();
  await expect(marker).toHaveAttribute('data-ask-state', 'continued');
  await expect(marker).toContainText('Continued in Assistant');
  await marker.click();
  await expect(panel(page)).toBeVisible();
  await expect(panel(page)).toContainText('Make it feel more premium, under 6 words');
  expect(api.stored.continued).toHaveLength(1);
  expect(api.runs).toHaveLength(1);
});

test('TC-06 Continue in Assistant from a whole-poster request puts the words in the composer, unsent', async ({ page }) => {
  const api = await setup(page);
  await select(page, 'headline');
  await page.keyboard.press('Control+j');
  api.respond(sse([{ type: 'handover', text: 'Also make the whole poster feel warmer.' }, { type: 'done' }]));
  await reply(page).fill('Also make the whole poster feel warmer.');
  await reply(page).press('Enter');
  await card(page).getByRole('button', { name: 'Continue in Assistant ↗' }).click();
  await expect(panel(page)).toBeVisible();
  await expect(composer(page)).toHaveValue('@Headline Also make the whole poster feel warmer.');
  expect(api.runs).toHaveLength(1);
  expect(api.stored.continued).toHaveLength(1);
});

// US-EDIT-061: Ask is reachable from a text's ⋯ More menu at any toolbar width, and a Bolder step moves to the panel
// as a preview with the rest of the Ask.
test('TC-07 ⋯ More › Ask Buildographic opens an Ask; Bolder carries into the Assistant as a preview', async ({ page }) => {
  const api = await setup(page);
  await select(page, 'headline');
  await page.getByRole('toolbar', { name: 'text formatting' }).getByRole('button', { name: /^More (text|formatting) options$/ }).click();
  await page.getByRole('menuitem', { name: /Ask Buildographic/ }).click();
  await expect(card(page)).toContainText('@Headline');
  await card(page).getByRole('button', { name: 'Bolder' }).click();
  await expect(card(page)).toContainText('changed weight only · free');
  await expect(art(page, 'headline').getByText(ORIGINAL)).toHaveCSS('font-weight', '500');
  expect(api.runs).toHaveLength(0);
  await card(page).getByRole('button', { name: 'Open in Assistant ↗' }).click();
  await expect(panel(page)).toBeVisible();
  await expect(panel(page)).toContainText('Bolder');
  await expect(panel(page)).not.toContainText("This isn't available yet");
  await expect(page.locator('.v3-canvas-caption', { hasText: 'Preview · not kept yet' })).toBeVisible();
  expect(api.runs).toHaveLength(0);
});
