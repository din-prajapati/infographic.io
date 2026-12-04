import { test, expect, type Page } from '@playwright/test';
// US-EDIT-050 TC-05. Vite only: every /api call and the image are answered here; the photo-adjust run is a mocked event stream.
const id = 'c' + '7'.repeat(24);
const base = { rotation: 0, opacity: 1, locked: false, visible: true };
const photo = { ...base, id: 'photo', type: 'image', name: 'Hero photo', x: 100, y: 100, width: 400, height: 250, zIndex: 1, src: 'https://cdn.example.test/home.svg', cornerRadius: 0, flipHorizontal: false, flipVertical: false, colorOverlay: null, filters: { brightness: 100, contrast: 100, saturation: 100 }, objectFit: 'cover', slot: 'property.heroImage' };
const record = { property: { name: 'Park View', headline: '', address: '1 Park Road', description: '', type: 'residential', country: 'IN', currency: 'INR', amount: '14500000', transaction: 'sale', rentalPeriod: 'month', beds: '3', baths: '2', area: '1800', areaUnit: 'sq ft', status: 'Active', features: [] }, agent: { name: '', phone: '', email: '', agency: '', license: '', photo: '' }, brand: { name: '', logo: '', tagline: '', accent: '' }, photos: [] };
const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="2000" height="1000"><rect width="2000" height="1000" fill="#7aa"/><rect x="1300" y="300" width="200" height="200" fill="#a33"/></svg>';
const FOCAL = { type: 'result', actionId: 'photo-adjust', data: { kind: 'photo-adjust', subject: 'home', focalPoint: { x: 0.7, y: 0.4 } } };

async function setup(page: Page) {
  await page.addInitScript(() => { localStorage.setItem('auth_token', 'quick-edit-test'); localStorage.setItem('auth_user', JSON.stringify({ id: 'quick', name: 'Tester', email: 'quick@example.test', plan: 'SOLO' })); localStorage.setItem('theme', 'light'); });
  const v3Listing = { version: 1, pending: record, applied: record, bindings: { photo: { slot: 'property.heroImage' } }, appliedBindings: { photo: { slot: 'property.heroImage' } }, overrides: {}, detached: [], skipped: [] };
  const document = { id, name: 'Photo', type: 'design', category: 'real-estate', tags: [], canvasData: { canvasWidth: 800, canvasHeight: 600, backgroundColor: '#FFFFFF', elements: [photo], v3Listing } };
  const runs: any[] = [];
  await page.route('https://cdn.example.test/**', route => route.fulfill({ status: 200, contentType: 'image/svg+xml', body: svg }));
  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (/\/designs(?:\/[^/]+)?$/.test(path)) return route.fulfill({ json: document });
    return route.fulfill({ json: [] });
  });
  await page.route('**/api/v1/assistant/runs', route => { runs.push(route.request().postDataJSON()); return route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: [FOCAL, { type: 'done' }].map(e => `data: ${JSON.stringify(e)}\n\n`).join('') }); });
  await page.goto(`/editor?editor=v3&designId=${id}`, { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('design-canvas')).toBeVisible();
  return { runs };
}
const art = (page: Page) => page.getByTestId('design-canvas').locator('[data-element-id="photo"]');
const box = (page: Page) => page.locator('[data-v3-quick-edit]');
// US-EDIT-056 (board C2-1): Quick edit is the toolbar's ✦ AI mode; options sit in "⋯ All AI actions".
const openAi = async (page: Page) => { await page.getByRole('radiogroup', { name: 'Toolbar mode' }).getByRole('radio', { name: 'AI' }).click(); };
const chooseAi = async (page: Page, option: string) => {
  await page.getByRole('button', { name: 'All AI actions' }).click();
  await page.getByRole('menu', { name: 'All AI actions' }).getByRole('menuitem', { name: option, exact: true }).click();
};

const look = (page: Page) => art(page).evaluate(node => node.innerHTML);

test('TC-05 Photo -> AI mode -> Re-centre on the home (mocked focal point) -> Keep -> Undo', async ({ page }) => {
  const api = await setup(page);
  await art(page).dispatchEvent('click', {});
  await expect(page.getByRole('toolbar')).toBeVisible();
  const before = await look(page);
  await openAi(page);
  await page.getByRole('button', { name: 'All AI actions' }).click();
  await expect(page.getByRole('menu', { name: 'All AI actions' })).toContainText("Listing photo. I can re-frame it and adjust the light. I won't add, remove or re-angle anything.");
  await page.getByRole('menu', { name: 'All AI actions' }).getByRole('menuitem', { name: 'Re-centre on the home', exact: true }).click();
  await expect.poll(() => look(page)).not.toBe(before);
  expect(api.runs).toHaveLength(1);
  expect(api.runs[0]).toMatchObject({ surface: 'quick-edit', designId: id, request: { kind: 'action', actionId: 'photo-adjust', args: { elementId: 'photo', subject: 'home', imageUrl: 'https://cdn.example.test/home.svg' } } });
  await box(page).getByRole('button', { name: 'Keep', exact: true }).click();
  await expect(box(page)).toHaveCount(0);
  await expect.poll(() => look(page)).not.toBe(before);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect.poll(() => look(page)).toBe(before);
});

test('TC-01 Light > Brighten makes no request, Keep then Undo', async ({ page }) => {
  const api = await setup(page);
  await art(page).dispatchEvent('click', {});
  await expect(page.getByRole('toolbar')).toBeVisible();
  const before = await look(page);
  await openAi(page);
  await chooseAi(page, 'Brighten');
  await expect.poll(() => look(page)).not.toBe(before);
  await box(page).getByRole('button', { name: 'Keep', exact: true }).click();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect.poll(() => look(page)).toBe(before);
  expect(api.runs).toHaveLength(0);
});
