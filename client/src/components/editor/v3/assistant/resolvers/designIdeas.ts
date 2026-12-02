import type { ResultResolver, ResolvedResult } from './index';
import { loadTemplateById } from '../../../../../lib/storage';
import { createDesignFromTemplate, type ListingCanvasDocument } from '../../../../../lib/v3TemplateWorkflow';
import { useV3ListingStore } from '../../../../../hooks/useV3ListingWorkflow';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { resolveCandidate, useV3DesignPreview } from '../../../../../hooks/useV3DesignPreview';
import { keepCandidate } from '../../../../../lib/v3AssistantApply';

const noTemplates = (): ResolvedResult => ({ status: 'notice', message: 'No usable templates could be loaded.',
  actions: [{ label: 'Pick a template', action: 'pick-template' }] });

export const resolveDesignIdeas: ResultResolver = async data => {
  const snapshot = structuredClone(useV3ListingStore.getState().snapshot);
  if (!snapshot.appliedListingId) return { status: 'notice', message: 'Which listing?',
    actions: [{ label: 'Open Listing', action: 'open-listing' }] };
  const payload = data as { kind?: unknown; templates?: unknown; assumed?: unknown } | null;
  if (payload?.kind !== 'design-ideas' || !Array.isArray(payload.templates)) return noTemplates();
  const loaded = await Promise.all(payload.templates.slice(0, 3).map(async (entry: unknown) => {
    try {
      const template = entry as { id?: unknown; name?: unknown } | null;
      if (typeof template?.id !== 'string' || !template.id || typeof template.name !== 'string' || !template.name.trim()) return null;
      const source = await loadTemplateById(template.id);
      if (!source?.canvasData) return null;
      const document = createDesignFromTemplate(source.canvasData as ListingCanvasDocument,
        snapshot.applied, snapshot.appliedListingId, snapshot.selectedListingVersion);
      const candidate = { kind: 'design' as const, elements: document.elements, backgroundColor: document.backgroundColor };
      if (!resolveCandidate(candidate).document) return null;
      return { template, document, candidate };
    } catch { return null; }
  }));
  const usable = loaded.filter(entry => entry !== null);
  if (!usable.length) return noTemplates();
  const candidates = usable.map(entry => entry.candidate);
  return {
    status: 'ready', title: 'Design ideas from my listing', candidates,
    variants: usable.map(entry => ({ name: entry.template.name as string })),
    changed: ['Layout', 'Colours'], notTouched: ['your listing facts'],
    assumed: typeof payload.assumed === 'string' ? payload.assumed : undefined, costLabel: 'Free',
    onKeep: () => {
      const preview = useV3DesignPreview.getState();
      const chosen = usable[preview.variantIndex];
      // An old card must never keep another result's proposal.
      if (!chosen || JSON.stringify(preview.variants) !== JSON.stringify(candidates)) return { kept: false, skipped: [] };
      const result = keepCandidate();
      if (!result.kept) return result;
      const current = useV3ListingStore.getState().snapshot;
      useV3ListingStore.setState({ snapshot: { ...chosen.document.v3Listing!, pending: current.pending,
        selectedListingId: current.selectedListingId, selectedListingVersion: current.selectedListingVersion }, lastApply: null });
      useCanvasStore.getState().setCanvasOrigin({ templateId: chosen.template.id as string });
      return result;
    },
  };
};
