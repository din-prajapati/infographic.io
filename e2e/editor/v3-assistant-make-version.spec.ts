import { test, expect, type Page, type Route } from '@playwright/test';
// US-EDIT-048 TC-03 / TC-06. Vite only: every /api call is mocked; /assistant/runs returns a mocked text/event-stream
// carrying the make-version result event ({type:'result', actionId, data}); data = ({kind:'make-version', status, ctaText?}).
const id = 'c' + '8'.repeat(24);
const base = { rotation: 0, opacity: 1, locked: false, visible: true };
const textEl = (elId: string, slot: string | undefined, content: string, y: number) => ({ ...base, id: elId, type: 'text', name: elId, ...(slot ? { slot, binding: { kind: 'field', slot } } : {}), x: 60, y, width: 500, height: 50, zIndex: 1, content, fontFamily: 'Arial', fontSize: 28, fontWeight: 400, bold: false, italic: false, underline: false, strikethrough: false, color: '#123E62', align: 'left', lineHeight: 1.2, textTransform: 'none', listStyle: 'none' });
const record = { property: { name: 'Lake View Villa', headline: '', address: '1 Lake Road', description: '', type: 'residential', country: 'US', currency: 'USD', amount: '900000', transaction: 'sale', rentalPeriod: 'month', beds: '3', baths: '2', area: '1800', areaUnit: 'sq ft', status: 'Active', features: [] }, agent: { name: '', phone: '', email: '', agency: '', license: '', photo: '' }, brand: { name: '', logo: '', tagline: '', accent: '' }, photos: [] };
const frame = (event: unknown) => `data: ${JSON.stringify(event)}\n\n`;
const withStatus = [textEl('status', 'property.status', 'Active', 60), textEl('price', 'property.price', '$900,000', 140)];
const withoutStatus = [textEl('headline', 'property.name', 'Lake View Villa', 60), textEl('price', 'property.price', '$900,000', 140)];

async function setup(page: Page, elements: any[]) {
  await page.addInitScript(() => { localStorage.setItem('auth_token', 'assistant-test'); localStorage.setItem('auth_user', JSON.stringify({ id: 'assistant', name: 'Tester', email: 'assistant@example.test', plan: 'SOLO' })); });
  const bindings = Object.fromEntries(elements.filter(e => e.slot).map(e => [e.id, { slot: e.slot }]));
  const v3Listing = { version: 1, pending: record, applied: record, bindings, appliedBindings: bindings, overrides: {}, detached: [], skipped: [] };
  const document = { id, name: 'Make version', type: 'design', category: 'real-estate', tags: [], canvasData: { canvasWidth: 800, canvasHeight: 600, backgroundColor: '#FFFFFF', elements, v3Listing } };
  const propertyWrites: string[] = [];
  await page.route('**/api/**', route => {
    const req = route.request(); const path = new URL(req.url()).pathname;
    if (/\/properties/.test(path) && req.method() !== 'GET') propertyWrites.push(`${req.method()} ${path}`);
    if (/\/designs(?:\/[^/]+)?$/.test(path)) return route.fulfill({ json: document });
    return route.fulfill({ json: [] });
  });
  await page.route('**/api/v1/assistant/runs', (route: Route) => route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: [
    frame({ type: 'result', actionId: 'make-version', data: { kind: 'make-version', status: 'SOLD', ctaText: 'Thinking of selling?' } }), frame({ type: 'done' })].join('') }));
  await page.goto(`/editor?editor=v3&designId=${id}`, { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('design-canvas')).toBeVisible();
  return { propertyWrites };
}
const panel = (page: Page) => page.getByRole('complementary', { name: 'AI Assistant', exact: true });
const makeSold = async (page: Page) => {
  await page.getByRole('button', { name: 'AI Assistant', exact: true }).click();
  await panel(page).getByRole('button', { name: 'Sold', exact: true }).click();
};

test('TC-03 Sold: preview shows SOLD, Keep applies it, Listing shows a pending status edit, Undo reverts', async ({ page }) => {
  const api = await setup(page, withStatus);
  await makeSold(page);
  const card = panel(page).locator('.v3-result-card');
  await expect(card).toBeVisible();
  await expect(page.getByTestId('design-canvas').getByText('SOLD')).toBeVisible();
  await card.getByRole('button', { name: 'Keep' }).click();
  await expect(page.getByTestId('design-canvas').getByText('SOLD')).toBeVisible();
  await expect(page.getByTestId('design-canvas').getByText('Active')).toHaveCount(0);
  await page.getByRole('button', { name: 'Listing', exact: true }).click();
  await expect(page.locator('.v3-lp-status', { hasText: 'SOLD' })).toBeVisible();
  await page.keyboard.press('Control+z');
  await expect(page.getByTestId('design-canvas').getByText('Active')).toBeVisible();
  expect(api.propertyWrites).toEqual([]);
});

// M-EDIT-09: no dead end. A design without a status element gets a linked status label in the preview; Keep adds it, Undo removes it.
test('TC-06 a design without a status element: the preview adds a linked SOLD label, Keep applies it, Undo removes it', async ({ page }) => {
  const api = await setup(page, withoutStatus);
  await makeSold(page);
  const card = panel(page).locator('.v3-result-card');
  await expect(card).toBeVisible();
  await expect(card).toContainText('Status label (added)');
  await expect(page.getByTestId('design-canvas').getByText('SOLD', { exact: true })).toBeVisible();
  await card.getByRole('button', { name: 'Keep', exact: true }).click();
  await expect(page.getByTestId('design-canvas').getByText('SOLD', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.getByTestId('design-canvas').getByText('SOLD', { exact: true })).toHaveCount(0);
  expect(api.propertyWrites).toEqual([]);
});
