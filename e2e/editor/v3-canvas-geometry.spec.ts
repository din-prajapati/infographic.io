import { test, expect, type Page } from '@playwright/test';
// Real-browser geometry regressions found in manual milestone testing (2026-12-02). jsdom has no layout, so these
// only show up in a browser: (1) every canvas element was drawn shifted by the artboard's screen offset (a
// display:contents wrapper gave react-rnd a zero rect); (2) a Re-centre crop is in natural-image pixels, but the
// editor sized the image from the box, so a photo whose natural size differs from its box rendered off-frame.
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

test('canvas elements are drawn at their design position inside the artboard', async ({ page }) => {
  await setup(page);
  const board = await page.getByTestId('design-canvas').boundingBox();
  const el = await art(page).boundingBox();
  const zoom = board!.width / 800;
  expect(Math.abs((el!.x - board!.x) - 100 * zoom)).toBeLessThan(2);
  expect(Math.abs((el!.y - board!.y) - 100 * zoom)).toBeLessThan(2);
});

test('a kept Re-centre crop fills its frame when the photo is larger than the box', async ({ page }) => {
  await setup(page);
  await art(page).dispatchEvent('click', {});
  // US-EDIT-056: Quick edit is the toolbar's ✦ AI mode; Re-centre is in "⋯ All AI actions".
  await page.getByRole('radiogroup', { name: 'Toolbar mode' }).getByRole('radio', { name: 'AI' }).click();
  await page.getByRole('button', { name: 'All AI actions' }).click();
  await page.getByRole('menu', { name: 'All AI actions' }).getByRole('menuitem', { name: 'Re-centre on the home', exact: true }).click();
  await box(page).getByRole('button', { name: 'Keep', exact: true }).click();
  await expect(box(page)).toHaveCount(0);
  const frame = await art(page).boundingBox();
  await expect.poll(async () => {
    const img = await art(page).locator('img').boundingBox();
    return !!img && img.x <= frame!.x + 1 && img.y <= frame!.y + 1 && img.x + img.width >= frame!.x + frame!.width - 1 && img.y + img.height >= frame!.y + frame!.height - 1;
  }).toBe(true);
  // Codex review (PR #107): coverage alone does not prove centring. The mocked photo is 2000x1000 with a red square
  // centred at (1400, 400) = the focal point (0.7, 0.4); with this box the crop centres it exactly, so the square's
  // centre must land at the frame's centre.
  const img = (await art(page).locator('img').boundingBox())!;
  const subjectX = img.x + img.width * 0.7, subjectY = img.y + img.height * 0.4;
  expect(Math.abs(subjectX - (frame!.x + frame!.width / 2))).toBeLessThan(frame!.width * 0.03);
  expect(Math.abs(subjectY - (frame!.y + frame!.height / 2))).toBeLessThan(frame!.height * 0.03);
});
