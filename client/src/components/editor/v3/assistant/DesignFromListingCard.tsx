import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';
import { ResultCard } from './ResultCard';
import { useAiLabelPolicy } from '../AiImageLabel';
import './v3-design-from-listing.css';
import { propertiesApi } from '../../../../lib/listingApi';
import { useCanvasStore } from '../../../../hooks/useCanvasStore';
import { useV3ListingStore, v3ListingActions } from '../../../../hooks/useV3ListingWorkflow';
import { discardPreview, pickVariant, startPreview, useV3DesignPreview } from '../../../../hooks/useV3DesignPreview';
import { invalidateCredits } from '../../../../hooks/useAssistantQuota';
import { canvasShape, deriveOrientationFromCanvas, scheduleFitCanvasZoomToViewport } from '../../../../lib/canvasState';
import type { ListingRecord, SavedProperty } from '@shared/listingWorkflow';
import type { GenerateFromChatInput, ResultVariation } from '../../../../lib/api';
import type { ResolvedResult } from './resolvers';
import {
  ACKNOWLEDGEMENT_LINE, AI_DESIGN_COST_LABEL, DEFAULT_ANSWERS, FAILED_RUN_MESSAGE, HOME_TYPE_OPTIONS, OUT_OF_CREDITS_MESSAGE,
  PHOTO_FIRST_MESSAGE, SAVE_LISTING_FIRST_MESSAGE, STYLE_OPTIONS, VIEW_OPTIONS, addToListingLabel, buildIllustrativeRequest,
  durableListingPhoto, initialAnswers, leftOutMessage, listingPrompt, resolveDesignFromListing, runAiDesign, unlistedNoteFeatures,
  unlistedNoteMessage, uploadListingPhoto, usesFloor, type Answers, type RunOutcome,
} from './resolvers/designFromListing';

type Step =
  | { name: 'loading' }
  | { name: 'no-property' }
  | { name: 'choice' }
  | { name: 'questions' }
  | { name: 'running' }
  | { name: 'result'; resolved: Extract<ResolvedResult, { status: 'ready' }>; leftOut: string[] }
  | { name: 'out-of-credits' }
  | { name: 'failed' };

export interface DesignFromListingCardProps {
  /** The saved Property applied to this design; absent when the listing was never saved. */
  propertyId?: string;
  onClose: () => void;
  /** Opens the Listing panel (photo upload, or saving the listing). */
  onOpenListing: () => void;
  /** Test seam: the run (generation, status follow, variations). */
  run?: (input: GenerateFromChatInput, cancelled: () => boolean) => Promise<RunOutcome>;
  /** Test seam: the listing photo upload for the real-photo path. */
  uploadPhoto?: (src: string) => Promise<string>;
}

/**
 * US-EDIT-068 (ADR-007 §3) — photo first; only if the agent chooses, three quick questions and an illustrative image.
 * Nothing is generated until the agent picks Generate; pressing it is the acknowledgement. Results preview through
 * ResultCard, carry the "Illustrative image — not the actual property" label, and Keep is one undo step.
 */
export function DesignFromListingCard({ propertyId, onClose, onOpenListing, run, uploadPhoto }: DesignFromListingCardProps) {
  const [step, setStep] = useState<Step>({ name: 'loading' });
  const [property, setProperty] = useState<SavedProperty | null>(null);
  const [answers, setAnswers] = useState<Answers>(DEFAULT_ANSWERS);
  const [note, setNote] = useState('');
  const [adding, setAdding] = useState<string | null>(null);
  const [addError, setAddError] = useState<string | null>(null);
  const alive = useRef(true);
  const queryClient = useQueryClient();
  const preview = useV3DesignPreview();
  const generatedAllowed = useAiLabelPolicy(state => state.generatedPropertyImage);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const canvas = () => {
    const { canvasWidth, canvasHeight } = useCanvasStore.getState();
    const shape = canvasShape(canvasWidth, canvasHeight);
    return { orientation: deriveOrientationFromCanvas(canvasWidth, canvasHeight), ...(shape ? { shape } : {}) };
  };
  const follow = async (input: GenerateFromChatInput) => {
    setStep({ name: 'running' });
    const outcome = await (run ?? ((i, cancelled) => runAiDesign(i, { cancelled })))(input, () => !alive.current);
    if (!alive.current) return;
    invalidateCredits(queryClient);
    if (outcome.status === 'out-of-credits') { setStep({ name: 'out-of-credits' }); return; }
    if (outcome.status === 'failed') { setStep({ name: 'failed' }); return; }
    showResult(outcome.variations);
  };
  const showResult = (variations: ResultVariation[]) => {
    const resolved = resolveDesignFromListing(variations);
    if (resolved.status !== 'ready' || !startPreview(resolved.candidates).started) { setStep({ name: 'failed' }); return; }
    const leftOut = Array.from(new Set(variations.flatMap(v => v.leftOutFeatures ?? [])));
    setStep({ name: 'result', resolved, leftOut });
  };

  // AC1/AC2 — load the saved Property; with a durable photo, run the real-photo path straight away (no card).
  useEffect(() => {
    let current = true;
    if (!propertyId) { setStep({ name: 'no-property' }); return; }
    void propertiesApi.get(propertyId).then(async saved => {
      if (!current || !alive.current) return;
      setProperty(saved);
      setAnswers(initialAnswers(saved.record));
      const photo = durableListingPhoto(saved.record);
      if (!photo) { setStep({ name: 'choice' }); return; }
      setStep({ name: 'running' });
      try {
        const photoReference = await (uploadPhoto ?? (src => uploadListingPhoto(src)))(photo);
        if (!current || !alive.current) return;
        await follow({ prompt: listingPrompt(saved.record), quality: 'standard', ...canvas(), photoReference, homeType: saved.record.property.type || undefined,
          headline: saved.record.property.headline || undefined });
      } catch { if (current && alive.current) setStep({ name: 'failed' }); }
    }, () => { if (current && alive.current) setStep({ name: 'no-property' }); });
    return () => { current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propertyId]);

  const listingFeatures = property?.record.property.features ?? [];
  const unlisted = unlistedNoteFeatures(note, listingFeatures);

  /** AC3/AC5 — saves the feature to the Property, then it shows as a (chosen) chip. */
  const addToListing = async (feature: string) => {
    if (!property || adding) return;
    setAdding(feature); setAddError(null);
    try {
      const latest = await propertiesApi.get(property.id);
      const record: ListingRecord = { ...latest.record, property: { ...latest.record.property, features: [...latest.record.property.features, feature] } };
      const saved = await propertiesApi.save(record, { id: latest.id, expectedVersion: latest.version });
      if (!alive.current) return;
      setProperty(saved);
      setAnswers(current => ({ ...current, features: [...current.features, feature] }));
      const snapshot = useV3ListingStore.getState().snapshot;
      if (snapshot.selectedListingId === saved.id) {
        v3ListingActions.setPending({ ...snapshot.pending, property: { ...snapshot.pending.property, features: saved.record.property.features } });
        v3ListingActions.setSelectedListingIdentity(saved.id, saved.version);
      }
    } catch { if (alive.current) setAddError('Could not update your listing. Try again from the Listing panel.'); }
    finally { if (alive.current) setAdding(null); }
  };

  const generate = () => {
    if (!property) return;
    void follow({ prompt: 'Design from my listing', quality: 'standard', ...canvas(),
      illustrativeProperty: buildIllustrativeRequest(property.id, answers, note) });
  };
  const close = () => { if (step.name === 'result') discardPreview(); onClose(); };
  const set = (patch: Partial<Answers>) => setAnswers(current => ({ ...current, ...patch }));
  const chip = (pressed: boolean, label: string, onClick: () => void) =>
    <button type="button" key={label} aria-pressed={pressed} className={pressed ? 'v3-dfl-chip v3-dfl-chip-on' : 'v3-dfl-chip'} onClick={onClick}>{label}</button>;

  const body = (() => {
    switch (step.name) {
      case 'loading': return <p role="status">Checking your listing…</p>;
      case 'no-property': return <div className="v3-assistant-question">
        <p>{SAVE_LISTING_FIRST_MESSAGE}</p>
        <div className="v3-assistant-chips"><button type="button" onClick={onOpenListing}>Open Listing</button></div>
      </div>;
      case 'choice': return <div className="v3-assistant-question">
        <p>{PHOTO_FIRST_MESSAGE}</p>
        <div className="v3-assistant-chips">
          <button type="button" onClick={onOpenListing}>Upload photo</button>
          {/* US-EDIT-069 — hidden where the market turns generated property images off (the server refuses them too). */}
          {generatedAllowed && <button type="button" onClick={() => setStep({ name: 'questions' })}>Generate an image instead</button>}
        </div>
        {!generatedAllowed && <p className="v3-dfl-hint">Generated property images aren't available in your market. Add a listing photo to continue.</p>}
      </div>;
      case 'questions': return <form className="v3-dfl-questions" aria-label="Describe the home" onSubmit={event => { event.preventDefault(); generate(); }}>
        <fieldset><legend>What should buyers see?</legend>
          <div className="v3-assistant-chips">{VIEW_OPTIONS.map(([value, label]) => chip(answers.view === value, label, () => set({ view: value })))}</div>
        </fieldset>
        <fieldset><legend>What does the home look like?</legend>
          <div className="v3-assistant-chips" role="group" aria-label="Home type">{HOME_TYPE_OPTIONS.map(([value, label]) => chip(answers.homeType === value, label, () => set({ homeType: value })))}</div>
          <div className="v3-assistant-chips" role="group" aria-label="Style">{STYLE_OPTIONS.map(([value, label]) => chip(answers.style === value, label, () => set({ style: value })))}</div>
          {usesFloor(answers.homeType)
            ? <label>Floor <select aria-label="Floor" value={answers.floor ?? ''} onChange={event => set({ floor: event.target.value === '' ? undefined : Number(event.target.value) })}>
                <option value="">Not set</option><option value="0">Ground</option><option value="2">Low (1–3)</option><option value="7">Middle (4–10)</option><option value="15">High (11+)</option>
              </select></label>
            : <label>Storeys <select aria-label="Storeys" value={answers.storeys ?? ''} onChange={event => set({ storeys: event.target.value === '' ? undefined : Number(event.target.value) })}>
                <option value="">Not set</option>{[1, 2, 3, 4].map(n => <option key={n} value={n}>{n}</option>)}
              </select></label>}
        </fieldset>
        <fieldset><legend>What should stand out?</legend>
          {listingFeatures.length > 0
            ? <div className="v3-assistant-chips" role="group" aria-label="Listing features">{listingFeatures.map(feature => chip(answers.features.includes(feature), feature,
                () => set({ features: answers.features.includes(feature) ? answers.features.filter(f => f !== feature) : [...answers.features, feature] })))}</div>
            : <p className="v3-dfl-hint">Your listing has no features yet.</p>}
          <label className="v3-dfl-note">Mood and look (optional)
            <textarea aria-label="Mood and look" maxLength={300} rows={2} value={note} placeholder="Evening light, warm and calm" onChange={event => setNote(event.target.value)} /></label>
          {unlisted.map(feature => <p key={feature} className="v3-dfl-unlisted" role="note">{unlistedNoteMessage(feature)}{' '}
            <button type="button" disabled={!!adding} onClick={() => void addToListing(feature)}>{adding === feature ? 'Adding…' : addToListingLabel(feature)}</button></p>)}
          {addError && <p role="alert" className="v3-assistant-error">{addError}</p>}
        </fieldset>
        <p className="v3-dfl-ack">{ACKNOWLEDGEMENT_LINE}</p>
        <div className="v3-dfl-actions">
          <button type="submit" className="v3-result-keep">Generate · {AI_DESIGN_COST_LABEL}</button>
          <button type="button" onClick={() => { setAnswers(DEFAULT_ANSWERS); setNote(''); }}>Skip</button>
        </div>
      </form>;
      case 'running': return <p role="status" aria-live="polite">Making 3 designs from your listing…</p>;
      case 'out-of-credits': return <div className="v3-assistant-error" role="alert"><p>{OUT_OF_CREDITS_MESSAGE} · <Link href="/pricing">See plans</Link></p></div>;
      case 'failed': return <div className="v3-assistant-error" role="alert"><p>{FAILED_RUN_MESSAGE}</p></div>;
      case 'result': {
        const { resolved, leftOut } = step;
        return <>
          <ResultCard title={resolved.title} variants={resolved.variants} activeIndex={preview.variantIndex} changed={resolved.changed}
            notTouched={resolved.notTouched} costLabel={resolved.costLabel} steps={[]} stale={preview.stale} error={preview.error}
            skipped={preview.skipped} onPick={pickVariant} onKeep={() => resolved.onKeep?.() ?? { kept: false, skipped: [] }}
            onDiscard={() => { discardPreview(); onClose(); }} onRetry={() => setStep({ name: 'questions' })}
            onLocate={() => scheduleFitCanvasZoomToViewport()} />
          {leftOut.length > 0 && <p className="v3-assistant-reply" role="note">{leftOutMessage(leftOut)}{' '}
            {leftOut.map(feature => <button type="button" key={feature} disabled={!!adding || listingFeatures.some(f => f.toLowerCase() === feature)} onClick={() => void addToListing(feature)}>{addToListingLabel(feature)}</button>)}</p>}
          {addError && <p role="alert" className="v3-assistant-error">{addError}</p>}
        </>;
      }
    }
  })();

  return <section className="v3-dfl" aria-label="Design from my listing">
    <div className="v3-dfl-head"><h3>Design from my listing</h3><button type="button" aria-label="Close Design from my listing" onClick={close}>×</button></div>
    {body}
  </section>;
}
