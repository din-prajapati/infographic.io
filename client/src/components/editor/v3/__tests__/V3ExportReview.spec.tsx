import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyListing } from '@shared/listingWorkflow';
import { useCanvasStore } from '../../../../hooks/useCanvasStore';
import { ASSISTANT_QUOTA_KEY } from '../../../../hooks/useAssistantQuota';
import { useV3ListingStore } from '../../../../hooks/useV3ListingWorkflow';
import { captureCanvasData } from '../../../../lib/canvasState';
import type { CanvasElement } from '../../../../lib/canvasTypes';
import { createTextElement, createImageElement } from '../../../../lib/canvasUtils';
import { createListingSnapshot, type V3ListingSnapshot } from '../../../../lib/v3ListingWorkflow';
import { reviewV3Export } from '../../../../lib/v3ExportReview';
import { V3ExportReview } from '../V3ExportReview';

vi.mock('../../../../lib/canvasExport', () => ({
  exportCanvasToImage: vi.fn(async () => 'data:image/png;base64,AA=='),
}));

let host: HTMLDivElement;
let root: Root;
let query: QueryClient;
let previousCanvas: ReturnType<typeof useCanvasStore.getState>;
let previousWorkspace: ReturnType<typeof useV3ListingStore.getState>;
const onClose = vi.fn();
const indiaMessage = 'This is an India listing. Add your RERA number — agents usually show it on listing marketing.';
const uaeMessage = 'This is a UAE listing. Add your DLD Permit number — agents usually show it on listing marketing.';

beforeEach(() => {
  vi.stubGlobal('React', React);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers();
  // Match the credits spec: cached data stays stable while refetch never answers.
  vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
  query = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  query.setQueryData(ASSISTANT_QUOTA_KEY, { planTier: 'FREE' });
  onClose.mockClear();
  previousCanvas = useCanvasStore.getState();
  previousWorkspace = useV3ListingStore.getState();
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  query.clear();
  host.remove();
  useCanvasStore.setState(previousCanvas);
  useV3ListingStore.setState(previousWorkspace);
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function renderReview(country: string, edit?: (snapshot: V3ListingSnapshot) => void, photos: CanvasElement[] = []) {
  const record = createEmptyListing();
  Object.assign(record.property, { country, headline: 'A home', address: '10 Oak Road', amount: '400000' });
  Object.assign(record.agent, { name: 'Alex', phone: '+1 212 555 0100' });
  const artwork = [{ ...createTextElement(0, 0, 'A home'), id: 'headline', slot: 'property.headline' }, ...photos];
  const snapshot = createListingSnapshot(record, artwork);
  edit?.(snapshot);
  useCanvasStore.setState({ elements: artwork, canvasWidth: 800, canvasHeight: 600, history: { past: [], future: [] } });
  useV3ListingStore.setState({ active: true, snapshot, lastApply: null });
  await act(async () => root.render(<QueryClientProvider client={query}><V3ExportReview title="Listing artwork" onClose={onClose} /></QueryClientProvider>));
}

function dialog(): HTMLElement {
  const element = document.querySelector<HTMLElement>('[role="dialog"]');
  if (!element) throw new Error('Missing export dialog');
  return element;
}

function button(label: string): HTMLButtonElement {
  const element = [...dialog().querySelectorAll('button')].find(candidate => candidate.textContent?.trim() === label);
  if (!element) throw new Error(`Missing button: ${label}`);
  return element;
}

function advisoryList(): HTMLElement {
  const section = dialog().querySelector<HTMLElement>('[aria-label="Export advisories"]');
  if (!section) throw new Error('Missing separate Export advisories list');
  return section;
}

function expectSingleAdvisory(message: string) {
  const section = advisoryList();
  const items = section.querySelectorAll('li');
  expect(items).toHaveLength(1);
  // Read the exact message independently of an optional button inside the item.
  const messageOnly = items[0].cloneNode(true) as HTMLElement;
  messageOnly.querySelectorAll('button').forEach(element => element.remove());
  expect(messageOnly.textContent?.trim()).toBe(message);
}

describe('US-TPL-005 T9 — export advisories stay separate from blocking findings', () => {
  it.each([['IN', indiaMessage], ['AE', uaeMessage]] as const)(
    'TC-TPL-005-T9-01 [P0] %s displays exactly one advisory with the country-specific message',
    async (country, message) => {
      await renderReview(country);

      expectSingleAdvisory(message);
      expect(dialog().querySelector('[aria-label="Export findings"]')).toBeNull();
      expect(reviewV3Export(captureCanvasData())).toEqual([]);
    },
  );

  it.each([['IN', indiaMessage], ['AE', uaeMessage]] as const)(
    'TC-TPL-005-T9-02 [P0] %s advisory permits Download PNG after artwork acceptance',
    async (country, message) => {
      await renderReview(country);
      expectSingleAdvisory(message);
      expect(reviewV3Export(captureCanvasData())).toEqual([]);
      const accepted = dialog().querySelector<HTMLInputElement>('input[type="checkbox"]');
      if (!accepted) throw new Error('Missing artwork review checkbox');
      expect(accepted.disabled).toBe(false);
      expect(button('Download PNG').disabled).toBe(true);

      await act(async () => accepted.click());

      expect(accepted.checked).toBe(true);
      expect(button('Download PNG').disabled).toBe(false);
      expectSingleAdvisory(message);
    },
  );

  it('TC-TPL-005-T9-03 [P0] Add in Listing panel dispatches the existing panel-opening event once and closes review', async () => {
    await renderReview('IN');
    const openListing = vi.fn();
    window.addEventListener('v3:open-listing', openListing);
    try {
      await act(async () => button('Add in Listing panel').click());

      expect(openListing).toHaveBeenCalledTimes(1);
      expect(onClose).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener('v3:open-listing', openListing);
    }
  });

  it.each(['GB', 'US', 'CA', 'DE'] as const)(
    'TC-TPL-005-T9-04 [P0] %s without a licence shows no advisory and keeps artwork review available',
    async country => {
      await renderReview(country);

      expect(dialog().querySelector('[aria-label="Export advisories"]')).toBeNull();
      expect(reviewV3Export(captureCanvasData())).toEqual([]);
      const accepted = dialog().querySelector<HTMLInputElement>('input[type="checkbox"]');
      if (!accepted) throw new Error('Missing artwork review checkbox');
      expect(accepted.disabled).toBe(false);
      await act(async () => accepted.click());
      expect(button('Download PNG').disabled).toBe(false);
    },
  );

  it('TC-TPL-005-T9-05 [P0] pending UAE country supplies advisory wording despite applied GB country', async () => {
    await renderReview('GB', snapshot => { snapshot.pending.property.country = 'AE'; });

    expectSingleAdvisory(uaeMessage);
    expect(reviewV3Export(captureCanvasData())).toEqual([
      { code: 'pending', message: 'Apply pending listing updates before exporting.' },
    ]);
    expect(button('Download PNG').disabled).toBe(true);
  });

  it('TC-TPL-005-T9-06 [P0] a real blocking finding and the registration advisory render in separate lists', async () => {
    await renderReview('IN', snapshot => {
      snapshot.pending.agent.name = '';
      snapshot.applied.agent.name = '';
    });

    expectSingleAdvisory(indiaMessage);
    const findings = dialog().querySelector('[aria-label="Export findings"]');
    expect(findings?.querySelectorAll('li')).toHaveLength(1);
    expect(findings?.querySelector('li')?.textContent).toBe('Select or enter the agent name.');
    expect(button('Download PNG').disabled).toBe(true);
    expect(reviewV3Export(captureCanvasData())).toEqual([
      { code: 'agent', message: 'Select or enter the agent name.' },
    ]);
  });
});

const sampleMessage = 'This design still uses a sample photo. Replace it with a photo of your property before you share it.';
describe('R6 sample-photo export note', () => {
  const sample = () => ({ ...createImageElement('/template-assets/gb/luxury-portrait-alt.jpg', 0, 0, 100, 100),
    id: 'hero', slot: 'property.heroImage' });
  it('shows one message with no button and enables Download after acceptance', async () => {
    await renderReview('GB', undefined, [sample(), { ...sample(), id: 'gallery', slot: 'property.galleryImage' }]);
    expectSingleAdvisory(sampleMessage);
    expect(advisoryList().querySelector('button')).toBeNull();
    expect(reviewV3Export(captureCanvasData())).toEqual([]);
    const checkbox = dialog().querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    expect(checkbox.disabled).toBe(false);
    await act(async () => checkbox.click());
    expect(button('Download PNG').disabled).toBe(false);
  });
  it('coexists with missing-registration in the same non-blocking list', async () => {
    await renderReview('IN', undefined, [sample()]);
    expect([...advisoryList().querySelectorAll('li')].map(item => item.textContent))
      .toEqual([indiaMessage, sampleMessage]);
    // The sole button belongs to missing-registration; sample-photo has none.
    expect([...advisoryList().querySelectorAll('button')].map(item => item.textContent)).toEqual(['Add in Listing panel']);
    const checkbox = dialog().querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    await act(async () => checkbox.click());
    expect(button('Download PNG').disabled).toBe(false);
  });
  it('removes the message when Replace image changes the sample source', async () => {
    await renderReview('GB', undefined, [sample()]);
    expectSingleAdvisory(sampleMessage);
    await act(async () => useCanvasStore.getState().updateElement('hero', { src: 'https://example.com/my-property.jpg' }));
    expect(dialog().querySelector('[aria-label="Export advisories"]')).toBeNull();
    expect(reviewV3Export(captureCanvasData())).toEqual([]);
  });
});
