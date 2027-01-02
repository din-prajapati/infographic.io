import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Building2, Check } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { designsApi } from '@/lib/api';
import type { DesignMetadata } from '@/lib/storage';
import { usePropertyLibrary, useProperty, type SavedPropertySummary } from '../listings/listingsApi';
import { summaryPrice } from '../listings/listingFormat';

export type StudioPicker = 'listing' | 'photo' | 'design';

function Shell({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}><DialogContent className="studio-picker" aria-describedby={undefined}><DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>{children}</DialogContent></Dialog>;
}
function State({ loading, failed, empty, what, onRetry }: { loading: boolean; failed: boolean; empty: boolean; what: string; onRetry: () => void }) {
  if (loading) return <p role="status">Loading…</p>;
  if (failed) return <p role="alert">Your {what} couldn’t be loaded. <button type="button" className="studio-link" onClick={onRetry}>Try again</button></p>;
  return empty ? <p role="status">No {what} here yet.</p> : null;
}

export function ListingPicker({ currentId, onPick, onClose }: { currentId?: string; onPick: (listing: SavedPropertySummary) => void; onClose: () => void }) {
  const [search, setSearch] = useState('');
  const library = usePropertyLibrary(search.trim());
  const items = library.data?.pages.flatMap(page => page.items) ?? [];
  return (
    <Shell title="Choose a listing" onClose={onClose}>
      <input type="search" className="studio-picker-search" aria-label="Search listings" placeholder="Search listings" value={search} onChange={event => setSearch(event.target.value)} />
      <div className="studio-picker-list">
        <State loading={library.isLoading} failed={library.isError} empty={!items.length} what="listings" onRetry={() => void library.refetch()} />
        {items.map(item => <button key={item.id} type="button" aria-pressed={item.id === currentId} onClick={() => onPick(item)}>{item.coverUrl ? <img src={item.coverUrl} alt="" /> : <span className="studio-chip-blank"><Building2 aria-hidden="true" /></span>}<span><strong>{item.name || 'Untitled listing'}</strong><small>{[item.address, summaryPrice(item)].filter(Boolean).join(' · ')}</small></span>{item.id === currentId && <Check aria-hidden="true" />}</button>)}
        {library.hasNextPage && <button type="button" className="ws-btn" disabled={library.isFetchingNextPage} onClick={() => void library.fetchNextPage()}>Show more</button>}
      </div>
    </Shell>
  );
}

export function PhotoPicker({ listingId, onPick, onClose }: { listingId: string; onPick: (src: string) => void; onClose: () => void }) {
  const property = useProperty(listingId);
  const photos = property.data?.record.photos.filter(photo => photo.src) ?? [];
  return (
    <Shell title="Choose the main photo" onClose={onClose}>
      <State loading={property.isLoading} failed={property.isError} empty={!photos.length} what="photos" onRetry={() => void property.refetch()} />
      <div className="studio-picker-grid">{photos.map((photo, index) => <button key={photo.id} type="button" aria-label={`Use photo ${index + 1}${photo.name ? `, ${photo.name}` : ''}`} onClick={() => onPick(photo.src)}><img src={photo.src} alt="" /></button>)}</div>
    </Shell>
  );
}

export function DesignPicker({ onPick, onClose }: { onPick: (design: DesignMetadata) => void; onClose: () => void }) {
  const designs = useQuery({ queryKey: ['studio', 'past-designs'], queryFn: () => designsApi.getAll(), staleTime: 0 });
  return (
    <Shell title="Start from a past design" onClose={onClose}>
      <State loading={designs.isLoading} failed={designs.isError} empty={!designs.data?.length} what="designs" onRetry={() => void designs.refetch()} />
      <div className="studio-picker-grid studio-picker-designs">{designs.data?.map(design => <button key={design.id} type="button" onClick={() => onPick(design)}><span className="studio-picker-art">{design.thumbnail && <img src={design.thumbnail} alt="" />}</span><span>{design.name}</span></button>)}</div>
    </Shell>
  );
}
