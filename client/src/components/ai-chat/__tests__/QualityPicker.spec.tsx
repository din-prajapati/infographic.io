// US-PAY-128 — the create bar's quality picker. Contract change from US-PAY-119: tiers were off (no picker); now
// Standard and HD are on sale with their credit cost, the server says which tiers the plan includes or how many trials
// are left, and a locked tier shows the plan it starts on. Ultra stays hidden until spike US-PAY-124. No model or
// provider name ever appears.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { QualityTierAccess } from '@shared/quality';

// The client test build uses the classic JSX transform; this component (like the app build) relies on the automatic one.
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, React });

const PROVIDER_NAMES = /ideogram|nano|banana|gemini|openai|gpt/i;
const access = vi.hoisted(() => ({ tiers: [] as QualityTierAccess[] }));
vi.mock('../../../lib/api', () => ({ generationsApi: { getQualityAccess: vi.fn(async () => ({ tiers: access.tiers })) } }));

let node: HTMLDivElement, root: Root;
const flush = () => new Promise(r => setTimeout(r, 0));

async function renderBar(qualityTier: 'standard' | 'hd' = 'standard') {
  const onQualityTierChange = vi.fn();
  const { AIChatIconBar } = await import('../AIChatIconBar');
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <AIChatIconBar
          onGenerate={vi.fn()} canGenerate isGenerating={false} selectedChips={[]} onRemoveChip={vi.fn()}
          onSuggestionsClick={vi.fn()} onUploadClick={vi.fn()} orientation="square" qualityTier={qualityTier}
          onOrientationChange={vi.fn()} onQualityTierChange={onQualityTierChange}
        />
      </QueryClientProvider>,
    );
  });
  await act(flush);
  const radios = Array.from(node.querySelectorAll<HTMLButtonElement>('[data-testid="quality-picker"] button[role="radio"]'));
  const part = (b: HTMLButtonElement, p: string) => b.querySelector(`[data-part="${p}"]`)?.textContent?.trim() ?? null;
  return { onQualityTierChange, radios, part };
}

const tiers = (hd: Partial<QualityTierAccess>): QualityTierAccess[] => [
  { tier: 'standard', allowed: true, trialsLeft: 0, fromPlan: 'Free' },
  { tier: 'hd', allowed: false, trialsLeft: 0, fromPlan: 'Starter', ...hd },
];

beforeEach(() => {
  node = document.createElement('div');
  document.body.appendChild(node);
  root = createRoot(node);
});
afterEach(() => {
  act(() => root.unmount());
  node.remove();
});

describe('US-PAY-128 quality picker', () => {
  it('TC-PAY-128-04 shows Standard 10 and HD 20, no Ultra and no provider name', async () => {
    access.tiers = tiers({ allowed: true });
    const { radios, part } = await renderBar();
    expect(radios.map(b => [part(b, 'label'), part(b, 'cost')])).toEqual([['Standard', '10'], ['HD', '20']]);
    expect(radios[0].getAttribute('aria-checked')).toBe('true');
    expect(radios.every(b => part(b, 'note') === null && !b.disabled)).toBe(true);
    expect(radios[1].title).toContain('Sharper detail for featured listings.');
    expect(radios[1].title).toContain('20 credits per design');
    expect(node.textContent).not.toMatch(/Ultra/);
    expect(node.innerHTML).not.toMatch(PROVIDER_NAMES);
  });

  it('a Free account with its HD trial unused can pick HD, which shows "1 trial left"', async () => {
    access.tiers = tiers({ trialsLeft: 1 });
    const { radios, part, onQualityTierChange } = await renderBar();
    expect(part(radios[1], 'note')).toBe('· 1 trial left');
    expect(radios[1].disabled).toBe(false);
    await act(async () => { radios[1].click(); });
    expect(onQualityTierChange).toHaveBeenCalledWith('hd');
  });

  it('a locked tier is disabled and shows the plan it starts on; a locked pick falls back to Standard', async () => {
    access.tiers = tiers({ trialsLeft: 0 });
    const { radios, part, onQualityTierChange } = await renderBar('hd');
    expect(part(radios[1], 'note')).toBe('· Starter plan');
    expect(radios[1].disabled).toBe(true);
    expect(radios[1].getAttribute('aria-disabled')).toBe('true');
    expect(onQualityTierChange).toHaveBeenCalledWith('standard');
  });
});
