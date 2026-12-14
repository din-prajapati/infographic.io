import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { V3Panels } from '../V3Panels';
import { useCanvasStore } from '../../../../hooks/useCanvasStore';
import { createImageElement, createTextElement } from '../../../../lib/canvasUtils';
import { Simulate } from 'react-dom/test-utils';
import { createEmptyListing } from '@shared/listingWorkflow';
import { useV3ListingStore } from '../../../../hooks/useV3ListingWorkflow';
import { createListingSnapshot, type V3ListingSnapshot } from '../../../../lib/v3ListingWorkflow';
import type { MarketId } from '@shared/locale';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { PREMIUM_CANVAS_TEMPLATES } from '../../../../../../api/scripts/data/premium-templates.data';

const api = vi.hoisted(() => ({ getAll: vi.fn(), getAdminCurated: vi.fn(), getOne: vi.fn() }));
vi.mock('../../../../lib/api', async original => ({ ...await original<typeof import('../../../../lib/api')>(), canvasTemplatesApi: api }));
const media = vi.hoisted(() => ({ upload: vi.fn() }));
vi.mock('../../../../lib/v3MediaUpload', () => ({ uploadV3Image: media.upload }));
vi.mock('../../../../lib/listingApi', () => ({ propertiesApi: { list: vi.fn(async () => []) }, listingProfilesApi: { get: vi.fn(async () => ({ version: 0, record: { agent: createEmptyListing().agent, brand: createEmptyListing().brand } })) } }));
let host: HTMLDivElement, root: Root, query: QueryClient;
beforeEach(() => {
  vi.stubGlobal('React', React); vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  localStorage.clear(); vi.clearAllMocks();
  api.getAll.mockResolvedValue([]); api.getAdminCurated.mockResolvedValue([]);
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
  query = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  useCanvasStore.setState({ elements: [], selectedElementIds: [], canvasWidth: 640, canvasHeight: 480, backgroundColor: '#ffffff', selectedThemeColors: null, history: { past: [], future: [] } });
});
afterEach(() => { act(() => root.unmount()); query.clear(); host.remove(); vi.unstubAllGlobals(); });
async function render(panel: 'Text' | 'Templates', userId = 'agent-a') {
  await act(async () => root.render(<QueryClientProvider client={query}><V3Panels panel={panel} userId={userId} onClose={() => {}} /></QueryClientProvider>));
}
async function click(label: string) {
  const button = [...document.querySelectorAll('button')].find(item => item.textContent?.trim().endsWith(label));
  if (!button) throw new Error(`Missing button ${label}`);
  await act(async () => button.click());
}

describe('approved panel contracts', () => {
  it('keeps Property and Agent drafts while keyboard navigation switches Details tabs', async () => {
    await act(async () => root.render(<QueryClientProvider client={query}><V3Panels panel="Details" userId="agent-a" onClose={() => {}} onNavigate={() => {}} /></QueryClientProvider>));
    const property = host.querySelector<HTMLButtonElement>('[role="tab"][aria-controls="v3-details-property"]')!;
    const agent = host.querySelector<HTMLButtonElement>('[role="tab"][aria-controls="v3-details-agent"]')!;
    expect(property.getAttribute('aria-selected')).toBe('true');
    const address = host.querySelector<HTMLInputElement>('[aria-label="Address"]')!;
    act(() => { address.value = 'Unsaved property address'; Simulate.change(address); });
    act(() => Simulate.keyDown(property, { key: 'ArrowRight' }));
    expect(agent.getAttribute('aria-selected')).toBe('true'); expect(document.activeElement).toBe(agent);
    await vi.waitFor(() => expect(host.querySelector('[aria-label="Full name"]')).toBeTruthy());
    const name = host.querySelector<HTMLInputElement>('[aria-label="Full name"]')!;
    act(() => { name.value = 'Unsaved Agent'; Simulate.change(name); });
    act(() => Simulate.keyDown(agent, { key: 'Home' }));
    expect(address.value).toBe('Unsaved property address');
    act(() => Simulate.keyDown(property, { key: 'End' }));
    expect(name.value).toBe('Unsaved Agent');
    expect(host.querySelector('[id="v3-details-property"]')?.hasAttribute('hidden')).toBe(true);
  });
  it('ignores a gallery fetch completed after navigation to another Design', async () => {
    const template = { id: 'template-a', name: 'City listing', thumbnail: '', tags: [], canvasData: { elements: [createTextElement()], canvasWidth: 640, canvasHeight: 480 } };
    api.getAll.mockResolvedValue([template]);
    let resolve!: (value: typeof template) => void;
    api.getOne.mockReturnValueOnce(new Promise<typeof template>(yes => { resolve = yes; }));
    const onUseTemplate = vi.fn(async () => true);
    history.replaceState(null, '', '/editor?editor=v3&designId=first');
    await act(async () => root.render(<QueryClientProvider client={query}><V3Panels panel="Templates" userId="agent-a" onClose={() => {}} onUseTemplate={onUseTemplate} /></QueryClientProvider>));
    await vi.waitFor(() => expect(host.textContent).toContain('City listing'));
    await click('City listing');
    history.replaceState(null, '', '/editor?editor=v3&designId=second');
    await act(async () => { resolve(template); });
    expect(onUseTemplate).not.toHaveBeenCalled();
    expect(localStorage.getItem('v3-recent-templates:agent-a')).toBeNull();
  });
  it('describes a separate Design and records no recent template when navigation is cancelled', async () => {
    const template = { id: 'template-a', name: 'City listing', thumbnail: '', tags: [], canvasData: { elements: [createTextElement(10, 10, 'Template')], canvasWidth: 640, canvasHeight: 480 } };
    api.getAll.mockResolvedValue([template]); api.getOne.mockResolvedValue(template);
    useCanvasStore.getState().addElement({ ...createTextElement(), id: 'existing' });
    const onUseTemplate = vi.fn(async () => false);
    await act(async () => root.render(<QueryClientProvider client={query}><V3Panels panel="Templates" userId="agent-a" onClose={() => {}} onUseTemplate={onUseTemplate} /></QueryClientProvider>));
    await vi.waitFor(() => expect(host.textContent).toContain('City listing'));
    await click('City listing');
    expect(document.querySelector('[role="alertdialog"]')?.textContent).toContain('Create a separate Design?');
    expect(document.querySelector('[role="alertdialog"]')?.textContent).toContain('current saved Design stays unchanged');
    await click('Create Design');
    expect(onUseTemplate).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('v3-recent-templates:agent-a')).toBeNull();
    expect(useCanvasStore.getState().elements[0].id).toBe('existing');
  });
  // AC6: each named style creates a real selected text element at its exact approved size.
  it('creates all eight text style sizes with independent history entries', async () => {
    await render('Text');
    const names = ['Headline Large', 'Headline Medium', 'Title', 'Subtitle', 'Body Large', 'Body', 'Caption', 'Price Tag'];
    const sizes = [48, 36, 24, 18, 16, 14, 12, 28];
    for (let index = 0; index < names.length; index++) {
      const button = [...host.querySelectorAll('button')].find(item => item.querySelector('strong')?.textContent === names[index]);
      expect(button, names[index]).toBeDefined();
      await act(async () => button!.click());
      const state = useCanvasStore.getState();
      expect(state.elements[index]).toMatchObject({ type: 'text', name: names[index], fontSize: sizes[index] });
      expect(state.selectedElementIds).toEqual([state.elements[index].id]);
      expect(state.history.past).toHaveLength(index + 1);
    }
  });

  // AC9: both failed APIs produce a retry action in Templates, not a blank successful gallery.
  it('shows failed template loading and retries both sources', async () => {
    api.getAll.mockRejectedValue(new Error('Unavailable')); api.getAdminCurated.mockRejectedValue(new Error('Unavailable'));
    await render('Templates');
    await vi.waitFor(() => expect(host.textContent).toContain('Templates could not be loaded.'));
    api.getAll.mockResolvedValue([]); api.getAdminCurated.mockResolvedValue([]);
    await click('Retry templates');
    await vi.waitFor(() => expect(api.getAll).toHaveBeenCalledTimes(2));
    await vi.waitFor(() => expect(host.textContent).toContain('No templates found.'));
  });

  // AC8/9: a malformed authoritative payload preserves the existing canvas and writes no recents.
  it('refuses a template without valid geometry', async () => {
    const card = { id: 'template-a', name: 'Broken template', thumbnail: '', tags: [] };
    api.getAll.mockResolvedValue([card]); api.getOne.mockResolvedValue({ ...card, canvasData: { elements: [], canvasWidth: 0, canvasHeight: 480 } });
    await render('Templates');
    await vi.waitFor(() => expect(host.textContent).toContain('Broken template'));
    await click('Broken template');
    await vi.waitFor(() => expect(host.textContent).toContain('no usable canvas layout'));
    expect(useCanvasStore.getState().canvasWidth).toBe(640);
    expect(useCanvasStore.getState().elements).toEqual([]);
    expect(localStorage.getItem('v3-recent-templates:agent-a')).toBeNull();
  });
});
const chooseFile = async (input: HTMLInputElement, file: File) => {
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(resolve => setTimeout(resolve, 10)); });
};
describe('Uploads panel stores R2 URLs', () => {
  // Contract: an uploaded image becomes a canvas element whose src is the R2 URL, sized from the decoded dimensions.
  it('adds the uploaded image with its R2 URL', async () => {
    media.upload.mockReset().mockResolvedValue({ src: 'https://media.example.test/design-media/org/u.png', name: 'u.png', width: 1600, height: 1200 });
    await render('Uploads' as 'Text');
    await chooseFile(host.querySelector('input[type="file"]') as HTMLInputElement, new File(['x'], 'u.png', { type: 'image/png' }));
    const [added] = useCanvasStore.getState().elements;
    expect(added).toMatchObject({ type: 'image', src: 'https://media.example.test/design-media/org/u.png', name: 'u.png' });
    expect(added.width / added.height).toBeCloseTo(4 / 3, 2);
    expect(added.width).toBeLessThanOrEqual(640 * 0.8);
  });
});

describe('US-TPL-006 WhatsApp format search', () => {
  it('AC5 shows the exact shipped Post and Status cards when searching their format tags', async () => {
    // Read the actual seed map without importing the seed (Prisma/main side effects).
    const seedPath = path.resolve(__dirname, '../../../../../../api/scripts/seed-premium-templates.ts');
    const source = ts.createSourceFile(seedPath, readFileSync(seedPath, 'utf8'), ts.ScriptTarget.Latest, true);
    const statement = source.statements.find((node) => ts.isVariableStatement(node)
      && node.declarationList.declarations.some((declaration) =>
        ts.isIdentifier(declaration.name) && declaration.name.text === 'BADGE_TO_FORMAT_TAG'));
    const declaration = statement && ts.isVariableStatement(statement)
      ? statement.declarationList.declarations.find((node) => node.name.getText(source) === 'BADGE_TO_FORMAT_TAG')
      : undefined;
    const initializer = declaration?.initializer;
    expect(initializer && ts.isObjectLiteralExpression(initializer)).toBe(true);
    const badgeMap: Record<string, string> = {};
    if (initializer && ts.isObjectLiteralExpression(initializer)) {
      for (const property of initializer.properties) {
        if (ts.isPropertyAssignment(property)
          && (ts.isStringLiteral(property.name) || ts.isIdentifier(property.name))
          && ts.isStringLiteral(property.initializer)) {
          badgeMap[property.name.text] = property.initializer.text;
        }
      }
    }
    const names = ['WhatsApp Listing Post', 'WhatsApp Listing Status', 'India Tower Story'];
    const curated = PREMIUM_CANVAS_TEMPLATES.filter((template) => names.includes(template.name))
      .map((template) => ({
        id: template.id, name: template.name, category: template.category, thumbnail: template.image,
        tags: [template.category, badgeMap[template.badge.trim().toLowerCase()]]
          .filter((tag): tag is string => typeof tag === 'string'),
      }));
    api.getAll.mockResolvedValue([]);
    api.getAdminCurated.mockResolvedValue(curated);

    await render('Templates');

    const cardNames = () => Array.from(host.querySelectorAll('button.v3-template-card'))
      .map((card) => card.querySelector('span')?.textContent);
    await vi.waitFor(() => expect(cardNames()).toEqual(names));
    const search = host.querySelector<HTMLInputElement>('input[type="search"][placeholder="Search templates"]');
    expect(search).not.toBeNull();
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    // Use the native setter so React detects the actual input events.
    for (const [tag, expectedNames] of [
      ['whatsapp-post', ['WhatsApp Listing Post']],
      ['whatsapp-status', ['WhatsApp Listing Status', 'India Tower Story']],
    ] as const) {
      await act(async () => {
        setValue.call(search!, tag);
        search!.dispatchEvent(new Event('input', { bubbles: true }));
        search!.dispatchEvent(new Event('change', { bubbles: true }));
      });
      expect(search!.value).toBe(tag);
      expect(cardNames()).toEqual(expectedNames);
    }
  });
});

describe('US-TPL-004 V3 Templates market from pending listing or time zone', () => {
  let previousListing: ReturnType<typeof useV3ListingStore.getState>;
  let timezone: MockInstance<() => Intl.ResolvedDateTimeFormatOptions>;

  beforeEach(() => {
    previousListing = useV3ListingStore.getState();
    useV3ListingStore.setState({ active: true, snapshot: createListingSnapshot(), lastApply: null });
    const options = new Intl.DateTimeFormat().resolvedOptions();
    timezone = vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions')
      .mockReturnValue({ ...options, timeZone: 'America/New_York' });
  });

  afterEach(() => {
    timezone.mockRestore();
    act(() => useV3ListingStore.setState(previousListing));
  });

  const stage = (country: string, links: Partial<Pick<V3ListingSnapshot, 'selectedListingId' | 'appliedListingId'>> = {}, appliedCountry = 'US') => {
    const snapshot = createListingSnapshot();
    snapshot.pending.property.country = country;
    snapshot.applied.property.country = appliedCountry;
    Object.assign(snapshot, links);
    act(() => useV3ListingStore.setState({ snapshot }));
  };
  const marketLines = () => Array.from(host.querySelectorAll('p')).filter(node =>
    /^(?:This listing is in |Showing .* photos \(from your time zone\))/.test(node.textContent ?? ''));
  const expectMarket = (market: MarketId, message: string) => {
    expect(api.getAdminCurated).toHaveBeenCalledTimes(1);
    expect(api.getAdminCurated).toHaveBeenCalledWith(market);
    expect(query.getQueryCache().findAll({ queryKey: ['v3-templates', 'agent-a', 'curated'] })
      .map(entry => entry.queryKey)).toEqual([['v3-templates', 'agent-a', 'curated', market]]);
    expect(marketLines().map(node => node.textContent)).toEqual([message]);
    const list = host.querySelector('section[aria-label="Recently used"]');
    expect(list).not.toBeNull();
    expect(marketLines()[0].compareDocumentPosition(list!) & Node.DOCUMENT_POSITION_FOLLOWING)
      .toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  };

  it.each(['selectedListingId', 'appliedListingId'] as const)(
    'AC5 linked AE via %s uses pending AE and says exactly This listing is in UAE', async (link) => {
      stage('AE', { [link]: 'saved-listing' });

      await render('Templates');

      expectMarket('AE', 'This listing is in UAE');
    },
  );

  it.each(['selectedListingId', 'appliedListingId'] as const)(
    'D6 linked default IN via %s is a listing country rather than the US time-zone fallback', async (link) => {
      stage('IN', { [link]: 'saved-listing' });

      await render('Templates');

      expectMarket('IN', 'This listing is in India');
    },
  );

  it('D6 unlinked non-default pending DE uses Europe and listing copy', async () => {
    stage('DE');

    await render('Templates');

    expectMarket('EU', 'This listing is in Europe');
  });

  it('D6 pending GB wins over applied AE when both listing links exist', async () => {
    stage('GB', { selectedListingId: 'pending-gb', appliedListingId: 'applied-ae' }, 'AE');

    await render('Templates');

    expectMarket('GB', 'This listing is in United Kingdom');
  });

  it('D6 blank default-IN unlinked design uses New York and never claims the listing is in India', async () => {
    stage('IN', {}, 'AE');

    await render('Templates');

    expectMarket('US', 'Showing United States photos (from your time zone)');
  });

  it('D6 blank unlinked design in Kolkata uses time-zone copy even though the default country is IN', async () => {
    timezone.mockReturnValue({ ...new Intl.DateTimeFormat().resolvedOptions(), timeZone: 'Asia/Kolkata' });
    stage('IN');

    await render('Templates');

    expectMarket('IN', 'Showing India photos (from your time zone)');
  });

  it('D6 blank default-IN unlinked design with an unknown time zone has no market message or market argument value', async () => {
    timezone.mockReturnValue({ ...new Intl.DateTimeFormat().resolvedOptions(), timeZone: 'Etc/Unknown' });
    stage('IN');

    await render('Templates');

    expect(api.getAdminCurated).toHaveBeenCalledTimes(1);
    // undefined/null both mean no market parameter in the D5 API contract.
    expect(api.getAdminCurated.mock.calls.map(args => args[0] ?? null)).toEqual([null]);
    expect(query.getQueryCache().findAll({ queryKey: ['v3-templates', 'agent-a', 'curated'] })
      .map(entry => entry.queryKey)).toEqual([['v3-templates', 'agent-a', 'curated', 'none']]);
    expect(marketLines().map(node => node.textContent)).toEqual([]);
  });

  it('AC5 reacts to a pending-country change and requests a separate market cache entry', async () => {
    stage('AE', { selectedListingId: 'saved-listing' });
    await render('Templates');
    expectMarket('AE', 'This listing is in UAE');

    stage('DE', { selectedListingId: 'saved-listing' });

    await vi.waitFor(() => expect(api.getAdminCurated).toHaveBeenLastCalledWith('EU'));
    expect(api.getAdminCurated.mock.calls).toEqual([['AE'], ['EU']]);
    expect(query.getQueryCache().findAll({ queryKey: ['v3-templates', 'agent-a', 'curated'] })
      .map(entry => entry.queryKey)).toEqual([
      ['v3-templates', 'agent-a', 'curated', 'AE'],
      ['v3-templates', 'agent-a', 'curated', 'EU'],
    ]);
    expect(marketLines().map(node => node.textContent)).toEqual(['This listing is in Europe']);
  });

  const cardNamed = (section: string, name: string) => {
    const card = Array.from(host.querySelectorAll<HTMLButtonElement>(`section[aria-label="${section}"] button.v3-template-card`))
      .find(button => Array.from(button.querySelectorAll('span')).some(span => span.textContent === name));
    expect(card, `${section} card ${name}`).toBeDefined();
    return card!;
  };
  const expectCountryTag = (card: HTMLElement, code: string, label: string) => {
    const tags = card.querySelectorAll<HTMLElement>(`[title="${label}"]`);
    expect(tags).toHaveLength(1);
    expect(tags[0].querySelector('[aria-hidden="true"]')?.textContent).toBe(code);
    expect(tags[0].querySelector('.sr-only')?.textContent).toBe(label);
    expect(tags[0].getAttribute('title')).toBe(label);
  };

  it.each([
    ['IN', 'India', 'IN', '/template-assets/in/luxury-portrait-alt.jpg'],
    ['US', 'United States', 'US', '/template-assets/us/ps-hero.jpg'],
    ['GB', 'United Kingdom', 'GB', '/template-assets/gb/luxury-portrait-alt.jpg'],
    ['CA', 'Canada', 'CA', '/template-assets/us/ps-hero.jpg'],
    ['AE', 'UAE', 'AE', '/template-assets/ae/luxury-portrait-alt.jpg'],
    ['EU', 'Europe', 'DE', '/template-assets/eu/luxury-portrait-alt.jpg'],
  ] as const)('AC7 market %s cards show code and full label %s in both template lists', async (market, label, country, thumbnail) => {
    stage(country, { selectedListingId: 'saved-listing' });
    localStorage.setItem('v3-recent-templates:agent-a', JSON.stringify(['recent-curated']));
    api.getAdminCurated.mockResolvedValue([
      { id: 'recent-curated', name: 'Recent country template', market, thumbnail },
      { id: 'more-curated', name: 'More country template', market, thumbnail },
    ]);

    await render('Templates');
    await vi.waitFor(() => expect(host.querySelectorAll('button.v3-template-card')).toHaveLength(2));

    const recent = cardNamed('Recently used', 'Recent country template');
    const more = cardNamed('More templates', 'More country template');
    expectCountryTag(recent, market, label);
    expectCountryTag(more, market, label);
    expect(recent.querySelector('img')?.getAttribute('src')).toBe(thumbnail);
    expect(more.querySelector('img')?.getAttribute('src')).toBe(thumbnail);
  });

  it('D8 card country comes from template.market, even when the current listing has another market', async () => {
    stage('AE', { selectedListingId: 'saved-listing' });
    api.getAdminCurated.mockResolvedValue([{
      id: 'response-market', name: 'Authoritative country template', market: 'IN',
      thumbnail: '/template-assets/in/luxury-portrait-alt.jpg',
    }]);

    await render('Templates');
    await vi.waitFor(() => expect(host.querySelectorAll('button.v3-template-card')).toHaveLength(1));

    const card = cardNamed('More templates', 'Authoritative country template');
    expectCountryTag(card, 'IN', 'India');
    expect(card.querySelector('[title="UAE"]')).toBeNull();
  });

  it('AC7 unknown time zone and unlinked default listing leave no-market cards untagged in both lists', async () => {
    timezone.mockReturnValue({ ...new Intl.DateTimeFormat().resolvedOptions(), timeZone: 'Etc/Unknown' });
    stage('IN');
    localStorage.setItem('v3-recent-templates:agent-a', JSON.stringify(['recent-default']));
    api.getAdminCurated.mockResolvedValue([
      { id: 'recent-default', name: 'Recent default template', thumbnail: '/template-assets/us/ps-hero.jpg' },
      { id: 'more-default', name: 'More default template', thumbnail: '/template-assets/us/ps-hero.jpg' },
    ]);

    await render('Templates');
    await vi.waitFor(() => expect(host.querySelectorAll('button.v3-template-card')).toHaveLength(2));

    const recent = cardNamed('Recently used', 'Recent default template');
    const more = cardNamed('More templates', 'More default template');
    expect(recent.textContent).toBe('Recent default template');
    expect(more.textContent).toBe('More default template');
    expect(recent.querySelectorAll('[aria-label], [title], .sr-only')).toHaveLength(0);
    expect(more.querySelectorAll('[aria-label], [title], .sr-only')).toHaveLength(0);
  });

  it('D8 personal cards without market stay untagged alongside an IN-tagged curated card', async () => {
    stage('IN', { selectedListingId: 'saved-listing' });
    localStorage.setItem('v3-recent-templates:agent-a', JSON.stringify(['personal']));
    api.getAll.mockResolvedValue([{ id: 'personal', name: 'My own template', thumbnail: '/my-thumbnail.jpg' }]);
    api.getAdminCurated.mockResolvedValue([{
      id: 'curated-in', name: 'India curated template', market: 'IN',
      thumbnail: '/template-assets/in/luxury-portrait-alt.jpg',
    }]);

    await render('Templates');
    await vi.waitFor(() => expect(host.querySelectorAll('button.v3-template-card')).toHaveLength(2));

    const personal = cardNamed('Recently used', 'My own template');
    expect(personal.textContent).toBe('My own template');
    expect(personal.querySelectorAll('[aria-label], [title], .sr-only')).toHaveLength(0);
    expectCountryTag(cardNamed('More templates', 'India curated template'), 'IN', 'India');
  });

  const fetchedTemplate = (src: string, version: number, sourceTemplateVersion: number) => ({
    id: 'regional-apply', name: 'Regional apply template', type: 'template' as const,
    thumbnail: src, version, sourceTemplateId: 'original-source', sourceTemplateVersion,
    createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-02T11:00:00.000Z',
    canvasData: { canvasWidth: 1080, canvasHeight: 1920, elements: [
      { ...createImageElement(src, 0, 0, 1080, 1152), id: 'ps-hero', slot: 'property.heroImage' },
    ] },
  });
  const renderForApply = async (onUseTemplate: (template: unknown) => Promise<boolean>) => {
    await act(async () => root.render(<QueryClientProvider client={query}><V3Panels panel="Templates" userId="agent-a" onClose={() => {}} onUseTemplate={onUseTemplate} /></QueryClientProvider>));
    await vi.waitFor(() => expect(host.querySelectorAll('button.v3-template-card')).toHaveLength(1));
  };
  const chooseApplyCard = async () => {
    const card = host.querySelector<HTMLButtonElement>('button.v3-template-card');
    expect(card).not.toBeNull();
    await act(async () => card!.click());
  };

  it('D12c/e applies a fresh IN getOne response and its unchanged version fields rather than the cached template', async () => {
    stage('IN', { selectedListingId: 'saved-listing' });
    const cached = { ...fetchedTemplate('/template-assets/us/ps-hero.jpg', 2, 1), market: 'IN' };
    const fresh = { ...fetchedTemplate('/template-assets/in/luxury-portrait-alt.jpg', 7, 4), market: 'IN' };
    const before = structuredClone(fresh);
    api.getAdminCurated.mockResolvedValue([cached]);
    let resolveFresh!: (template: typeof fresh) => void;
    api.getOne.mockReturnValueOnce(new Promise<typeof fresh>(resolve => { resolveFresh = resolve; }));
    const onUseTemplate = vi.fn(async (_template: unknown) => true);
    await renderForApply(onUseTemplate);

    await chooseApplyCard();
    expect(onUseTemplate).not.toHaveBeenCalled();
    await act(async () => resolveFresh(fresh));

    expect(api.getOne).toHaveBeenCalledTimes(1);
    expect(api.getOne).toHaveBeenCalledWith('regional-apply', 'IN');
    expect(onUseTemplate).toHaveBeenCalledTimes(1);
    expect(onUseTemplate.mock.calls[0][0]).toStrictEqual(before);
    expect(onUseTemplate.mock.calls[0][0]).toMatchObject({
      thumbnail: '/template-assets/in/luxury-portrait-alt.jpg', market: 'IN',
      version: 7, sourceTemplateId: 'original-source', sourceTemplateVersion: 4,
      canvasData: { elements: [expect.objectContaining({ id: 'ps-hero', src: '/template-assets/in/luxury-portrait-alt.jpg' })] },
    });
    expect(fresh).toStrictEqual(before);
    expect(localStorage.getItem('v3-recent-templates:agent-a')).toBe('["regional-apply"]');
  });

  it('D12c unresolved market still re-fetches and passes the original template/version fields unchanged', async () => {
    timezone.mockReturnValue({ ...new Intl.DateTimeFormat().resolvedOptions(), timeZone: 'Etc/Unknown' });
    stage('IN');
    const fresh = fetchedTemplate('/template-assets/us/ps-hero.jpg', 7, 4);
    api.getAdminCurated.mockResolvedValue([fresh]);
    api.getOne.mockResolvedValue(fresh);
    const onUseTemplate = vi.fn(async (_template: unknown) => true);
    await renderForApply(onUseTemplate);

    await chooseApplyCard();

    expect(api.getOne.mock.calls.map(args => [args[0], args[1] ?? null])).toEqual([['regional-apply', null]]);
    expect(onUseTemplate).toHaveBeenCalledTimes(1);
    expect(onUseTemplate.mock.calls[0][0]).toStrictEqual(fresh);
    expect(onUseTemplate.mock.calls[0][0]).toMatchObject({ version: 7, sourceTemplateVersion: 4 });
  });

  it('D12c a refused IN getOne never applies cached content or records a recent template', async () => {
    stage('IN', { selectedListingId: 'saved-listing' });
    api.getAdminCurated.mockResolvedValue([{
      ...fetchedTemplate('/template-assets/in/luxury-portrait-alt.jpg', 7, 4), market: 'IN',
    }]);
    api.getOne.mockRejectedValue(new Error('This template is not shared with your account.'));
    const onUseTemplate = vi.fn(async (_template: unknown) => true);
    await renderForApply(onUseTemplate);

    await chooseApplyCard();

    await vi.waitFor(() => expect(host.querySelector('[role="alert"]')?.textContent).toContain('not shared with your account'));
    expect(api.getOne).toHaveBeenCalledWith('regional-apply', 'IN');
    expect(onUseTemplate).not.toHaveBeenCalled();
    expect(useCanvasStore.getState().elements).toEqual([]);
    expect(localStorage.getItem('v3-recent-templates:agent-a')).toBeNull();
  });

  it('D12c navigation during the IN re-fetch cancels apply and preserves the newer location', async () => {
    stage('IN', { selectedListingId: 'saved-listing' });
    const fresh = { ...fetchedTemplate('/template-assets/in/luxury-portrait-alt.jpg', 7, 4), market: 'IN' };
    api.getAdminCurated.mockResolvedValue([fresh]);
    let resolveFresh!: (template: typeof fresh) => void;
    api.getOne.mockReturnValueOnce(new Promise<typeof fresh>(resolve => { resolveFresh = resolve; }));
    const onUseTemplate = vi.fn(async (_template: unknown) => true);
    const previousUrl = window.location.href;
    try {
      history.replaceState(null, '', '/editor?designId=source');
      await renderForApply(onUseTemplate);
      await chooseApplyCard();
      history.replaceState(null, '', '/editor?designId=newer');

      await act(async () => resolveFresh(fresh));

      expect(api.getOne).toHaveBeenCalledWith('regional-apply', 'IN');
      expect(onUseTemplate).not.toHaveBeenCalled();
      expect(window.location.search).toBe('?designId=newer');
      expect(localStorage.getItem('v3-recent-templates:agent-a')).toBeNull();
    } finally {
      history.replaceState(null, '', previousUrl);
    }
  });
});
