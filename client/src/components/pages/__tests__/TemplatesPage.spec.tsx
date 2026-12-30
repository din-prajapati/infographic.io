import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import type { MarketId } from '@shared/locale';
import { TemplatesPage } from '../TemplatesPage';

const api = vi.hoisted(() => ({ templates: vi.fn(), personal: vi.fn(), curated: vi.fn() }));
const auth = vi.hoisted(() => ({ user: { id: 'agent-a' } }));
vi.mock('../../../lib/api', () => ({
  templatesApi: { getAll: api.templates },
  canvasTemplatesApi: { getAll: api.personal, getAdminCurated: api.curated },
}));
vi.mock('../../../lib/auth', () => ({
  useAuth: () => ({ user: auth.user, isAuthenticated: true, isLoading: false }),
}));
vi.mock('../../../lib/starterCanvasTemplates', () => ({
  // The real starter catalog is empty. Keep one explicit unmarked fixture to
  // prove that a gallery selection never invents a country for starter cards.
  STARTER_CANVAS_TEMPLATES: [{
    id: 'starter-fixture', name: 'Unmarked starter template', description: 'Starter fixture',
    category: 'project-launch', badge: 'Starter', image: '/starter-photo.jpg',
  }],
}));

let host: HTMLDivElement;
let root: Root;
let query: QueryClient;
let timezone: MockInstance<() => Intl.ResolvedDateTimeFormatOptions>;

beforeEach(() => {
  vi.stubGlobal('React', React);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  localStorage.clear();
  vi.resetAllMocks();
  auth.user = { id: 'agent-a' };
  api.templates.mockResolvedValue([]);
  api.personal.mockResolvedValue([]);
  api.curated.mockImplementation(async (market?: MarketId | null) => [{
    id: 'curated-story', name: 'Premium Listing — Story', type: 'template',
    category: 'listing', tags: ['instagram-story'], visibility: 'admin_curated',
    thumbnail: market === 'IN' ? '/template-assets/in/luxury-portrait-alt.jpg' : '/template-assets/us/ps-hero.jpg',
    ...(market ? { market } : {}),
    canvasData: { canvasWidth: 1080, canvasHeight: 1920, elements: [] },
  }]);
  const options = new Intl.DateTimeFormat().resolvedOptions();
  timezone = vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions')
    .mockReturnValue({ ...options, timeZone: 'America/New_York' });
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  query = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

afterEach(() => {
  act(() => root.unmount());
  query.clear();
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});

async function renderGallery(onOpenEditor?: (templateId?: string, market?: MarketId | null) => void) {
  await act(async () => root.render(<QueryClientProvider client={query}><TemplatesPage onOpenEditor={onOpenEditor} /></QueryClientProvider>));
  await vi.waitFor(() => expect(api.curated).toHaveBeenCalled());
}
function countryRow() {
  const row = host.querySelector<HTMLElement>('[role="group"][aria-label="Country"]');
  expect(row, 'Country filter row').not.toBeNull();
  return row!;
}
function countryChip(label: string) {
  const chip = Array.from(countryRow().querySelectorAll<HTMLButtonElement>('button'))
    .find(button => button.textContent?.trim() === label);
  expect(chip, `Country chip ${label}`).toBeDefined();
  return chip!;
}
function selectedCountries() {
  return Array.from(countryRow().querySelectorAll('button[aria-pressed="true"]'))
    .map(button => button.textContent?.trim());
}
function curatedKeys() {
  return query.getQueryCache().findAll()
    .filter(entry => entry.queryKey.includes('admin_curated')).map(entry => entry.queryKey);
}

describe('US-TPL-004 Template Gallery Country filter', () => {
  it('AC6 renders exactly six country chips in order directly under the format filters', async () => {
    await renderGallery();

    expect(countryRow().textContent).toContain('Country');
    expect(Array.from(countryRow().querySelectorAll('button')).map(button => button.textContent?.trim()))
      .toEqual(['India', 'United States', 'United Kingdom', 'Canada', 'UAE', 'Europe']);
    const formatFilters = host.querySelector('[data-testid="template-filter-chips"]');
    expect(formatFilters).not.toBeNull();
    expect(formatFilters?.nextElementSibling).toBe(countryRow());
  });

  it('D7 stored GB for the current user wins over the New York time zone', async () => {
    localStorage.setItem('buildographic.templateCountry.agent-a', 'GB');

    await renderGallery();

    expect(selectedCountries()).toEqual(['United Kingdom']);
    expect(api.curated).toHaveBeenCalledTimes(1);
    expect(api.curated).toHaveBeenCalledWith('GB');
    expect(curatedKeys()).toHaveLength(1);
    expect(curatedKeys()[0]).toContain('GB');
  });

  it.each([
    ['America/New_York', 'US', 'United States'],
    ['Asia/Kolkata', 'IN', 'India'],
  ] as const)('AC6 no stored choice detects %s as %s and preselects %s', async (zone, market, label) => {
    timezone.mockReturnValue({ ...new Intl.DateTimeFormat().resolvedOptions(), timeZone: zone });

    await renderGallery();

    expect(selectedCountries()).toEqual([label]);
    expect(api.curated).toHaveBeenCalledTimes(1);
    expect(api.curated).toHaveBeenCalledWith(market);
    expect(curatedKeys()).toHaveLength(1);
    expect(curatedKeys()[0]).toContain(market);
  });

  it('AC6 unknown time zone and no stored choice preselects nothing and requests no market', async () => {
    timezone.mockReturnValue({ ...new Intl.DateTimeFormat().resolvedOptions(), timeZone: 'Etc/Unknown' });

    await renderGallery();

    expect(selectedCountries()).toEqual([]);
    expect(api.curated).toHaveBeenCalledTimes(1);
    // D5 accepts undefined/null as no market; T8 pins the resulting exact URL.
    expect(api.curated.mock.calls.map(args => args[0] ?? null)).toEqual([null]);
  });

  it('D7 an invalid stored choice falls back to the time-zone market', async () => {
    localStorage.setItem('buildographic.templateCountry.agent-a', 'XX');

    await renderGallery();

    expect(selectedCountries()).toEqual(['United States']);
    expect(api.curated).toHaveBeenCalledWith('US');
  });

  it('AC6 clicking UAE requests AE, selects only UAE and stores AE under the current user key', async () => {
    await renderGallery();
    const writes = vi.spyOn(Storage.prototype, 'setItem');

    await act(async () => countryChip('UAE').click());

    await vi.waitFor(() => expect(api.curated).toHaveBeenLastCalledWith('AE'));
    expect(api.curated.mock.calls).toEqual([['US'], ['AE']]);
    expect(selectedCountries()).toEqual(['UAE']);
    expect(writes).toHaveBeenCalledWith('buildographic.templateCountry.agent-a', 'AE');
    expect(localStorage.getItem('buildographic.templateCountry.agent-a')).toBe('AE');
    expect(curatedKeys()).toHaveLength(2);
    expect(curatedKeys().some(key => key.includes('US'))).toBe(true);
    expect(curatedKeys().some(key => key.includes('AE'))).toBe(true);
  });

  it('D7 clicking the selected chip again keeps it selected without another request or storage write', async () => {
    localStorage.setItem('buildographic.templateCountry.agent-a', 'AE');
    await renderGallery();
    const writes = vi.spyOn(Storage.prototype, 'setItem');
    const requests = api.curated.mock.calls.length;

    await act(async () => countryChip('UAE').click());

    expect(selectedCountries()).toEqual(['UAE']);
    expect(api.curated).toHaveBeenCalledTimes(requests);
    expect(writes).not.toHaveBeenCalled();
  });

  it.each(['getItem', 'setItem'] as const)('AC6 throwing localStorage.%s still renders and lets UAE filter reload', async (method) => {
    vi.spyOn(Storage.prototype, method).mockImplementation(() => { throw new Error('Storage unavailable'); });

    await renderGallery();
    expect(selectedCountries()).toEqual(['United States']);
    await act(async () => countryChip('UAE').click());

    await vi.waitFor(() => expect(api.curated).toHaveBeenLastCalledWith('AE'));
    expect(selectedCountries()).toEqual(['UAE']);
    expect(host.querySelector('h1')?.textContent).toBe('Template Gallery');
  });

  it('AC6 a throwing localStorage getter still permits time-zone selection and UAE filtering', async () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => { throw new Error('Storage access denied'); });

    await renderGallery();
    expect(selectedCountries()).toEqual(['United States']);
    await act(async () => countryChip('UAE').click());

    await vi.waitFor(() => expect(api.curated).toHaveBeenLastCalledWith('AE'));
    expect(selectedCountries()).toEqual(['UAE']);
  });

  it('D7 separate users restore their own choices without overwriting another user\'s stored country', async () => {
    localStorage.setItem('buildographic.templateCountry.agent-a', 'GB');
    localStorage.setItem('buildographic.templateCountry.agent-b', 'AE');
    await renderGallery();
    expect(selectedCountries()).toEqual(['United Kingdom']);

    act(() => root.unmount());
    query.clear();
    api.curated.mockClear();
    auth.user = { id: 'agent-b' };
    root = createRoot(host);
    await renderGallery();

    expect(selectedCountries()).toEqual(['UAE']);
    expect(api.curated).toHaveBeenCalledWith('AE');
    expect(localStorage.getItem('buildographic.templateCountry.agent-a')).toBe('GB');
    expect(localStorage.getItem('buildographic.templateCountry.agent-b')).toBe('AE');
  });
});

describe('US-TPL-004 Template Gallery country tags', () => {
  const template = (id: string, name: string, thumbnail: string, market?: MarketId) => ({
    id, name, thumbnail, type: 'template', category: 'listing',
    tags: ['instagram-story'], badge: 'Instagram Story', visibility: 'admin_curated',
    ...(market ? { market } : {}),
  });
  const cardNamed = (name: string) => {
    const card = Array.from(host.querySelectorAll<HTMLElement>('[data-testid="template-card"]'))
      .find(item => item.querySelector('h3')?.textContent === name);
    expect(card, `Gallery card ${name}`).toBeDefined();
    return card!;
  };
  const expectTag = (card: HTMLElement, code: string, label: string) => {
    const tags = card.querySelectorAll<HTMLElement>(`[title="${label}"]`);
    expect(tags).toHaveLength(1);
    expect(tags[0].querySelector('[aria-hidden="true"]')?.textContent).toBe(code);
    expect(tags[0].querySelector('.sr-only')?.textContent).toBe(label);
  };
  const expectUntagged = (card: HTMLElement) => {
    expect(card.querySelectorAll('[title], .sr-only')).toHaveLength(0);
  };

  it.each([
    ['IN', 'India', '/template-assets/in/luxury-portrait-alt.jpg'],
    ['US', 'United States', '/template-assets/us/ps-hero.jpg'],
    ['GB', 'United Kingdom', '/template-assets/gb/luxury-portrait-alt.jpg'],
    ['CA', 'Canada', '/template-assets/us/ps-hero.jpg'],
    ['AE', 'UAE', '/template-assets/ae/luxury-portrait-alt.jpg'],
    ['EU', 'Europe', '/template-assets/eu/luxury-portrait-alt.jpg'],
  ] as const)('AC7 every %s card shows exact code/full label %s and its resolved thumbnail', async (market, label, thumbnail) => {
    localStorage.setItem('buildographic.templateCountry.agent-a', market);
    api.curated.mockResolvedValue([
      template('first', 'First regional template', thumbnail, market),
      template('second', 'Second regional template', thumbnail, market),
    ]);

    await renderGallery();
    await vi.waitFor(() => expect(host.querySelectorAll('[data-testid="template-card"] h3')).toHaveLength(3));

    for (const name of ['First regional template', 'Second regional template']) {
      const card = cardNamed(name);
      expectTag(card, market, label);
      expect(card.querySelector('img')?.getAttribute('src')).toBe(thumbnail);
    }
    expectUntagged(cardNamed('Unmarked starter template'));
  });

  it('D8 tags follow the returned template.market rather than the gallery selection', async () => {
    localStorage.setItem('buildographic.templateCountry.agent-a', 'AE');
    api.curated.mockResolvedValue([
      template('authoritative', 'India response template', '/template-assets/in/luxury-portrait-alt.jpg', 'IN'),
    ]);

    await renderGallery();
    await vi.waitFor(() => expect(host.textContent).toContain('India response template'));

    const card = cardNamed('India response template');
    expectTag(card, 'IN', 'India');
    expect(card.querySelector('[title="UAE"]')).toBeNull();
  });

  it('AC7 unresolved market leaves curated, personal and starter cards without country tags', async () => {
    timezone.mockReturnValue({ ...new Intl.DateTimeFormat().resolvedOptions(), timeZone: 'Etc/Unknown' });
    api.curated.mockResolvedValue([
      template('default', 'Default photo template', '/template-assets/us/ps-hero.jpg'),
    ]);
    api.personal.mockResolvedValue([
      template('personal', 'My unmarked template', '/my-photo.jpg'),
    ]);

    await renderGallery();
    await vi.waitFor(() => expect(host.querySelectorAll('[data-testid="template-card"] h3')).toHaveLength(3));

    expectUntagged(cardNamed('Default photo template'));
    expectUntagged(cardNamed('My unmarked template'));
    expectUntagged(cardNamed('Unmarked starter template'));
    expect(cardNamed('Default photo template').querySelector('img')?.getAttribute('src'))
      .toBe('/template-assets/us/ps-hero.jpg');
  });

  it('D8 an IN gallery selection tags the curated response but leaves unmarked personal/starter cards untagged', async () => {
    localStorage.setItem('buildographic.templateCountry.agent-a', 'IN');
    api.curated.mockResolvedValue([
      template('india', 'India curated template', '/template-assets/in/luxury-portrait-alt.jpg', 'IN'),
    ]);
    api.personal.mockResolvedValue([
      template('personal', 'My unmarked template', '/my-photo.jpg'),
    ]);

    await renderGallery();
    await vi.waitFor(() => expect(host.querySelectorAll('[data-testid="template-card"] h3')).toHaveLength(3));

    expectUntagged(cardNamed('My unmarked template'));
    expectUntagged(cardNamed('Unmarked starter template'));
    expectTag(cardNamed('India curated template'), 'IN', 'India');
  });

  it('AC7 the preview More like this card retains its returned IN tag and thumbnail', async () => {
    api.curated.mockResolvedValue([
      template('first', 'First India template', '/template-assets/in/luxury-portrait-alt.jpg', 'IN'),
      template('second', 'Related India template', '/template-assets/in/warm-daytime-square.jpg', 'IN'),
    ]);
    await renderGallery();
    await vi.waitFor(() => expect(host.textContent).toContain('First India template'));
    const preview = cardNamed('First India template').querySelector<HTMLElement>('[data-testid="template-card-thumbnail"]');
    expect(preview).not.toBeNull();

    await act(async () => preview!.click());

    const related = document.querySelector<HTMLElement>('[data-testid="more-like-this-item"]');
    expect(related?.querySelector('p')?.textContent).toBe('Related India template');
    expectTag(related!, 'IN', 'India');
    expect(related?.querySelector('img')?.getAttribute('src')).toBe('/template-assets/in/warm-daytime-square.jpg');
  });
});

describe('US-TPL-004 D12 gallery callback market transport', () => {
  const entries = [
    ['curated-story', 'Premium Listing — Story'],
    ['personal-template', 'Personal transport template'],
    ['starter-fixture', 'Unmarked starter template'],
  ] as const;

  beforeEach(() => {
    api.personal.mockResolvedValue([{
      id: 'personal-template', name: 'Personal transport template', type: 'template',
      thumbnail: '/personal-thumbnail.jpg', tags: ['instagram-story'],
    }]);
  });

  const useTemplate = async (name: string, action: 'card' | 'preview') => {
    let card: HTMLElement | undefined;
    await vi.waitFor(() => {
      card = Array.from(host.querySelectorAll<HTMLElement>('[data-testid="template-card"]'))
        .find(item => item.querySelector('h3')?.textContent === name);
      expect(card, `Template card ${name}`).toBeDefined();
    });
    if (action === 'preview') {
      const thumbnail = card!.querySelector<HTMLElement>('[data-testid="template-card-thumbnail"]');
      expect(thumbnail).not.toBeNull();
      await act(async () => thumbnail!.click());
      const cta = document.querySelector<HTMLButtonElement>('[data-testid="customise-template-cta"]');
      expect(cta).not.toBeNull();
      await act(async () => cta!.click());
    } else {
      const cta = Array.from(card!.querySelectorAll('button')).find(button => button.textContent?.trim() === 'Use Template');
      expect(cta).toBeDefined();
      await act(async () => cta!.click());
    }
  };

  describe.each(['card', 'preview'] as const)('%s action', (action) => {
    it.each(entries)('D12d template %s passes its exact ID and selected IN market', async (id, name) => {
      localStorage.setItem('buildographic.templateCountry.agent-a', 'IN');
      const onOpenEditor = vi.fn();
      await renderGallery(onOpenEditor);

      await useTemplate(name, action);

      expect(onOpenEditor).toHaveBeenCalledTimes(1);
      expect(onOpenEditor).toHaveBeenCalledWith(id, 'IN');
    });

    it('D12d selecting UAE before using a template passes AE rather than the previous IN selection', async () => {
      localStorage.setItem('buildographic.templateCountry.agent-a', 'IN');
      const onOpenEditor = vi.fn();
      await renderGallery(onOpenEditor);
      await act(async () => countryChip('UAE').click());
      await vi.waitFor(() => expect(api.curated).toHaveBeenLastCalledWith('AE'));

      await useTemplate('Premium Listing — Story', action);

      expect(onOpenEditor).toHaveBeenCalledTimes(1);
      expect(onOpenEditor).toHaveBeenCalledWith('curated-story', 'AE');
    });

    it.each(entries)('D12d unresolved market passes template %s with no market value', async (id, name) => {
      timezone.mockReturnValue({ ...new Intl.DateTimeFormat().resolvedOptions(), timeZone: 'Etc/Unknown' });
      const onOpenEditor = vi.fn();
      await renderGallery(onOpenEditor);

      await useTemplate(name, action);

      expect(onOpenEditor.mock.calls.map(args => [args[0], args[1] ?? null])).toEqual([[id, null]]);
    });
  });

  it('D12d previewing a related template passes that related ID and selected IN market', async () => {
    localStorage.setItem('buildographic.templateCountry.agent-a', 'IN');
    api.curated.mockResolvedValue([
      { id: 'first', name: 'First transport template', thumbnail: '/template-assets/in/luxury-portrait-alt.jpg', tags: ['instagram-story'], market: 'IN' },
      { id: 'related', name: 'Related transport template', thumbnail: '/template-assets/in/warm-daytime-square.jpg', tags: ['instagram-story'], market: 'IN' },
    ]);
    const onOpenEditor = vi.fn();
    await renderGallery(onOpenEditor);
    await vi.waitFor(() => expect(host.textContent).toContain('First transport template'));
    const first = host.querySelector<HTMLElement>('[aria-label="Preview First transport template"]');
    expect(first).not.toBeNull();
    await act(async () => first!.click());
    const related = document.querySelector<HTMLButtonElement>('[data-testid="more-like-this-item"]');
    expect(related?.textContent).toContain('Related transport template');
    await act(async () => related!.click());
    const cta = document.querySelector<HTMLButtonElement>('[data-testid="customise-template-cta"]');
    expect(cta).not.toBeNull();

    await act(async () => cta!.click());

    expect(onOpenEditor).toHaveBeenCalledTimes(1);
    expect(onOpenEditor).toHaveBeenCalledWith('related', 'IN');
  });

  it('D12d New Template keeps its existing no-argument callback even when IN is selected', async () => {
    localStorage.setItem('buildographic.templateCountry.agent-a', 'IN');
    const onOpenEditor = vi.fn();
    await renderGallery(onOpenEditor);
    const button = Array.from(host.querySelectorAll('button')).find(item => item.textContent?.trim() === 'New Template');
    expect(button).toBeDefined();

    await act(async () => button!.click());

    expect(onOpenEditor.mock.calls).toEqual([[]]);
  });
});

// US-EDIT-088 — tags once, and no empty state while a list loads or after one failed.
describe('US-EDIT-088 gallery states and tags', () => {
  const search = async (text: string) => {
    const input = host.querySelector<HTMLInputElement>('input[placeholder="Search templates..."]')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  };
  it('TC-EDIT-088-02 while the premium list loads there is a loading state and no "No templates found"', async () => {
    api.curated.mockImplementation(() => new Promise(() => {}));
    await renderGallery();
    expect(host.querySelector('[data-testid="templates-loading"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="templates-empty-state"]')).toBeNull();
    expect(host.textContent).not.toContain('No templates found matching your criteria');
  });
  it('TC-EDIT-088-03 a failed list shows its error message, never the empty state', async () => {
    api.curated.mockRejectedValue(new Error('offline'));
    await renderGallery();
    await vi.waitFor(() => expect(host.textContent).toContain('Premium templates could not be loaded'), { timeout: 5000 });
    await search('zzz no match');
    expect(host.querySelector('[data-testid="templates-empty-state"]')).toBeNull();
  });
  it('after both lists load, a search with no match shows the empty state with Clear Filters', async () => {
    await renderGallery();
    await vi.waitFor(() => expect(host.querySelector('[data-testid="templates-loading"]')).toBeNull());
    await search('zzz no match');
    expect(host.querySelector('[data-testid="templates-empty-state"]')?.textContent).toContain('Clear Filters');
  });
  it('TC-EDIT-088-01 repeated tags become one chip, and the market tag is not a chip', async () => {
    api.curated.mockResolvedValue([{
      id: 'curated-story', name: 'Premium Listing — Story', type: 'template', category: 'listing',
      tags: ['Luxury', 'luxury', 'united states', 'instagram-story'], visibility: 'admin_curated', market: 'US',
      canvasData: { canvasWidth: 1080, canvasHeight: 1920, elements: [] },
    }]);
    await renderGallery();
    await vi.waitFor(() => expect(host.querySelector('[data-testid="template-filter-chip"][data-tag="Luxury"]')).not.toBeNull());
    const chips = Array.from(host.querySelectorAll('[data-testid="template-filter-chip"]')).map(chip => chip.textContent?.trim());
    expect(chips.filter(chip => chip?.toLowerCase() === 'luxury')).toHaveLength(1);
    expect(chips.map(chip => chip?.toLowerCase())).not.toContain('united states');
  });
});

describe('US-EDIT-088 AC1 detail dialog (browser walk 2026-12-30)', () => {
  it('TC-EDIT-088-01 a tag that repeats the badge shows once in the detail dialog', async () => {
    api.curated.mockResolvedValue([{
      id: 'tower', name: 'India Tower Story', type: 'template', category: 'whatsapp-status', badge: 'WhatsApp Status',
      tags: ['project-launch', 'whatsapp-status'], visibility: 'admin_curated', market: 'US',
      canvasData: { canvasWidth: 1080, canvasHeight: 1920, elements: [] },
    }]);
    await renderGallery();
    await vi.waitFor(() => expect(host.querySelector('[aria-label="Preview India Tower Story"]')).not.toBeNull());
    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Preview India Tower Story"]')!.click());
    const dialog = await vi.waitFor(() => { const d = document.querySelector('[role="dialog"]'); expect(d).not.toBeNull(); return d!; });
    const badges = Array.from(dialog.querySelectorAll('.inline-flex, [class*="badge"]')).map(node => node.textContent?.trim().toLowerCase()).filter(text => text === 'whatsapp status');
    expect(badges).toHaveLength(1);
    expect(dialog.textContent).toContain('Project Launch');
  });
});
