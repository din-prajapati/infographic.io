import { MARKETS, type MarketId } from '@shared/locale';

/** Resolve only the market label token; saved literal formats stay verbatim. */
export function resolveSlotFormat(format: string | undefined, market?: MarketId | null): string | undefined {
  if (!format?.includes('{label}')) return format;
  const label = market ? MARKETS[market].compliance.idLabel : '';
  return label ? format.split('{label}').join(label) : '';
}

/**
 * US-EDIT-019 AC2 — render a value through an element's `slotFormat`, per
 * line. No format: the value as is. An empty value writes empty, so a cleared
 * field never leaves a dangling label like `RERA `.
 */
export function applySlotFormat(format: string | undefined, value: string, market?: MarketId | null): string {
  const resolvedFormat = resolveSlotFormat(format, market);
  if (format?.includes('{label}') && resolvedFormat === '') return '';
  if (!resolvedFormat || !resolvedFormat.includes('{}') || value === '') return value;
  return value.split('\n').map((line) => resolvedFormat.replace('{}', line)).join('\n');
}

/**
 * US-EDIT-019 AC3/AC4 — the bare value from text rendered through `slotFormat`.
 * A line that no longer matches the format (the user rewrote the label on the
 * canvas) is kept as typed.
 */
export function stripSlotFormat(format: string | undefined, content: string, market?: MarketId | null): string {
  const resolvedFormat = resolveSlotFormat(format, market);
  if (!resolvedFormat || !resolvedFormat.includes('{}')) return content;
  const [before, after] = resolvedFormat.split('{}');
  const esc = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`^${esc(before)}(.*)${esc(after)}$`);
  return content
    .split('\n')
    .map((line) => line.match(re)?.[1] ?? line)
    .join('\n');
}

