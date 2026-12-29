import type { AssistantActionId } from '@shared/assistant';
import type { AssistantCandidate } from '../../../../../hooks/useV3DesignPreview';
import { resolveDesignIdeas } from './designIdeas';
import { resolveMakeVersion } from './makeVersion';
import { resolveBackground } from './background';
import { resolveElementPatches } from './elementPatches';

export const RESULT_UNAVAILABLE = "This isn't available yet";

/** What a result renders as: a ResultCard over previewed candidates, or a plain notice. */
export type ResolvedResult =
  | { status: 'unavailable'; message: string }
  | { status: 'notice'; message: string; actions: { label: string; action: 'open-listing' | 'pick-template' | 'design-ideas' | 'see-plans' }[] }
  | {
    status: 'ready';
    title: string;
    candidates: AssistantCandidate[];
    variants: { name: string; thumbnail?: string; changed?: string[] }[];
    changed: string[];
    notTouched: string[];
    assumed?: string;
    note?: string;
    costLabel?: string;
    commit?: () => { kept: boolean; skipped: string[]; message?: string; stale?: boolean };
    onKeep?: () => { kept: boolean; skipped: string[] };
  };
/** `onProgress` (US-EDIT-051): a resolver that follows a server run reports each step label as it arrives. */
export type ResultResolver = (data: unknown, onProgress?: (step: string) => void) => ResolvedResult | Promise<ResolvedResult>;

export const unavailableResult = (): ResolvedResult => ({ status: 'unavailable', message: RESULT_UNAVAILABLE });

/** One resolver per result kind (D7: each action story replaces only its own stub file). */
export const RESULT_RESOLVERS: Readonly<Record<AssistantActionId, ResultResolver>> = {
  'design-ideas': resolveDesignIdeas,
  'make-version': resolveMakeVersion,
  'generate-background': resolveBackground,
  'rewrite-text': resolveElementPatches,
  'photo-adjust': resolveElementPatches,
  // US-EDIT-081: the design check renders its own answer (DesignCheckPart), never a preview card.
  'check-design': unavailableResult,
};

export function resolveResult(actionId: string, data: unknown, onProgress?: (step: string) => void): ResolvedResult | Promise<ResolvedResult> {
  const resolver = RESULT_RESOLVERS[actionId as AssistantActionId];
  if (!resolver) return unavailableResult();
  try {
    const value = resolver(data, onProgress);
    return value instanceof Promise ? value.catch(unavailableResult) : value;
  } catch { return unavailableResult(); }
}

/** US-EDIT-068 — "Design from my listing" is started by its own card, not by an Assistant run, so it is not keyed here. */
export { resolveDesignFromListing } from './designFromListing';
