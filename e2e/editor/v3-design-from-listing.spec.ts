/** US-EDIT-068 — "Design from my listing" in V3 (TC-EDIT-068-05, TC-EDIT-068-08).
 * MOCKED: Vite only; every /api call is answered here. No backend, no paid generation.
 */
import { test, expect, type Page } from '@playwright/test';

const id = 'c' + '8'.repeat(24);
const base = { rotation: 0, opacity: 1, locked: false, visible: true };
const headline = { ...base, id: 'headline', type: 'text', name: 'Headline', x: 60, y: 60, width: 500, height: 60, zIndex: 1, content: 'Lake View Villa', fontFamily: 'Arial', fontSize: 28, fontWeight: 700, bold: true, italic: false, underline: false, strikethrough: false, color: '#123E62', align: 'left', lineHeight: 1.2, textTransform: 'none', listStyle: 'none' };
const record = { property: { name: 'Lake View Villa', headline: 'Lake View Villa', address: '1 Lake Road', description: '', type: 'residential', country: 'IN', currency: 'INR', amount: '42000000', transaction: 'sale', rentalPeriod: 'month', beds: '3', baths: '2', area: '1800', areaUnit: 'sq ft', status: 'Active', features: ['Garden', 'Covered parking'] }, agent: { name: '', phone: '', email: '', agency: '', license: '', photo: '' }, brand: { name: '', logo: '', tagline: '', accent: '' }, photos: [] };
const svg = (fill: string) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="${fill}"/></svg>`);
const LABEL = 'Illustrative image — not the actual property';

async function setup(page: Page, opts: { generateStatus?: number } = {}) {
  await page.addInitScript(() => { localStorage.setItem('auth_token', 'dfl-test'); localStorage.setItem('auth_user', JSON.stringify({ id: 'dfl', name: 'Tester', email: 'dfl@example.test', plan: 'SOLO' })); localStorage.setItem('theme', 'light'); });
  const v3Listing = { version: 1, pending: record, applied: record, bindings: {}, appliedBindings: {}, overrides: {}, detached: [], skipped: [], appliedListingId: 'prop-1', selectedListingId: 'prop-1', selectedListingVersion: 3 };
  const design = { id, name: 'Design from listing', type: 'design', category: 'real-estate', tags: [], canvasData: { canvasWidth: 800, canvasHeight: 600, backgroundColor: '#FFFFFF', elements: [headline], v3Listing } };
  const model = { generations: [] as any[], polls: 0 };
  await page.route('**/api/**', route => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    const method = route.request().method();
    if (/\/designs(?:\/[^/]+)?$/.test(path)) return route.fulfill({ json: design });
    if (/\/properties\/prop-1$/.test(path)) return route.fulfill({ json: { id: 'prop-1', version: 3, record, createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z' } });
    if (/\/infographics\/generations$/.test(path) && method === 'POST') {
      model.generations.push(route.request().postDataJSON());
      if (opts.generateStatus) return route.fulfill({ status: opts.generateStatus, json: { statusCode: opts.generateStatus, code: 'out_of_credits', message: 'Not enough credits' } });
      return route.fulfill({ json: { id: 'inf-1', status: 'processing' } });
    }
    if (/\/infographics\/generations\/inf-1\/status$/.test(path)) { model.polls++; return route.fulfill({ json: { id: 'inf-1', status: 'completed' } }); }
    if (/\/infographics\/generations\/inf-1\/variations$/.test(path)) return route.fulfill({ json: ['#7aa6c2', '#c9a27a', '#8fb38a'].map((fill, i) => ({
      id: `inf-1_var_${i + 1}`, imageUrl: svg(fill), title: `Variation ${i + 1}`, description: '', composition: 'background', imageKind: 'illustrative-property', leftOutFeatures: ['pool'], auditId: 'audit-1',
    })) });
    return route.fulfill({ json: [] });
  });
  await page.goto(`/editor?editor=v3&designId=${id}`, { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('design-canvas').getByText('Lake View Villa', { exact: true })).toBeVisible();
  return model;
}
const panel = (page: Page) => page.getByRole('complementary', { name: 'AI Assistant', exact: true });
async function openCard(page: Page) {
  await page.getByRole('button', { name: 'AI Assistant', exact: true }).click();
  const p = panel(page);
  const entry = p.getByRole('button', { name: /^Design from my listing/ });
  await expect(entry).toContainText('10 credits');
  await expect(p.getByRole('button', { name: /^Design ideas from my listing/ })).toBeVisible();
  await entry.click();
  const card = p.getByRole('region', { name: 'Design from my listing' });
  await expect(card).toContainText('Add a listing photo for the best result');
  return card;
}

test('TC-EDIT-068-05 pill → Generate an image instead → 3 taps → 10 credits → 3 labelled options → Keep → Undo', async ({ page }) => {
  const model = await setup(page);
  const card = await openCard(page);
  expect(model.generations).toHaveLength(0);
  await card.getByRole('button', { name: 'Generate an image instead', exact: true }).click();
  await card.getByRole('button', { name: 'Living room', exact: true }).click();
  await card.getByRole('button', { name: 'Villa', exact: true }).click();
  await card.getByRole('button', { name: 'Traditional Indian', exact: true }).click();
  await card.getByRole('textbox', { name: 'Mood and look' }).fill('Evening light with a swimming pool');
  await expect(card).toContainText("Your listing doesn't have a pool, so it won't be in the image.");
  await expect(card).toContainText("This creates an illustrative image, not a photo of the property. I'll disclose it where required.");
  await card.getByRole('button', { name: 'Generate · 10 credits', exact: true }).click();

  const result = panel(page).getByRole('region', { name: 'Designs from my listing' });
  await expect(result).toBeVisible({ timeout: 15_000 });
  expect(model.generations).toHaveLength(1);
  expect(model.generations[0].illustrativeProperty).toEqual({ propertyId: 'prop-1', acknowledged: true, note: 'Evening light with a swimming pool',
    answers: { view: 'living-room', homeType: 'villa', style: 'traditional-indian', features: ['Garden', 'Covered parking'] } });
  expect(model.generations[0].photoReference).toBeUndefined();
  await expect(result.getByRole('group', { name: 'Result options' }).getByRole('button')).toHaveCount(3);
  await expect(panel(page)).toContainText("I left out the pool: it isn't in your listing.");
  await expect(panel(page).getByRole('button', { name: 'Add pool to Listing' })).toBeVisible();

  // Preview: the label shows, without × (not removable until kept); the linked text stays on top.
  const canvas = page.getByTestId('design-canvas');
  await expect(canvas.getByRole('note', { name: `AI image label: ${LABEL}` })).toBeVisible();
  await expect(canvas.getByRole('button', { name: 'Remove AI image label' })).toHaveCount(0);
  await expect(canvas.getByText('Lake View Villa', { exact: true })).toBeVisible();

  await result.getByRole('button', { name: 'Keep', exact: true }).click();
  await expect(canvas.getByRole('note', { name: `AI image label: ${LABEL}` })).toBeVisible();
  await expect(canvas.getByRole('button', { name: 'Remove AI image label' })).toBeVisible();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(canvas.getByRole('note', { name: `AI image label: ${LABEL}` })).toHaveCount(0);
  await expect(canvas.getByText('Lake View Villa', { exact: true })).toBeVisible();
});

test('TC-EDIT-068-08 402 → Not enough credits · See plans, no preview', async ({ page }) => {
  const model = await setup(page, { generateStatus: 402 });
  const card = await openCard(page);
  await card.getByRole('button', { name: 'Generate an image instead', exact: true }).click();
  await card.getByRole('button', { name: 'Generate · 10 credits', exact: true }).click();
  await expect(card.getByRole('alert')).toContainText('Not enough credits · See plans');
  await expect(card.getByRole('link', { name: 'See plans' })).toHaveAttribute('href', '/pricing');
  expect(model.generations).toHaveLength(1);
  expect(model.polls).toBe(0);
  await expect(page.getByTestId('design-canvas').getByRole('note')).toHaveCount(0);
});
