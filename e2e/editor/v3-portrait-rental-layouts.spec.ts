import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

// The seed data is self-contained; load fixtures without importing either server or client runtime code.
const seedExports: { PREMIUM_CANVAS_TEMPLATES?: any[] } = {};
runInNewContext(ts.transpileModule(fs.readFileSync('api/scripts/data/premium-templates.data.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2021 },
}).outputText, { exports: seedExports });
const PREMIUM_CANVAS_TEMPLATES = seedExports.PREMIUM_CANVAS_TEMPLATES!;

const designId = 'c' + '7'.repeat(24);
const screenshotDir = path.resolve('docs/agile/epics/phase-2-ai-refine/EPIC-TPL-01/stories/US-TPL-011/screenshots');
const cases = [
  { id: 'premium-portrait-listing', transaction: 'sale', screenshot: 'luxury-portrait' },
  { id: 'premium-whatsapp-portrait-post', transaction: 'sale', screenshot: 'whatsapp-portrait' },
  { id: 'premium-rental-portrait-listing', transaction: 'rent', screenshot: 'luxury-rental' },
  { id: 'premium-whatsapp-rental-portrait-post', transaction: 'rent', screenshot: 'whatsapp-rental' },
] as const;

async function openLayouts(page: Page, transaction: 'sale' | 'rent') {
  const record = { property: {} as any, agent: { email: '', agency: '' } as any, brand: {} as any, photos: [] as any[] };
  Object.assign(record.property, {
    name: 'Palm Court', headline: 'Your next chapter starts here', address: '12 Palm Avenue, Bengaluru', description: '',
    type: 'residential', country: 'IN', currency: 'INR', amount: transaction === 'rent' ? '60000' : '12500000',
    transaction, rentalPeriod: 'month', beds: '3', baths: '2', area: '1450', areaUnit: 'sq ft',
    status: 'Ready to move', features: ['Garden views', 'Covered parking', 'Secure community'],
  });
  Object.assign(record.agent, { name: 'Asha Rao', phone: '+91 98200 00000', license: 'DEMO-12345', photo: 'https://listing-photo.example.test/agent.jpg' });
  Object.assign(record.brand, { name: 'Skyline Homes', logo: 'https://listing-photo.example.test/logo.svg', tagline: 'Book a viewing', accent: '#0ca0eb' });
  record.photos = [{ id: 'listing-photo', name: 'Home exterior', src: 'https://listing-photo.example.test/home.jpg' }];
  const source = process.env.TPL_REVIEW_SEEDED_DATA
    ? JSON.parse(fs.readFileSync(process.env.TPL_REVIEW_SEEDED_DATA, 'utf8'))
    : PREMIUM_CANVAS_TEMPLATES.map(t => ({ id: t.id, name: t.name, thumbnail: t.image, canvasData: t.canvasData,
      proven: t.proven, transactions: t.transactions, photoSets: t.photoSets }));
  const templates = source;
  const model = { paidRequests: 0, galleryRequests: 0, firstName: '' };
  await page.addInitScript(() => {
    localStorage.setItem('auth_token', 'local-template-review');
    localStorage.setItem('auth_user', JSON.stringify({ id: 'tpl-review', name: 'Reviewer', email: 'review@example.test', plan: 'SOLO' }));
    localStorage.setItem('theme', 'light');
  });
  // Every backend call is fulfilled locally; external hosts other than the app's existing free font CDN are blocked.
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    return ['127.0.0.1', 'localhost', 'fonts.googleapis.com', 'fonts.gstatic.com'].includes(url.hostname)
      ? route.continue() : route.abort();
  });
  await page.route('https://listing-photo.example.test/**', route => {
    const asset = new URL(route.request().url()).pathname;
    return route.fulfill({ contentType: asset === '/logo.svg' ? 'image/svg+xml' : 'image/jpeg',
      body: fs.readFileSync(asset === '/logo.svg' ? 'client/public/template-assets/logo-placeholder.svg'
        : asset === '/agent.jpg' ? 'client/public/template-assets/agent-3.jpg' : 'client/public/template-assets/in/warm-daytime-square.jpg') });
  });
  const snapshot = { version: 1, pending: record, applied: record, bindings: {}, appliedBindings: {},
    overrides: {}, detached: [], skipped: [], appliedListingId: 'sample-property', selectedListingId: 'sample-property', selectedListingVersion: 1 };
  const design = { id: designId, name: 'Template design review', type: 'design', tags: [],
    canvasData: { canvasWidth: 1080, canvasHeight: 1350, backgroundColor: '#ffffff', elements: [], v3Listing: snapshot } };
  await page.route('**/api/**', route => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/canvas-templates')) { model.galleryRequests++; return route.fulfill({ json: templates }); }
    if (/\/designs(?:\/[^/]+)?$/.test(url.pathname)) return route.fulfill({ json: design });
    if (url.pathname.endsWith('/properties/sample-property')) return route.fulfill({ json: { id: 'sample-property', version: 1, record } });
    if (/\/infographics\/generations|\/assistant\/runs|\/infographics\/photos/.test(url.pathname) && route.request().method() === 'POST') {
      model.paidRequests++;
      return route.fulfill({ status: 500, json: { message: 'Paid operations are disabled in this review.' } });
    }
    return route.fulfill({ json: [] });
  });
  await page.goto(`/editor?editor=v3&designId=${designId}`, { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('design-canvas')).toBeVisible();
  await page.getByRole('button', { name: 'AI Assistant', exact: true }).click();
  const panel = page.getByRole('complementary', { name: 'AI Assistant', exact: true });
  await panel.getByRole('button', { name: /^Design from my listing/ }).click();
  const layouts = panel.getByRole('group', { name: 'Layouts', exact: true });
  await expect(layouts).toBeVisible();
  model.firstName = await layouts.getByRole('button').first().innerText();
  return { model, layouts, templates };
}

for (const sample of cases) {
  // Contract: actual local editor previews the matching native 4:5 template using the listing photo for free.
  test(`US-TPL-011 ${sample.screenshot}: native layout, listing facts and no paid request`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1920, height: 1720 });
    const { model, layouts, templates } = await openLayouts(page, sample.transaction);
    const template = templates.find((entry: any) => entry.id === sample.id)!;
    expect(template).toBeDefined();
    const firstId = sample.transaction === 'rent' ? 'premium-rental-portrait-listing' : 'premium-portrait-listing';
    expect(model.firstName).toBe(templates.find((entry: any) => entry.id === firstId)!.name);
    await layouts.getByRole('button', { name: template.name, exact: true }).click();
    const canvas = page.getByTestId('design-canvas');
    await expect(canvas).toHaveAttribute('data-preview', 'true');
    await expect(canvas.getByText(sample.transaction === 'rent' ? 'FOR RENT' : 'FOR SALE', { exact: true })).toBeVisible();
    if (sample.transaction === 'rent') {
      await expect(canvas.getByText(/60,000.*month/)).toBeVisible();
      await expect(canvas.getByText('Book a viewing', { exact: true })).toBeVisible();
    }
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map(image => image.decode().catch(() => {})));
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    const file = testInfo.outputPath(`${sample.screenshot}.png`);
    await canvas.screenshot({ path: file, animations: 'disabled', caret: 'hide' });
    await testInfo.attach(sample.screenshot, { path: file, contentType: 'image/png' });
    if (process.env.TPL_REVIEW_SCREENSHOTS === '1') {
      fs.mkdirSync(screenshotDir, { recursive: true });
      fs.copyFileSync(file, path.join(screenshotDir, `${sample.screenshot}.png`));
    }
    expect(model.galleryRequests).toBeGreaterThan(0);
    expect(model.paidRequests).toBe(0);
  });
}
