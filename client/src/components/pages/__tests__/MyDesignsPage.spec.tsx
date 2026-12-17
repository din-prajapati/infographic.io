import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DesignMetadata } from '../../../lib/storage';
import { MyDesignsPage } from '../MyDesignsPage';

const storage = vi.hoisted(() => ({ loadDesigns: vi.fn(), deleteDesign: vi.fn() }));
vi.mock('../../../lib/storage', () => storage);

const designs: Array<DesignMetadata & { country?: string }> = [
  {
    id: 'de-design', name: 'Berlin home', type: 'design', category: 'real-estate',
    thumbnail: '/berlin-thumbnail.jpg', canvasData: { elements: [] }, country: 'DE',
    createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-02T10:00:00.000Z',
  },
  {
    id: 'unlinked-design', name: 'Unlinked artwork', type: 'design', category: 'marketing',
    thumbnail: '/unlinked-thumbnail.jpg', canvasData: { elements: [] },
    createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z',
  },
];
let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal('React', React);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.resetAllMocks();
  storage.loadDesigns.mockResolvedValue(structuredClone(designs));
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

async function renderView(view: 'grid' | 'list') {
  await act(async () => root.render(<MyDesignsPage />));
  await vi.waitFor(() => expect(host.querySelectorAll('h3')).toHaveLength(2));
  // Existing controls have icon-only buttons. Both currently use the same card
  // renderer; exercise each control without adding a new list implementation.
  const icon = host.querySelector(view === 'list' ? 'svg.lucide-list' : 'svg.lucide-grid-3x3');
  const button = icon?.closest('button');
  expect(button, `${view} view control`).not.toBeNull();
  await act(async () => button!.click());
}
function cardNamed(name: string) {
  const heading = Array.from(host.querySelectorAll('h3')).find(node => node.textContent === name);
  const card = heading?.closest<HTMLElement>('.glass');
  expect(card, `Design card ${name}`).toBeTruthy();
  return card!;
}

describe('US-TPL-004 My Designs country tags', () => {
  it.each(['grid', 'list'] as const)('AC8 %s view renders DE with accessible label and title Germany on the linked design card', async (view) => {
    await renderView(view);

    const card = cardNamed('Berlin home');
    const tags = card.querySelectorAll<HTMLElement>('[title="Germany"]');
    expect(tags).toHaveLength(1);
    expect(tags[0].querySelector('[aria-hidden="true"]')?.textContent).toBe('DE');
    expect(tags[0].querySelector('.sr-only')?.textContent).toBe('Germany');
    expect(card.querySelector('h3')?.textContent).toBe('Berlin home');
    expect(card.querySelector('img')?.getAttribute('src')).toBe('/berlin-thumbnail.jpg');
    expect(storage.loadDesigns).toHaveBeenCalledTimes(1);
  });

  it('R2 uses an unknown country code as its accessible full-name fallback', async () => {
    const unknown = { ...designs[0], country: 'ZZ' };
    storage.loadDesigns.mockResolvedValue([unknown, designs[1]]);
    await renderView('grid');

    const tags = cardNamed('Berlin home').querySelectorAll<HTMLElement>('[title="ZZ"]');
    expect(tags).toHaveLength(1);
    expect(tags[0].querySelector('[aria-hidden="true"]')?.textContent).toBe('ZZ');
    expect(tags[0].querySelector('.sr-only')?.textContent).toBe('ZZ');
    expect(storage.loadDesigns).toHaveBeenCalledTimes(1);
  });

  it.each(['grid', 'list'] as const)('AC8 %s view keeps the Saved badge and no country tag on an unlinked design card', async (view) => {
    await renderView(view);

    const card = cardNamed('Unlinked artwork');
    expect(card.querySelector('.ws-gallery-badges')?.textContent).toBe('Saved');
    expect(card.querySelectorAll('[title], .sr-only')).toHaveLength(0);
    expect(card.querySelector('h3')?.textContent).toBe('Unlinked artwork');
    expect(card.querySelector('img')?.getAttribute('src')).toBe('/unlinked-thumbnail.jpg');
    expect(storage.loadDesigns).toHaveBeenCalledTimes(1);
  });
});
