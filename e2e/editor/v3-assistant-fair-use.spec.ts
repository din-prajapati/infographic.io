import { test, expect, type Page } from '@playwright/test';

// TC-PAY-122-06 (US-PAY-122 AC1, AC4, AC5). Vite only: every /api call is answered here; no backend.
// The 429 body is the one the API really sends after its global error filter (US-PAY-121):
// { statusCode, message, code, limit, used, resetsAt }.

const id = 'c' + '7'.repeat(24); // cuid-shaped, like the other mocked specs (the editor rejects other ids)
const base = { rotation: 0, opacity: 1, locked: false, visible: true };
const text = (over: Record<string, unknown>) => ({ ...base, type: 'text', fontFamily: 'Arial', fontSize: 28, fontWeight: 400, bold: false, italic: false, underline: false, strikethrough: false, color: '#123E62', align: 'left', lineHeight: 1.2, textTransform: 'none', listStyle: 'none', ...over });
const headline = text({ id: 'headline', name: 'Headline', x: 280, y: 60, width: 500, height: 60, zIndex: 1, content: 'Spacious 3 BHK home near the park' });
// A linked price that overflows its box, so Size > Fit to box (a browser preset) has work to do.
const price = text({ id: 'price', name: 'Price', x: 280, y: 200, width: 150, height: 40, zIndex: 2, fontSize: 40, content: '₹1.45 Cr Onwards Only', slot: 'property.price' });
const record = { property: { name: 'Park View', headline: '', address: '1 Park Road', description: '', type: 'residential', country: 'IN', currency: 'INR', amount: '14500000', transaction: 'sale', rentalPeriod: 'month', beds: '3', baths: '2', area: '1800', areaUnit: 'sq ft', status: 'Active', features: [] }, agent: { name: '', phone: '', email: '', agency: '', license: '', photo: '' }, brand: { name: '', logo: '', tagline: '', accent: '' }, photos: [] };

const RESETS_AT = new Date(Date.now() + 3_600_000).toISOString();
const LIMIT_MESSAGE = 'Daily limit reached · resets at midnight IST';

async function setup(page: Page, opts: { remaining: number }) {
  await page.addInitScript(() => {
    localStorage.setItem('auth_token', 'fair-use-test');
    localStorage.setItem('auth_user', JSON.stringify({ id: 'usr1', name: 'Tester', email: 'fair@example.test', plan: 'SOLO' }));
    localStorage.setItem('theme', 'light');
  });
  const v3Listing = { version: 1, pending: record, applied: record, bindings: { price: { slot: 'property.price' } }, appliedBindings: { price: { slot: 'property.price' } }, overrides: {}, detached: [], skipped: [] };
  const document = { id, name: 'Fair use test', type: 'design', category: 'real-estate', tags: [], canvasData: { canvasWidth: 800, canvasHeight: 600, backgroundColor: '#FFFFFF', elements: [headline, price], v3Listing } };
  const runs: unknown[] = [];

  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (/\/designs(?:\/[^/]+)?$/.test(path)) return route.fulfill({ json: document });
    if (path.endsWith('/assistant/fair-use')) return route.fulfill({ json: { limit: 20, used: 20 - opts.remaining, remaining: opts.remaining, resetsAt: RESETS_AT } });
    return route.fulfill({ json: [] });
  });
  await page.route('**/api/v1/assistant/runs', async route => {
    runs.push(route.request().postDataJSON());
    await route.fulfill({
      status: 429,
      contentType: 'application/json',
      body: JSON.stringify({ statusCode: 429, message: 'Http Exception', code: 'daily_limit', limit: 20, used: 20, resetsAt: RESETS_AT }),
    });
  });
  await page.goto(`/editor?editor=v3&designId=${id}`, { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('design-canvas')).toBeVisible();
  return { runs };
}

const art = (page: Page, elementId: string) => page.getByTestId('design-canvas').locator(`[data-element-id="${elementId}"]`);
// Dispatch the click on the element node: the headless canvas offsets draggable elements, so hit-testing by pixel is unreliable.
const select = async (page: Page, elementId: string) => { await art(page, elementId).dispatchEvent('click'); await expect(page.getByRole('toolbar').first()).toBeVisible(); };
const aiMode = async (page: Page) => {
  const radio = page.getByRole('radiogroup', { name: 'Toolbar mode' }).getByRole('radio', { name: 'AI' });
  if (await radio.getAttribute('aria-checked') !== 'true') await radio.click();
  await expect(page.getByRole('textbox', { name: 'Describe a change' })).toBeVisible();
};
const allActions = (page: Page) => page.getByRole('menu', { name: 'All AI actions' });

test('TC-PAY-122-06a limit reached at load: free AI options are disabled, Fit to box (a browser preset) still works', async ({ page }) => {
  const { runs } = await setup(page, { remaining: 0 });

  await select(page, 'headline');
  await aiMode(page);
  const toolbar = page.getByRole('toolbar', { name: 'text formatting' });
  await expect(toolbar.getByRole('button', { name: 'Shorter', exact: true })).toBeDisabled();
  await expect(toolbar.getByRole('button', { name: 'More premium', exact: true })).toBeDisabled();
  await expect(toolbar.getByRole('button', { name: 'Translate' })).toBeDisabled();
  const describe = page.getByRole('textbox', { name: 'Describe a change' });
  await expect(describe).toBeDisabled();
  await expect(describe).toHaveAttribute('placeholder', 'Free AI requests are back at midnight IST');
  await page.getByRole('button', { name: 'All AI actions' }).click();
  await expect(allActions(page).getByRole('menuitem', { name: 'Shorter', exact: true })).toBeDisabled();
  await page.keyboard.press('Escape');

  // AC5: a browser preset stays enabled and runs with no assistant request.
  await select(page, 'price');
  await aiMode(page);
  await page.getByRole('button', { name: 'All AI actions' }).click();
  const fit = allActions(page).getByRole('menuitem', { name: 'Fit to box', exact: true });
  await expect(fit).toBeEnabled();
  await fit.click();
  await expect(page.getByRole('button', { name: 'Keep' })).toBeVisible();
  expect(runs).toHaveLength(0);
});

test('TC-PAY-122-06b a run refused with daily_limit shows the limit message in the preview bar and disables free options', async ({ page }) => {
  const { runs } = await setup(page, { remaining: 3 });

  await select(page, 'headline');
  await aiMode(page);
  const toolbar = page.getByRole('toolbar', { name: 'text formatting' });
  const shorter = toolbar.getByRole('button', { name: 'Shorter', exact: true });
  await expect(shorter).toBeEnabled();
  await shorter.click();

  // The preview bar (the Assistant panel, mounted but hidden, carries the same copy — so scope to the bar).
  const bar = page.getByRole('toolbar', { name: 'Preview of Shorter' });
  await expect(bar.getByText(LIMIT_MESSAGE)).toBeVisible();
  await expect(bar.getByText('Bolder, Lighter, Fit to box and paid actions still work.')).toBeVisible();
  await expect(shorter).toBeDisabled();
  await expect(toolbar.getByRole('button', { name: /Again: Shorter/ })).toBeDisabled();
  expect(runs).toHaveLength(1);
});
