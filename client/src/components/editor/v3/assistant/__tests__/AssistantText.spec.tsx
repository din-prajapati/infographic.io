// US-EDIT-023 AC9 / TC-10 contract. Required API: components/editor/v3/assistant/AssistantText.tsx
//   export function AssistantText({ text }: { text: string }) -> renders model text as PLAIN TEXT only.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AssistantText } from '../AssistantText';

let node: HTMLDivElement, root: Root;
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
beforeEach(() => { node = document.createElement('div'); document.body.append(node); root = createRoot(node); });
afterEach(() => { act(() => root.unmount()); node.remove(); });
const render = (text: string) => act(() => root.render(<AssistantText text={text} />));

describe('US-EDIT-023 AC9 plain-text rendering', () => {
  // Contract: Expected literal text, zero img/a/script elements | Location: AssistantText DOM | Condition: injected markup + markdown link
  it('TC-10 renders <img onerror> and markdown links literally', () => {
    const text = 'Hi <img src=x onerror=alert(1)> and [x](https://evil) <script>alert(1)</script>';
    render(text);
    expect(node.textContent).toBe(text);
    expect(node.querySelector('img, a, script, iframe')).toBeNull();
    expect(node.innerHTML).not.toMatch(/<img|<a[ >]|<script/i);
  });
  it('does not turn bare URLs, bold or html entities into elements', () => {
    render('**bold** https://evil.example <b>x</b> &lt;i&gt;');
    expect(node.querySelector('a, b, strong, em, i')).toBeNull();
    expect(node.textContent).toBe('**bold** https://evil.example <b>x</b> &lt;i&gt;');
  });
  it('renders empty text without throwing', () => {
    render('');
    expect(node.textContent).toBe('');
  });
});
