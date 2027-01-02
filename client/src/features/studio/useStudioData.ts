import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { MarketId } from '@shared/locale';
import { initialTemplateMarket } from '@/components/pages/TemplatesPage';
import { canvasTemplatesApi } from '@/lib/api';
import { assistantConversationsApi } from '@/lib/assistantApi';
import { hasTemplateLayout } from '@/lib/v3EditorUrl';
import { isAdaptable, type StudioTemplate } from './kinds';

export const studioChatsKey = (owner: string) => ['studio', owner, 'chats'] as const;

export function useStudioTemplates(owner: string): { templates: StudioTemplate[]; market: MarketId | null; loading: boolean; failed: boolean; retry: () => void } {
  const market = useMemo(() => initialTemplateMarket(owner), [owner]);
  // The gallery's own query keys, so Templates and Studio share one download.
  const curated = useQuery({ queryKey: ['/api/v1/canvas-templates', 'admin_curated', owner, market ?? 'none'], queryFn: () => canvasTemplatesApi.getAdminCurated(market), retry: 1 });
  const mine = useQuery({ queryKey: ['/api/v1/canvas-templates', 'my'], queryFn: () => canvasTemplatesApi.getAll() });
  const templates = useMemo(() => [
    ...(curated.data ?? []).map(template => ({ ...template, source: 'curated' as const })),
    ...(mine.data ?? []).map(template => ({ ...template, source: 'mine' as const })),
  ].filter(template => hasTemplateLayout(template.canvasData) && isAdaptable(template as StudioTemplate)) as StudioTemplate[], [curated.data, mine.data]);
  return { templates, market, loading: curated.isLoading, failed: curated.isError && !templates.length, retry: () => { void curated.refetch(); void mine.refetch(); } };
}

export const useSavedChats = (owner: string) => useQuery({ queryKey: studioChatsKey(owner), queryFn: () => assistantConversationsApi.listStudio() });
