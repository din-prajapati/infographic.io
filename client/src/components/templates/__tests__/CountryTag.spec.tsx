import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CountryTag } from '../CountryTag';

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal('React', React);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

describe('US-TPL-004 CountryTag', () => {
  // The supplied label is authoritative: template AE uses UAE, while design
  // labels come from the shared country-name map. The tag must not remap it.
  it.each([
    ['IN', 'India'],
    ['DE', 'Germany'],
    ['AE', 'UAE'],
    ['AE', 'United Arab Emirates'],
  ])('renders code %s with accessible label and title %s', (code, label) => {
    act(() => root.render(<CountryTag code={code} label={label} />));

    const tag = host.querySelector<HTMLElement>('[title]');
    expect(host.textContent).toBe(code + label);
    expect(tag?.querySelector('[aria-hidden="true"]')?.textContent).toBe(code);
    expect(tag?.querySelector('.sr-only')?.textContent).toBe(label);
    expect(tag?.getAttribute('title')).toBe(label);
  });

  it('updates the visible code, accessible label and title when reused for another country', () => {
    act(() => root.render(<CountryTag code="IN" label="India" />));
    act(() => root.render(<CountryTag code="DE" label="Germany" />));

    const tag = host.querySelector<HTMLElement>('[title="Germany"]');
    expect(host.textContent).toBe('DEGermany');
    expect(tag?.querySelector('[aria-hidden="true"]')?.textContent).toBe('DE');
    expect(tag?.querySelector('.sr-only')?.textContent).toBe('Germany');
    expect(tag?.getAttribute('title')).toBe('Germany');
  });

  it('R2 hides the visible code from screen readers and exposes the full name as sr-only text', () => {
    act(() => root.render(<CountryTag code="IN" label="India" />));

    const tag = host.querySelector<HTMLElement>('[title="India"]');
    expect(tag?.hasAttribute('aria-label')).toBe(false);
    expect(tag?.querySelector('[aria-hidden="true"]')?.textContent).toBe('IN');
    const fullName = tag?.querySelector('.sr-only');
    expect(fullName?.textContent).toBe('India');
    expect(fullName?.closest('[aria-hidden="true"]')).toBeNull();
  });

  it('declares semantic background, text and border tokens on the tag without inline color overrides', () => {
    act(() => root.render(<CountryTag code="IN" label="India" />));

    const tag = host.querySelector<HTMLElement>('[title="India"]');
    // This unit contract checks declared theme tokens at the tag, not computed
    // light/dark colors (the unit runner does not compile the Tailwind sheet).
    const colorTokens = Array.from(tag?.classList ?? []).filter(token =>
      /^(?:bg-|text-(?!xs$|sm$|base$|lg$)|border-)/.test(token));
    expect(colorTokens.sort()).toEqual(['bg-muted', 'border-border', 'text-muted-foreground']);
    expect(tag?.getAttribute('style')).toBeNull();
  });
});
