import type { AssistantActionId, AssistantEvent, AssistantSelectionItem, AssistantSurface } from '@shared/assistant';
import { designIdeasAction } from './design-ideas.action';
import { makeVersionAction } from './make-version.action';
import { rewriteTextAction } from './rewrite-text.action';
import { photoAdjustAction } from './photo-adjust.action';
import { generateBackgroundAction } from './generate-background.action';
import { checkDesignAction } from './check-design.action';

/** Listing facts loaded server-side from Prisma by id — never from the request body. */
export interface AssistantPropertyFacts {
  id: string;
  name: string;
  address: string;
  type: string;
  transaction: string;
  currency: string;
  amount: string | null;
  beds: string;
  baths: string;
  area: string;
  features: string[];
  /** Saved agent contact from the listing record. `license` is the RERA/licence number (US-EDIT-080). */
  agent?: { name: string; phone: string; email: string; license?: string };
  /** US-EDIT-080: the listing's country and rent period, so the check can show the price the way Listing does. */
  country?: string;
  rentalPeriod?: string;
}

/** An @ mention after server resolution (M-EDIT-10). `value` is a listing fact or photo URL from the owned Property. */
export interface ResolvedMention {
  kind: 'element' | 'fact' | 'photo';
  id: string;
  role: 'target' | 'reference';
  label: string;
  value?: string;
  elementType?: string;
}

export interface AssistantContext {
  surface: AssistantSurface;
  property?: AssistantPropertyFacts;
  /** `sourceTemplateId`: the template the owned design was made from (US-EDIT-083 leaves it out of design ideas). */
  design?: { id: string; canvasWidth?: number; canvasHeight?: number; sourceTemplateId?: string };
  selection: AssistantSelectionItem[];
  /** Present only when the request mentioned something that resolved. */
  mentions?: ResolvedMention[];
}

export interface AssistantActionUser {
  id: string;
  organizationId: string | null;
  planTier?: string;
}

export interface AssistantActionInput {
  args: unknown;
  context: AssistantContext;
  user: AssistantActionUser;
  signal: AbortSignal;
}

export type AssistantActionHandler = (input: AssistantActionInput) => AsyncIterable<AssistantEvent>;

/** Each action story replaces its own stub file; this map does not change. */
const handlers: Readonly<Record<AssistantActionId, AssistantActionHandler>> = {
  'design-ideas': designIdeasAction,
  'make-version': makeVersionAction,
  'rewrite-text': rewriteTextAction,
  'photo-adjust': photoAdjustAction,
  'generate-background': generateBackgroundAction,
  'check-design': checkDesignAction,
};

export function getActionHandler(id: string): AssistantActionHandler | undefined {
  return Object.prototype.hasOwnProperty.call(handlers, id) ? handlers[id as AssistantActionId] : undefined;
}
