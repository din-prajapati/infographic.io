import { test, expect, type Page } from '@playwright/test';
// US-EDIT-008 TC-01/02/03. Vite only: every /api call is mocked, including the balance.
// Contract change (US-PAY-129 TC-PAY-129-03): the panel reads GET /usage/credits and says "N credits left · ≈ M designs";
// 0 left reads "Out of credits · refills on <date> · See plans". `remaining`/`limit` below are credits.
// D8 (owner, 2026-12-02): Generate a background ships hidden (GENERATE_BACKGROUND_ENABLED = false, BL-66), so these
// assert the shipped behaviour: no paid pill. The enabled-pill cost / 0-left cases are covered in V3AssistantPanel.spec.tsx.
const id = 'c' + '8'.repeat(24);
const base = { rotation: 0, opacity: 1, locked: false, visible: true };
const headline = { ...base, id: 'headline', type: 'text', name: 'Headline', x: 60, y: 60, width: 500, height: 60, zIndex: 1, content: 'Lake View Villa', fontFamily: 'Arial', fontSize: 28, fontWeight: 400, bold: false, italic: false, underline: false, strikethrough: false, color: '#123E62', align: 'left', lineHeight: 1.2, textTransform: 'none', listStyle: 'none' };
const record = { property: { name: 'Lake View Villa', headline: '', address: '1 Lake Road', description: '', type: 'residential', country: 'US', currency: 'USD', amount: '900000', transaction: 'sale', rentalPeriod: 'month', beds: '3', baths: '2', area: '1800', areaUnit: 'sq ft', status: 'Active', features: [] }, agent: { name: '', phone: '', email: '', agency: '', license: '', photo: '' }, brand: { name: '', logo: '', tagline: '', accent: '' }, photos: [] };

type Quota = { remaining: number; limit: number } | 'error';
async function setup(page: Page, quota: Quota) {
  await page.addInitScript(() => { localStorage.setItem('auth_token', 'assistant-test'); localStorage.setItem('auth_user', JSON.stringify({ id: 'assistant', name: 'Tester', email: 'assistant@example.test', plan: 'FREE' })); });
  const v3Listing = { version: 1, pending: record, applied: record, bindings: {}, appliedBindings: {}, overrides: {}, detached: [], skipped: [] };
  const document = { id, name: 'Cost review', type: 'design', category: 'real-estate', tags: [], canvasData: { canvasWidth: 800, canvasHeight: 600, backgroundColor: '#FFFFFF', elements: [headline], v3Listing } };
  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (/\/designs(?:\/[^/]+)?$/.test(path)) return route.fulfill({ json: document });
    return route.fulfill({ json: [] });
  });
  await page.route('**/api/v1/usage/credits', route => quota === 'error'
    ? route.fulfill({ status: 500, json: { message: 'boom' } })
    : route.fulfill({ json: { organizationId: 'o1', planTier: 'FREE', granted: quota.limit, used: quota.limit - quota.remaining, remaining: quota.remaining, cycleStart: '2026-11-20T06:00:00.000Z', cycleEnd: '2026-12-20T06:00:00.000Z' } }));
  await page.goto(`/editor?editor=v3&designId=${id}`, { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('design-canvas')).toBeVisible();
  await page.getByRole('button', { name: 'AI Assistant', exact: true }).click();
  const panel = page.getByRole('complementary', { name: 'AI Assistant', exact: true });
  await expect(panel).toBeVisible();
  return panel;
}

test('TC-EDIT-008-01 free cards show no cost label and the header shows "30 credits left · ≈ 3 designs"; no Generate a background pill (D8)', async ({ page }) => {
  const p = await setup(page, { remaining: 30, limit: 30 });
  await expect(p.getByText('30 credits left · ≈ 3 designs')).toBeVisible();
  await expect(p.getByRole('button', { name: /^Design ideas from my listing/ })).toBeVisible();
  await expect(p.getByRole('button', { name: /^Design ideas from my listing/ })).not.toContainText(/Free|credit/);
  await expect(p.getByRole('button', { name: /^Generate a background/ })).toHaveCount(0);
});

test('TC-EDIT-008-02 quota 0 shows See plans; Design ideas and a typed backdrop request stay enabled (D8)', async ({ page }) => {
  const p = await setup(page, { remaining: 0, limit: 30 });
  await expect(p.getByRole('button', { name: /^Generate a background/ })).toHaveCount(0);
  await p.getByRole('textbox', { name: 'Ask the Assistant' }).fill('a Diwali backdrop');
  await expect(p.locator('.v3-assistant-send')).not.toContainText(/Free|credit/);
  await expect(p.locator('.v3-assistant-send')).toHaveAttribute('aria-label', 'Send');
  await expect(p.locator('.v3-assistant-send')).toBeEnabled();
  const plans = p.getByRole('link', { name: /Out of credits · refills on 20 Dec.*See plans/ });
  await expect(plans).toBeVisible();
  await expect(plans).toHaveAttribute('href', '/pricing');
  await expect(p.getByRole('button', { name: /^Design ideas from my listing/ })).toBeEnabled();
});

test('TC-EDIT-008-03 quota endpoint 500 hides the count and leaves actions enabled', async ({ page }) => {
  const p = await setup(page, 'error');
  await expect(p.getByRole('button', { name: /^Design ideas from my listing/ })).toBeEnabled();
  await expect(p.getByText(/credits left/)).toHaveCount(0);
});
