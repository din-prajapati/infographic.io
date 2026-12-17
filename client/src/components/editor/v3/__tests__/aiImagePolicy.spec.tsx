/**
 * US-EDIT-069 — the client reads the market policy from the server and hides what the server refuses.
 *   TC-EDIT-069-04  labelLocked: true (from the market) → the label's × is hidden
 *   AC4 generatedPropertyImage: false → "Generate an image instead" is hidden; Upload photo stays
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { getMarket, getProperty } = vi.hoisted(() => ({ getMarket: vi.fn(), getProperty: vi.fn() }));
vi.mock('../../../../lib/api', async original => {
  const actual = await original<typeof import('../../../../lib/api')>();
  return { ...actual, usersApi: { ...actual.usersApi, getMarket }, aiImageAuditsApi: { recordEvent: vi.fn() } };
});
vi.mock('../../../../lib/listingApi', () => ({ propertiesApi: { get: getProperty, save: vi.fn(), list: vi.fn() } }));

import { AiImageLabel, loadAiImagePolicy, useAiLabelPolicy } from '../AiImageLabel';
import { DesignFromListingCard } from '../assistant/DesignFromListingCard';
import { DEFAULT_AI_IMAGE_POLICY } from '@shared/ai-image-policy';
import { createEmptyListing } from '@shared/listingWorkflow';
import type { ImageElement } from '../../../../lib/canvasTypes';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const market = (policy: Partial<typeof DEFAULT_AI_IMAGE_POLICY>) => ({ data: { country: 'US', region: 'CA', editable: true, policy: { ...DEFAULT_AI_IMAGE_POLICY, ...policy } } });
const image = { id: 'img', type: 'image', name: 'AI', x: 0, y: 0, width: 600, height: 400, rotation: 0, opacity: 1, zIndex: 1, visible: true, locked: false, src: 'x',
  cornerRadius: 0, flipHorizontal: false, flipVertical: false, colorOverlay: null, filters: { brightness: 100, contrast: 100, saturation: 100 },
  aiLabel: { kind: 'illustrative-property', on: true, auditId: 'a' } } as ImageElement;

let host: HTMLDivElement | undefined; let root: ReturnType<typeof createRoot> | undefined;
async function render(node: React.ReactElement) {
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
  await act(async () => root!.render(<QueryClientProvider client={new QueryClient()}>{node}</QueryClientProvider>));
  await act(async () => { await Promise.resolve(); });
}
beforeEach(() => { useAiLabelPolicy.getState().setPolicy({ ...DEFAULT_AI_IMAGE_POLICY }); getMarket.mockReset(); });
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = undefined; document.body.innerHTML = ''; });

describe('market policy on the client', () => {
  it('loads the policy from the server into the store', async () => {
    getMarket.mockResolvedValue(market({ labelLocked: true, generatedPropertyImage: false }));
    await loadAiImagePolicy(true);
    expect(useAiLabelPolicy.getState()).toMatchObject({ labelLocked: true, generatedPropertyImage: false, restylePhoto: true });
  });

  it('a failed load keeps the defaults (the server still enforces)', async () => {
    getMarket.mockRejectedValue(new Error('offline'));
    await loadAiImagePolicy(true);
    expect(useAiLabelPolicy.getState()).toMatchObject(DEFAULT_AI_IMAGE_POLICY);
  });

  it('TC-EDIT-069-04 labelLocked from the market hides the label ×', async () => {
    getMarket.mockResolvedValue(market({ labelLocked: true }));
    await loadAiImagePolicy(true);
    await render(<AiImageLabel element={image} />);
    expect(document.querySelector('[role=note]')).not.toBeNull();
    expect(document.querySelector('[aria-label="Remove AI image label"]')).toBeNull();
  });

  it('generatedPropertyImage: false hides "Generate an image instead"; Upload photo stays', async () => {
    getMarket.mockResolvedValue(market({ generatedPropertyImage: false }));
    await loadAiImagePolicy(true);
    getProperty.mockResolvedValue({ id: 'prop-1', version: 1, record: createEmptyListing(), createdAt: '', updatedAt: '' });
    await render(<DesignFromListingCard propertyId="prop-1" onClose={() => undefined} onOpenListing={() => undefined} run={vi.fn()} uploadPhoto={vi.fn()} />);
    const names = [...document.querySelectorAll('button')].map(b => b.textContent);
    expect(names).toContain('Upload photo');
    expect(names).not.toContain('Generate an image instead');
    expect(document.body.textContent).toContain("aren't available in your market");
  });
});
