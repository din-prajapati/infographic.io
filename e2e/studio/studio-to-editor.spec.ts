import { expect, test, type Page, type Route } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CDN, mockWorkspace, property, uploadFile } from '../fixtures/workspace-api';
import { PREMIUM_CANVAS_TEMPLATES } from '../fixtures/premium-templates';

/**
 * M-EDIT-19 — Buildographic Studio to the editor, on the real curated templates with a mocked API: nothing is written
 * to a database and no provider is called.
 */
const shots = process.env.STUDIO_SHOTS;
const shot = async (page: Page, name: string) => { if (shots) await page.screenshot({ path: path.join(shots, `${name}.png`) }); };
const art = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../client/public/template-assets/in/luxury-portrait-alt.jpg');

const villa = property(1, record => {
  Object.assign(record.property, { name: 'Palm Grove Villa', address: 'Bopal, Ahmedabad', country: 'IN', currency: 'INR', amount: '28500000', beds: '4', baths: '4', area: '3200', areaUnit: 'sq ft', type: 'Villa', status: 'For sale', features: ['Private garden', 'Swimming pool', 'Two parking bays', 'Modular kitchen'] });
  Object.assign(record.agent, { name: 'Asha Rao', phone: '+91 98765 43210' });
  record.photos = [{ id: 'p1', name: 'Front', src: `${CDN}/villa.jpg` }];
});
const lakeview = property(2, record => { record.property.name = 'Lakeview Residence'; });

interface Chat { id: string; surface: string; title: string; updatedAt: string; messages: any[] }
async function studio(page: Page, options: { listings?: boolean; theme?: 'light' | 'dark' } = {}) {
  await mockWorkspace(page, { properties: options.listings === false ? [] : [{ ...lakeview, updatedAt: '2026-11-01T00:00:00.000Z' }, { ...villa, updatedAt: '2026-12-01T00:00:00.000Z' }], user: { id: 'user-ws', name: 'Asha Rao', email: 'asha@account.test' }, theme: options.theme });
  const chats = new Map<string, Chat>([['older-chat-0001', { id: 'older-chat-0001', surface: 'studio', title: 'Lakeview Residence story', updatedAt: '2026-11-20T10:00:00.000Z', messages: [
    { id: 't-u', parentId: null, role: 'user', parts: [{ type: 'text', text: 'A story for Lakeview Residence' }, { type: 'studio-request', request: { listingId: lakeview.id, listingName: 'Lakeview Residence' } }] },
    { id: 't-a', parentId: 't-u', role: 'assistant', parts: [{ type: 'studio-reply', status: 'done', blocks: [{ type: 'say', text: 'Your story is ready.' }, { type: 'design', designId: `c${'9'.repeat(24)}`, name: 'Lakeview Residence story' }] }] },
  ] }]]);
  const designs = new Map<string, any>();
  const state = { chats, designs, failTemplates: 0, unexpected: [] as string[] };
  await page.route(`${CDN}/villa.jpg`, route => route.fulfill({ status: 200, contentType: 'image/jpeg', path: art, headers: { 'access-control-allow-origin': '*' } }));
  await page.route('**/api/**', async (route: Route) => {
    const request = route.request(), url = new URL(request.url()), at = url.pathname.replace(/^\/api(?:\/v1)?/, ''), method = request.method();
    const json = (value: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(value) });
    const head = ({ messages, ...chat }: Chat) => ({ ...chat, designId: null, status: 'open', currentLeafId: null, anchor: null, continuedInId: null, messageCount: messages.length });
    if (/generate|assistant\/runs|compose/.test(at)) state.unexpected.push(`${method} ${at}`);
    if (at === '/canvas-templates') {
      if (!url.search.includes('admin_curated') && !url.search.includes('curated')) return json([]);
      if (state.failTemplates > 0) { state.failTemplates--; return json({ message: 'Unavailable' }, 503); }
      const market = url.searchParams.get('market');
      return json(PREMIUM_CANVAS_TEMPLATES.filter(template => !market || !template.markets || (template.markets as string[]).includes(market)).map(template => ({ ...template, thumbnail: template.image, visibility: 'admin_curated', createdAt: '2026-10-01T00:00:00.000Z', updatedAt: '2026-10-01T00:00:00.000Z' })));
    }
    if (at === '/assistant/conversations') {
      if (method === 'GET') return json(url.searchParams.get('surface') === 'studio' ? [...chats.values()].map(head) : []);
      const body = request.postDataJSON();
      if (!chats.has(body.id)) chats.set(body.id, { id: body.id, surface: body.surface ?? 'panel', title: body.title ?? 'New chat', updatedAt: new Date().toISOString(), messages: [] });
      return json(head(chats.get(body.id)!), 201);
    }
    const chat = /^\/assistant\/conversations\/([^/]+)(\/messages)?$/.exec(at);
    if (chat) {
      const found = chats.get(chat[1]);
      if (!found) return json({ message: 'Not found' }, 404);
      if (chat[2]) { found.messages.push(request.postDataJSON()); return json({ ...request.postDataJSON(), createdAt: new Date().toISOString() }, 201); }
      return json({ ...head(found), messages: found.messages.map(message => ({ request: null, meta: null, createdAt: found.updatedAt, ...message })) });
    }
    if (at === '/designs' && method === 'POST') {
      const id = `c${String(designs.size + 1).padStart(24, '0')}`, now = new Date().toISOString();
      designs.set(id, { ...request.postDataJSON(), id, createdAt: now, updatedAt: now });
      return json(designs.get(id), 201);
    }
    if (at === '/designs') return json([...designs.values()]);
    const design = /^\/designs\/(c[a-z0-9]{24})$/.exec(at);
    if (design) return designs.has(design[1]) ? json(designs.get(design[1])) : json({ message: 'Not found' }, 404);
    return route.fallback();
  });
  return state;
}
const box = (page: Page) => page.getByRole('textbox', { name: 'Message the assistant' });
const ready = (page: Page) => expect(page.getByRole('link', { name: 'Edit this design' }).last()).toBeVisible({ timeout: 25_000 });

test('template wall → request → steps → Edit this design → Back to Studio → saved chat', async ({ page }) => {
  // The longest walk here: it draws every template, makes a design and loads the editor and the chat again.
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const state = await studio(page);
  await page.goto('/studio');
  await expect(page.getByRole('heading', { name: 'What shall we market today, Asha?' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Your listing: Palm Grove Villa/ })).toBeVisible();
  // The request box shows two lines and sits at the foot of the page.
  expect((await box(page).boundingBox())!.height).toBeGreaterThanOrEqual(50);
  const homeBox = (await page.locator('.studio-composer').boundingBox())!;
  expect(900 - homeBox.y - homeBox.height).toBeLessThan(40);
  await shot(page, '1-home');

  await page.getByRole('button', { name: 'Open house', exact: true }).click();
  await expect(box(page)).toHaveValue('An open house flyer for ');
  await expect(box(page)).toBeFocused();
  const wall = page.getByRole('region', { name: 'Templates' });
  const flyer = wall.getByRole('button', { name: /open house/i }).first();
  await expect(flyer).toBeVisible();
  await expect(page.getByRole('button', { name: 'Expand chats' })).toBeVisible();
  await expect.poll(() => wall.locator('img').count(), { timeout: 30_000 }).toBeGreaterThan(8);
  await shot(page, '2-wall');
  await flyer.click();
  await expect(flyer).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Remove the template' }).click();
  await expect(flyer).toHaveAttribute('aria-pressed', 'false');
  await flyer.click();
  await shot(page, '3-wall-picked');
  await box(page).fill('An open house flyer for Palm Grove Villa, Sunday 4 to 6 PM');
  await box(page).press('Enter');

  await expect(page).toHaveURL(/\/studio\/c\//);
  const chatUrl = page.url();
  await ready(page);
  await expect(page.getByText('Removed the empty boxes and enlarged the photo')).toBeVisible();
  await expect(page.getByText(/no RERA number yet/)).toBeVisible();
  await page.getByText('Created the open house flyer from the template').click();
  await expect(page.getByText('Put in the first photo from your listing')).toBeVisible();
  await shot(page, '4c-step-open');
  await page.getByText('Created the open house flyer from the template').click();
  await expect(page.getByRole('link', { name: /^Open house flyer.* · Palm Grove Villa$/ })).toHaveAttribute('aria-current', 'page');
  await shot(page, '4-thread');
  expect(state.designs.size).toBe(1);

  await page.getByRole('link', { name: 'Edit this design' }).click();
  await expect(page).toHaveURL(/\/editor\?designId=c0+1&studio=/);
  await expect(page.getByRole('complementary', { name: 'AI Assistant', exact: true })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('textbox', { name: 'Design title' })).toHaveValue('Palm Grove Villa open house flyer');
  const dock = await page.locator('.v3-dock').boundingBox();
  expect(dock!.x).toBeGreaterThan(720);
  await shot(page, '5-editor');
  await page.getByRole('link', { name: 'Back to Studio' }).click();
  await expect(page).toHaveURL(chatUrl);

  // The chat is on the server: a reload shows it again, with the design drawn from its saved state.
  await page.reload();
  await ready(page);
  await expect(page.getByRole('img', { name: 'Preview of Palm Grove Villa open house flyer' })).toBeVisible({ timeout: 20_000 });
  // The chat opens at its latest design, and only the chat scrolls: the request box stays at the foot of the page.
  await expect(page.getByRole('link', { name: 'Edit this design' })).toBeInViewport();
  await shot(page, '4b-thread-reopened');
  expect(await page.locator('.studio-main').evaluate(element => element.scrollHeight - element.clientHeight)).toBe(0);
  const foot = (await page.locator('.studio-composer').boundingBox())!;
  expect(900 - foot.y - foot.height).toBeLessThan(40);
  expect(state.unexpected).toEqual([]);
});

for (const [width, height] of [[1484, 742], [1280, 640]]) {
  test(`${width}x${height}: the whole home fits, and the request box covers nothing`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await studio(page, { theme: 'dark' });
    await page.goto('/studio');
    await expect(page.getByRole('button', { name: /^Your listing: Palm Grove Villa/ })).toBeVisible();
    const kinds = (await page.locator('.studio-kinds').boundingBox())!, composer = (await page.locator('.studio-composer').boundingBox())!;
    // The kinds of design sit directly above the request box.
    expect(composer.y - kinds.y - kinds.height).toBeGreaterThanOrEqual(0);
    expect(composer.y - kinds.y - kinds.height).toBeLessThan(40);
    await expect(page.getByRole('button', { name: 'More kinds of design' })).toHaveCount(0);
    expect(await page.locator('.studio-main').evaluate(element => element.scrollHeight - element.clientHeight)).toBe(0);
    await shot(page, `9-home-${width}`);
  });
}

for (const width of [390, 764]) {
  test(`${width}px: arrows slide the kinds of design, with no scroll bar and no cut-off tile`, async ({ page }) => {
    await page.setViewportSize({ width, height: 672 });
    await studio(page, { theme: 'dark' });
    await page.goto('/studio');
    const more = page.getByRole('button', { name: 'More kinds of design' }), earlier = page.getByRole('button', { name: 'Earlier kinds of design' });
    const sold = page.getByRole('button', { name: 'Sold', exact: true }), openHouse = page.getByRole('button', { name: 'Open house', exact: true });
    await expect(earlier).toHaveAttribute('aria-disabled', 'true');
    await expect(openHouse).toBeInViewport({ ratio: 1 });
    await expect(sold).not.toBeInViewport();
    expect(await page.locator('.studio-kinds').evaluate(row => (row as HTMLElement).offsetHeight - row.clientHeight)).toBe(0);
    await shot(page, `10-arrows-${width}`);
    for (let press = 0; press < 7 && await more.getAttribute('aria-disabled') === 'false'; press += 1) { await more.click(); await page.waitForTimeout(700); }
    await expect(sold).toBeInViewport({ ratio: 0.98 });
    await expect(more).toHaveAttribute('aria-disabled', 'true');
    await shot(page, `10-arrows-${width}-end`);
    await earlier.click();
    await expect(more).toHaveAttribute('aria-disabled', 'false');
    const composer = (await page.locator('.studio-composer').boundingBox())!, row = (await page.locator('.studio-kinds').boundingBox())!;
    expect(row.y + row.height).toBeLessThanOrEqual(composer.y);
  });
}

test('Just listed: the wall leads with the designs made for it, and the Templates gallery holds them too', async ({ page }) => {
  await studio(page);
  await page.goto('/studio');
  await page.getByRole('button', { name: 'Just listed', exact: true }).click();
  const wall = page.getByRole('region', { name: 'Templates' }), cards = wall.getByRole('button', { name: /template$/ });
  await expect(cards.first()).toBeInViewport();
  const names = await cards.evaluateAll(all => all.map(card => card.getAttribute('aria-label') ?? ''));
  expect(names.filter(name => /Just Listed/.test(name))).toHaveLength(5);
  await expect(wall.locator('img').first()).toBeVisible();
  await page.waitForTimeout(6000);
  await shot(page, '12-just-listed-wall');
  await page.goto('/templates');
  const gallery = page.getByTestId('template-card');
  await page.getByPlaceholder('Search templates...').fill('just listed');
  await expect(gallery).toHaveCount(5);
  // A card shows the finished design, not only its background photo.
  const drawn = gallery.locator('img[src^="data:image/"]');
  await expect(drawn).toHaveCount(5, { timeout: 20_000 });
  await shot(page, '12-just-listed-gallery-in');
  await page.getByRole('button', { name: 'United States' }).click();
  await expect(gallery.filter({ hasText: 'Front Porch' })).toBeVisible();
  await expect(drawn).toHaveCount(5, { timeout: 20_000 });
  await shot(page, '12-just-listed-gallery-us');
  await page.getByRole('button', { name: 'Preview Just Listed — Brick Headline' }).click();
  await expect(page.getByTestId('template-preview-dialog')).toBeVisible();
  await shot(page, '12-just-listed-preview');
});

test('the template wall moves in every direction without an end; dragging never picks a template', async ({ page }) => {
  await studio(page);
  await page.goto('/studio');
  await page.getByRole('button', { name: 'Start from a template' }).click();
  const wall = page.getByRole('region', { name: 'Templates' }), cards = wall.getByRole('button', { name: /template$/ });
  await expect(cards.first()).toBeInViewport();
  await page.waitForTimeout(1000);
  await shot(page, '11-wall-open');
  // Each template is met once; the repeats that fill the wall are hidden from assistive tech.
  const shown = await wall.locator('.studio-card').evaluateAll(all => [...new Set(all.map(card => card.getAttribute('aria-label')))]);
  expect(shown.length).toBeGreaterThan(8);
  expect(await cards.count()).toBe(shown.length);
  const places = () => wall.locator('.studio-cell').evaluateAll(cells => cells.map(cell => { const { x, y, right, bottom } = cell.getBoundingClientRect(); return { x, y, right, bottom }; }));
  /** Every part of the wall shows a card nearby, however far it has moved. */
  const filled = async () => {
    const found = await places();
    for (const [x, y] of [[250, 200], [700, 200], [1250, 200], [250, 500], [700, 500], [1250, 500], [1250, 800]]) expect(found.some(box => box.x - 60 < x && x < box.right + 60 && box.y - 60 < y && y < box.bottom + 60), `a card near ${x},${y}`).toBe(true);
  };
  await filled();
  // Pointing at a card makes it stand out: it grows, and the cards beside it make room.
  const spot = wall.locator('.studio-cell').nth(3), beside = wall.locator('.studio-cell').nth(4);
  await box(page).hover();
  await page.waitForTimeout(600);
  const rest = { card: (await spot.locator('button').boundingBox())!, beside: (await beside.boundingBox())! };
  await spot.hover();
  await page.waitForTimeout(600);
  await shot(page, '11-wall-hover');
  expect((await spot.locator('button').boundingBox())!.width).toBeGreaterThan(rest.card.width * 1.04);
  expect((await beside.boundingBox())!.x).toBeGreaterThan(rest.beside.x + 10);
  await box(page).hover();
  await page.waitForTimeout(600);
  expect((await beside.boundingBox())!.x).toBeCloseTo(rest.beside.x, 0);
  const before = await places();
  await page.mouse.move(700, 350);
  for (const [x, y] of [[0, 900], [1700, 0], [-5300, -7400]]) { await page.mouse.wheel(x, y); await page.waitForTimeout(700); await filled(); }
  expect(await places()).not.toEqual(before);
  await page.mouse.down();
  await page.mouse.move(480, 240, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(700);
  await filled();
  await shot(page, '11-wall-moved');
  await expect(page.getByRole('button', { name: 'Remove the template' })).toHaveCount(0);
  // The keyboard brings a card that is out of view back into it.
  await page.getByRole('button', { name: 'Close templates' }).focus();
  await page.keyboard.press('Shift+Tab');
  await expect(wall.locator('.studio-card:focus')).toBeInViewport({ ratio: 0.95 });
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Remove the template' })).toBeVisible();
});

test('the start switch opens the template wall, or the listings to begin with', async ({ page }) => {
  await studio(page);
  await page.goto('/studio');
  await page.getByRole('button', { name: 'Start from a template' }).click();
  await expect(page.getByRole('region', { name: 'Templates' })).toBeVisible();
  await page.getByRole('button', { name: 'Close templates' }).click();
  await page.getByRole('button', { name: 'Start from a listing' }).click();
  await page.getByRole('dialog', { name: 'Choose a listing' }).getByRole('button', { name: /Lakeview Residence/ }).click();
  await expect(page.getByRole('button', { name: /^Your listing: Lakeview Residence/ })).toBeVisible();
});

test('while Studio works, Send becomes Stop; stopping makes no design', async ({ page }) => {
  const state = await studio(page);
  let release = () => {};
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.goto('/studio');
  await expect(page.getByRole('button', { name: /^Your listing: Palm Grove Villa/ })).toBeVisible();
  // Hold the listing, the first thing a request reads.
  await page.route(`**/api/**/${villa.id}*`, async route => { await held; await route.fallback(); });
  await box(page).fill('A listing post for');
  await box(page).press('Enter');
  const stop = page.getByRole('button', { name: 'Stop', exact: true });
  await expect(stop).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send' })).toHaveCount(0);
  await shot(page, '4a-working');
  await stop.click();
  release();
  await expect(page.getByRole('button', { name: 'Send' })).toBeVisible();
  expect(state.designs.size).toBe(0);
});

test('a follow-up Studio cannot do points to the editor; another kind of design makes a second version', async ({ page }) => {
  const state = await studio(page);
  await page.goto('/studio');
  await box(page).fill('A listing post for');
  await box(page).press('Enter');
  await ready(page);
  await expect(page.getByText(/You didn’t choose a template/)).toBeVisible();
  await box(page).fill('Make the headline gold');
  await box(page).press('Enter');
  await expect(page.getByText(/open the design and ask the Assistant there/)).toBeVisible();
  expect(state.designs.size).toBe(1);
  await box(page).fill('Now a story');
  await box(page).press('Enter');
  await expect(page.getByRole('link', { name: 'Edit this design' })).toHaveCount(2, { timeout: 25_000 });
  expect([...state.designs.values()][1].name).toBe('Palm Grove Villa story');
});

test('the + menu adds a past design, an uploaded photo and another listing to the request', async ({ page }) => {
  const state = await studio(page);
  await page.goto('/studio');
  await box(page).fill('A listing post for');
  await box(page).press('Enter');
  await ready(page);
  await page.getByRole('button', { name: 'New chat' }).click();
  await expect(page).toHaveURL(/\/studio$/);
  const add = async (item: string) => { await page.getByRole('button', { name: 'Add to your request' }).click(); await page.getByRole('menuitem', { name: item }).click(); };
  await add('Past designs');
  await page.getByRole('dialog', { name: 'Start from a past design' }).getByRole('button', { name: /Palm Grove Villa post/ }).click();
  await expect(page.getByRole('button', { name: 'Remove the template' })).toBeVisible();
  await add('Choose another listing');
  await page.getByRole('dialog', { name: 'Choose a listing' }).getByRole('button', { name: /Lakeview Residence/ }).click();
  await expect(page.getByRole('button', { name: /^Your listing: Lakeview Residence/ })).toBeVisible();
  await page.locator('input[type=file][aria-label="Upload a photo"]').setInputFiles(uploadFile());
  await expect(page.getByRole('img', { name: 'The photo you chose' })).toBeVisible();
  await page.getByRole('button', { name: 'Send' }).click();
  await ready(page);
  await expect(page.getByText(/I’ll start from your past design/)).toBeVisible();
  const [first, second] = [...state.designs.values()];
  expect(second).toMatchObject({ name: 'Lakeview Residence post' });
  expect(JSON.stringify(second.canvasData)).toContain(`${CDN}/upload-`);
  expect(JSON.stringify(second.canvasData.elements)).not.toContain('2.85 Cr');
  expect(first.name).toBe('Palm Grove Villa post');
});

test('a failed photo upload says why and the request can still be sent', async ({ page }) => {
  await studio(page);
  await page.route('**/api/v1/media', route => route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ message: 'Storage is unavailable' }) }));
  await page.goto('/studio');
  await page.locator('input[type=file][aria-label="Upload a photo"]').setInputFiles(uploadFile());
  const notice = page.locator('.studio').getByRole('alert');
  await expect(notice).toBeVisible();
  await expect(notice).not.toBeEmpty();
  await expect(page.getByRole('img', { name: 'The photo you chose' })).toHaveCount(0);
  await box(page).fill('A listing post for');
  await expect(page.getByRole('button', { name: 'Send' })).toBeEnabled();
});

test('with the listing photo selected in the editor, Use another listing photo opens the Listing panel', async ({ page }) => {
  const state = await studio(page);
  await page.goto('/studio');
  await box(page).fill('A listing post for');
  await box(page).press('Enter');
  await ready(page);
  const hero = [...state.designs.values()][0].canvasData.elements.find((element: any) => element.slot === 'property.heroImage');
  await page.getByRole('link', { name: 'Edit this design' }).click();
  await page.getByTestId('design-canvas').locator(`[data-element-id="${hero.id}"]`).click({ position: { x: 20, y: 60 } });
  await page.getByRole('button', { name: 'Use another listing photo' }).click();
  await expect(page.getByRole('button', { name: 'Listing', exact: true })).toHaveAttribute('aria-pressed', 'true');
  expect(state.unexpected).toEqual([]);
});

test('chats collapse, search and open; a deleted design and an unknown chat say so', async ({ page }) => {
  await studio(page);
  await page.goto('/studio');
  await expect(page.getByRole('link', { name: 'Lakeview Residence story' })).toBeVisible();
  const search = page.getByRole('textbox', { name: 'Search chats' });
  expect((await search.boundingBox())!.y).toBeLessThan((await page.getByRole('button', { name: 'New chat' }).boundingBox())!.y);
  await search.fill('zebra');
  await expect(page.getByText('No chats match your search.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear search' }).click();
  await page.getByRole('button', { name: 'Collapse chats' }).click();
  await expect(search).toBeHidden();
  await page.getByRole('button', { name: 'Expand chats' }).click();
  await page.getByRole('link', { name: 'Lakeview Residence story' }).click();
  await expect(page.getByText('This design was deleted.')).toBeVisible();
  await page.goto('/studio/c/not-a-chat-1');
  await expect(page.getByRole('heading', { name: 'This chat isn’t available' })).toBeVisible();
  await page.getByRole('button', { name: 'Start a new chat' }).click();
  await expect(page).toHaveURL(/\/studio$/);
});

test('Create opens the popup; a searched format becomes a named blank page with help and no export', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await studio(page);
  await page.goto('/studio');
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  const popup = page.getByRole('dialog', { name: 'Create a design' });
  await expect(popup.getByRole('textbox', { name: 'Search formats' })).toBeFocused();
  await expect(popup.getByRole('region', { name: 'Recently used' })).toHaveCount(0);
  await shot(page, '6-create');
  await popup.getByRole('textbox', { name: 'Search formats' }).fill('zebra');
  await expect(popup.getByText(/No format matches your search/)).toBeVisible();
  await popup.getByRole('button', { name: 'Custom size' }).click();
  await popup.getByRole('textbox', { name: 'Width (px)' }).fill('50');
  await popup.getByRole('textbox', { name: 'Height (px)' }).fill('800');
  await popup.getByRole('button', { name: 'Create design' }).click();
  await expect(popup.getByRole('alert')).toHaveText('Enter a width and height from 100 to 10,000.');
  await popup.getByRole('textbox', { name: 'Search formats' }).fill('instagram square');
  await popup.getByRole('button', { name: 'Instagram post' }).click();
  await expect(page.getByRole('heading', { name: 'Your blank Instagram post is ready' })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('textbox', { name: 'Design title' })).toHaveValue('Untitled Instagram post');
  await expect(page.getByTitle('Add something to the page first')).toBeDisabled();
  await shot(page, '7-blank');
  await page.getByRole('link', { name: /Pick a template in Studio/ }).click();
  await expect(page).toHaveURL(/\/studio$/);
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(popup.getByRole('region', { name: 'Recently used' }).getByRole('button')).toHaveText(['Instagram post']);
});

test('templates that fail to load can be tried again; without a listing nothing can be sent', async ({ page }) => {
  const state = await studio(page, { listings: false });
  state.failTemplates = 2;
  await page.goto('/studio');
  await expect(page.getByRole('link', { name: 'Add your first listing' })).toHaveAttribute('href', '/listings/new');
  await box(page).fill('A story');
  await expect(page.getByRole('button', { name: 'Send' })).toBeDisabled();
  await expect(page.getByText(/Templates couldn’t be loaded/)).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('button', { name: /template$/ }).first()).toBeVisible();
});

for (const theme of ['light', 'dark'] as const) {
  test(`${theme}, 390px: nothing runs off the page; the chat panel opens over it`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await studio(page, { theme });
    await page.goto('/studio');
    await expect(page.getByRole('button', { name: 'Send' })).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await shot(page, `8-mobile-${theme}`);
    await page.getByRole('button', { name: 'Expand chats' }).click();
    await page.getByRole('link', { name: 'Lakeview Residence story' }).click();
    await expect(page.getByRole('textbox', { name: 'Search chats' })).toBeHidden();
    await expect(page.getByText('Your story is ready.')).toBeVisible();
  });
}
