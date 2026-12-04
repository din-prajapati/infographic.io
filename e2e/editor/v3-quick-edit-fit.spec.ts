import { test, expect, type Page } from '@playwright/test';
// US-EDIT-049 TC-04. Vite only: every /api call is answered here. Fit to box must make no assistant request.
const id = 'c' + '6'.repeat(24);
const base = { rotation: 0, opacity: 1, locked: false, visible: true };
const text = (over: Record<string, unknown>) => ({ ...base, type: 'text', fontFamily: 'Arial', fontSize: 28, fontWeight: 400, bold: false, italic: false, underline: false, strikethrough: false, color: '#123E62', align: 'left', lineHeight: 1.2, textTransform: 'none', listStyle: 'none', ...over });
// 40px price in a 150x40 box: it overflows, so Fit to box must shrink it.
const price = text({ id: 'price', name: 'Price', x: 280, y: 200, width: 150, height: 40, zIndex: 2, fontSize: 40, content: '₹1.45 Cr Onwards Only', slot: 'property.price' });
const record = { property: { name: 'Park View', headline: '', address: '1 Park Road', description: '', type: 'residential', country: 'IN', currency: 'INR', amount: '14500000', transaction: 'sale', rentalPeriod: 'month', beds: '3', baths: '2', area: '1800', areaUnit: 'sq ft', status: 'Active', features: [] }, agent: { name: '', phone: '', email: '', agency: '', license: '', photo: '' }, brand: { name: '', logo: '', tagline: '', accent: '' }, photos: [] };

async function setup(page: Page) {
  await page.addInitScript(() => { localStorage.setItem('auth_token', 'quick-edit-test'); localStorage.setItem('auth_user', JSON.stringify({ id: 'quick', name: 'Tester', email: 'quick@example.test', plan: 'SOLO' })); localStorage.setItem('theme', 'light'); });
  const v3Listing = { version: 1, pending: record, applied: record, bindings: { price: { slot: 'property.price' } }, appliedBindings: { price: { slot: 'property.price' } }, overrides: {}, detached: [], skipped: [] };
  const document = { id, name: 'Fit', type: 'design', category: 'real-estate', tags: [], canvasData: { canvasWidth: 800, canvasHeight: 600, backgroundColor: '#FFFFFF', elements: [price], v3Listing } };
  const runs: unknown[] = [];
  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (/\/designs(?:\/[^/]+)?$/.test(path)) return route.fulfill({ json: document });
    return route.fulfill({ json: [] });
  });
  await page.route('**/api/v1/assistant/runs', route => { runs.push(route.request().postDataJSON()); return route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: 'data: {"type":"done"}\n\n' }); });
  await page.goto(`/editor?editor=v3&designId=${id}`, { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('design-canvas')).toBeVisible();
  return { runs };
}
const art = (page: Page) => page.getByTestId('design-canvas').locator('[data-element-id="price"]');
const box = (page: Page) => page.locator('[data-v3-quick-edit]');
// US-EDIT-056 (board C2-1): Quick edit is the toolbar's ✦ AI mode; options sit in "⋯ All AI actions".
const openAi = async (page: Page) => { await page.getByRole('radiogroup', { name: 'Toolbar mode' }).getByRole('radio', { name: 'AI' }).click(); };
const chooseAi = async (page: Page, option: string) => {
  await page.getByRole('button', { name: 'All AI actions' }).click();
  await page.getByRole('menu', { name: 'All AI actions' }).getByRole('menuitem', { name: option, exact: true }).click();
};

const fontSizeOf = (page: Page) => art(page).evaluate(node => parseFloat(getComputedStyle(node.querySelector('[style*="font-size"]') ?? node).fontSize));

test('TC-04 a linked price: Size > Fit to box -> Keep -> Undo, with no assistant request', async ({ page }) => {
  const api = await setup(page);
  await art(page).dispatchEvent('click', {});
  await expect(page.getByRole('toolbar')).toBeVisible();
  const before = await fontSizeOf(page);
  await openAi(page);
  await expect(page.locator('[data-v3-ai-bar]')).toContainText('Change in Listing →');
  await chooseAi(page, 'Fit to box');
  await expect.poll(() => fontSizeOf(page)).toBeLessThan(before);
  await expect(art(page)).toContainText('₹1.45 Cr Onwards Only');
  await box(page).getByRole('button', { name: 'Keep', exact: true }).click();
  await expect(box(page)).toHaveCount(0);
  await expect.poll(() => fontSizeOf(page)).toBeLessThan(before);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect.poll(() => fontSizeOf(page)).toBe(before);
  expect(api.runs).toHaveLength(0);
});
