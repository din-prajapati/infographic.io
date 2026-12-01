import { useCanvasStore } from '../hooks/useCanvasStore';
import { discardPreview, useV3DesignPreview } from '../hooks/useV3DesignPreview';
export type { AssistantCandidate } from '../hooks/useV3DesignPreview';

export function keepCandidate(): { kept: boolean; skipped: string[] } {
  const preview = useV3DesignPreview.getState();
  const skipped = [...preview.skipped];
  if (!preview.candidate || !preview.document || preview.stale || preview.error) return { kept: false, skipped };
  const document = preview.document;
  // Consume first: subscribers and repeated clicks cannot accept the same result twice.
  discardPreview();
  const store = useCanvasStore.getState();
  store.pushToHistory();
  useCanvasStore.setState(document);
  return { kept: true, skipped };
}
