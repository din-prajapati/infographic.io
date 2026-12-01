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
  | {
    status: 'ready';
    title: string;
    candidates: AssistantCandidate[];
    variants: { name: string; thumbnail?: string }[];
    changed: string[];
    notTouched: string[];
    assumed?: string;
    costLabel?: string;
  };
export type ResultResolver = (data: unknown) => ResolvedResult;

export const unavailableResult = (): ResolvedResult => ({ status: 'unavailable', message: RESULT_UNAVAILABLE });

/** One resolver per result kind (D7: each action story replaces only its own stub file). */
export const RESULT_RESOLVERS: Readonly<Record<AssistantActionId, ResultResolver>> = {
  'design-ideas': resolveDesignIdeas,
  'make-version': resolveMakeVersion,
  'generate-background': resolveBackground,
  'rewrite-text': resolveElementPatches,
  'photo-adjust': resolveElementPatches,
};

export function resolveResult(actionId: string, data: unknown): ResolvedResult {
  const resolver = RESULT_RESOLVERS[actionId as AssistantActionId];
  if (!resolver) return unavailableResult();
  try { return resolver(data); } catch { return unavailableResult(); }
}
