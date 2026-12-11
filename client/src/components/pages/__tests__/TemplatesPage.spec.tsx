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

async function renderGallery() {
  await act(async () => root.render(<QueryClientProvider client={query}><TemplatesPage /></QueryClientProvider>));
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
