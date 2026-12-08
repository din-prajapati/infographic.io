// US-PAY-119 — the create bar shows quality tiers (Standard, HD, Ultra), never model names. While tiers are off
// (QUALITY_TIERS_ENABLED = false) there is no choice to make, so no picker is rendered at all (decided 2026-12-08).
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The client test build uses the classic JSX transform; this component (like the app build) relies on the automatic one.
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, React });

const PROVIDER_NAMES = /ideogram|nano|banana|gemini|openai|gpt/i;
let node: HTMLDivElement, root: Root;

async function renderBar(onQualityTierChange = vi.fn()) {
  const { AIChatIconBar } = await import('../AIChatIconBar');
  await act(async () => {
    root.render(
      <AIChatIconBar
        onGenerate={vi.fn()} canGenerate isGenerating={false} selectedChips={[]} onRemoveChip={vi.fn()}
        onSuggestionsClick={vi.fn()} onUploadClick={vi.fn()} orientation="square" qualityTier="standard"
        onOrientationChange={vi.fn()} onQualityTierChange={onQualityTierChange}
      />,
    );
  });
  return onQualityTierChange;
}

beforeEach(() => {
  vi.resetModules();
  node = document.createElement('div');
  document.body.appendChild(node);
  root = createRoot(node);
});
afterEach(() => {
  act(() => root.unmount());
  node.remove();
  vi.doUnmock('../../../lib/aiGenerationSettings');
});

describe('US-PAY-119 quality picker', () => {
  it('TC-PAY-119-04 with tiers off, no quality picker is rendered and no provider name appears', async () => {
    await renderBar();
    expect(node.querySelector('[data-testid="quality-picker"]')).toBeNull();
    expect(node.querySelector('[role="radiogroup"][aria-label="Quality"]')).toBeNull();
    expect(node.textContent ?? '').not.toMatch(/Premium|Standard|HD|Ultra/);
    expect(node.innerHTML).not.toMatch(PROVIDER_NAMES);
  });

  it('TC-PAY-119-05 with tiers on, it shows Standard, HD and Ultra and reports the picked tier', async () => {
    // Tiers on: what aiGenerationSettings derives from @shared/quality when QUALITY_TIERS_ENABLED is true.
    vi.doMock('../../../lib/aiGenerationSettings', async () => {
      const actual = await vi.importActual<typeof import('../../../lib/aiGenerationSettings')>('../../../lib/aiGenerationSettings');
      const { availableQualityTiers, QUALITY_TIER_COPY } = await vi.importActual<typeof import('@shared/quality')>('@shared/quality');
      const QUALITY_OPTIONS = availableQualityTiers(true).map(id => ({ id, ...QUALITY_TIER_COPY[id] }));
      return { ...actual, QUALITY_OPTIONS, SHOW_QUALITY_PICKER: QUALITY_OPTIONS.length > 1 };
    });
    const onChange = await renderBar();
    const picker = node.querySelector('[data-testid="quality-picker"]');
    expect(picker).not.toBeNull();
    const radios = Array.from(picker!.querySelectorAll('button[role="radio"]'));
    expect(radios.map(b => b.textContent?.trim())).toEqual(['Standard', 'HD', 'Ultra']);
    expect(radios[0].getAttribute('aria-checked')).toBe('true');
    expect(picker!.innerHTML).not.toMatch(PROVIDER_NAMES);
    await act(async () => { (radios[2] as HTMLButtonElement).click(); });
    expect(onChange).toHaveBeenCalledWith('ultra');
  });
});
