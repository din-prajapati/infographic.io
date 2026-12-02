import { test, expect, type Page } from '@playwright/test';
// US-EDIT-047 TC-03 / TC-04. Vite only: every /api call is mocked; /assistant/runs returns a mocked design-ideas result.
const id = 'c' + '8'.repeat(24);
const base = { rotation: 0, opacity: 1, locked: false, visible: true };
const text = (eid: string, content: string, extra: object = {}) => ({ ...base, id: eid, type: 'text', name: eid, x: 60, y: 60, width: 500, height: 60, zIndex: 1, content, fontFamily: 'Arial', fontSize: 28, fontWeight: 400, bold: false, italic: false, underline: false, strikethrough: false, color: '#123E62', align: 'left', lineHeight: 1.2, textTransform: 'none', listStyle: 'none', ...extra });
const record = { property: { name: 'Lake View Villa', headline: '', address: '1 Lake Road', description: '', type: 'residential', country: 'US', currency: 'USD', amount: '900000', transaction: 'sale', rentalPeriod: 'month', beds: '3', baths: '2', area: '1800', areaUnit: 'sq ft', status: 'Active', features: [] }, agent: { name: '', phone: '', email: '', agency: '', license: '', photo: '' }, brand: { name: '', logo: '', tagline: '', accent: '' }, photos: [] };
const template = (tid: string, marker: string) => ({ id: tid, name: `Option ${tid}`, type: 'template', category: 'real-estate', tags: [], canvasData: { canvasWidth: 800, canvasHeight: 600, backgroundColor: '#FFFFFF', elements: [text(`${tid}-title`, marker)] } });
const templates = [template('tpl-1', 'ONE'), template('tpl-2', 'TWO'), template('tpl-3', 'THREE')];
const frame = (event: unknown) => `data: ${JSON.stringify(event)}\n\n`;

async function setup(page: Page, { applied = true, failTemplates = false } = {}) {
  await page.addInitScript(() => { localStorage.setItem('auth_token', 'assistant-test'); localStorage.setItem('auth_user', JSON.stringify({ id: 'assistant', name: 'Tester', email: 'assistant@example.test', plan: 'SOLO' })); });
  const v3Listing = { version: 1, pending: record, applied: record, bindings: {}, appliedBindings: {}, overrides: {}, detached: [], skipped: [], ...(applied ? { selectedListingId: 'L1', appliedListingId: 'L1' } : {}) };
  const document = { id, name: 'Original', type: 'design', category: 'real-estate', tags: [], canvasData: { canvasWidth: 800, canvasHeight: 600, backgroundColor: '#FFFFFF', elements: [text('orig', 'ORIGINAL DESIGN')], v3Listing } };
  const runs: any[] = [];
  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname;
    const tpl = templates.find(t => path.endsWith(`/${t.id}`));
    if (tpl) return failTemplates ? route.fulfill({ status: 503, json: { message: 'Template unavailable' } }) : route.fulfill({ json: tpl });
    if (/\/designs(?:\/[^/]+)?$/.test(path)) return route.fulfill({ json: document });
    if (/\/templates$/.test(path)) return route.fulfill({ json: templates });
    return route.fulfill({ json: [] });
  });
  await page.route('**/api/v1/assistant/runs', async route => {
    runs.push(route.request().postDataJSON());
    const data = { kind: 'design-ideas', templates: templates.map(t => ({ id: t.id, name: t.name })), assumed: 'a Just Listed post' };
    await route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: [{ type: 'result', actionId: 'design-ideas', data }, { type: 'done' }].map(frame).join('') });
  });
  await page.goto(`/editor?editor=v3&designId=${id}`, { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('design-canvas')).toBeVisible();
  await page.getByRole('button', { name: 'AI Assistant', exact: true }).click();
  const panel = page.getByRole('complementary', { name: 'AI Assistant', exact: true });
  await expect(panel).toBeVisible();
  return { panel, runs };
}
const canvas = (page: Page) => page.getByTestId('design-canvas');

test('TC-03 pill -> 3 options -> pick #2 -> Keep -> canvas shows option 2 -> Undo restores the previous design', async ({ page }) => {
  const { panel, runs } = await setup(page);
  await expect(canvas(page)).toContainText('ORIGINAL DESIGN');
  await panel.getByRole('button', { name: /^Design ideas from my listing/ }).click();
  const group = panel.getByRole('group', { name: 'Result options' });
  await expect(group.getByRole('button')).toHaveText(['Option tpl-1', 'Option tpl-2', 'Option tpl-3']);
  expect(runs[0].request).toMatchObject({ kind: 'action', actionId: 'design-ideas' });
  await expect(panel.getByText('Layout', { exact: true })).toBeVisible();
  await expect(panel.getByText('Colours', { exact: true })).toBeVisible();
  await expect(panel.getByText('Not touched: your listing facts')).toBeVisible();
  await group.getByRole('button', { name: 'Option tpl-2' }).click();
  await expect(canvas(page)).toContainText('TWO');
  await panel.getByRole('button', { name: 'Keep', exact: true }).click();
  await expect(canvas(page)).toContainText('TWO');
  await expect(canvas(page)).not.toContainText('ORIGINAL DESIGN');
  await page.keyboard.press('Control+z');
  await expect(canvas(page)).toContainText('ORIGINAL DESIGN');
  await expect(canvas(page)).not.toContainText('TWO');
});

test('TC-04 no listing applied -> "Which listing?" + Open Listing, no options', async ({ page }) => {
  const { panel } = await setup(page, { applied: false });
  await panel.getByRole('button', { name: /^Design ideas from my listing/ }).click();
  await expect(panel.getByText('Which listing?')).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Open Listing' })).toBeVisible();
  await expect(panel.getByRole('group', { name: 'Result options' })).toHaveCount(0);
  await expect(canvas(page)).toContainText('ORIGINAL DESIGN');
  await panel.getByRole('button', { name: 'Open Listing' }).click();
  await expect(page.getByRole('complementary', { name: 'Listing panel', exact: true })).toBeVisible();
});

test('AC5 all template loads fail -> Pick a template opens the template panel without changing the canvas', async ({ page }) => {
  const { panel } = await setup(page, { failTemplates: true });
  await panel.getByRole('button', { name: /^Design ideas from my listing/ }).click();
  await expect(panel.getByText(/No usable templates/i)).toBeVisible();
  await expect(panel.getByRole('group', { name: 'Result options' })).toHaveCount(0);
  await expect(canvas(page)).toContainText('ORIGINAL DESIGN');
  await panel.getByRole('button', { name: 'Pick a template', exact: true }).click();
  await expect(page.getByRole('complementary', { name: 'Templates panel', exact: true })).toBeVisible();
  await expect(canvas(page)).toContainText('ORIGINAL DESIGN');
});
