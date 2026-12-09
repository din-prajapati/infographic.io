/**
 * AI Chat Icon Bar
 * Attach + chips | Layout toggles | Quality toggles | Utility icons | Send
 */

import { Lightbulb, Paperclip, Monitor, Smartphone, Square, Sparkles, Gem, Crown } from 'lucide-react';
import { Button } from '../ui/button';
import { CategoryChip } from './types';
import { ChipTag } from './ChipTag';
import { AnimatePresence } from 'motion/react';
import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { InfographicOrientation, QualityTier, QUALITY_OPTIONS, QUALITY_ACCESS_KEY, SHOW_QUALITY_PICKER } from '../../lib/aiGenerationSettings';
import { generationsApi } from '../../lib/api';
import { creditsLabel } from '@shared/credits';

// US-PAY-119: one icon per quality tier; labels come from @shared/quality. No model name is ever shown.
const QUALITY_ICONS: Record<QualityTier, typeof Sparkles> = { standard: Sparkles, hd: Gem, ultra: Crown };

const ORIENTATION_ICONS = {
  landscape: Monitor,
  portrait: Smartphone,
  square: Square,
} as const;

const ORIENTATION_LABELS: Record<InfographicOrientation, string> = {
  landscape: 'Landscape',
  portrait: 'Portrait',
  square: 'Square',
};

interface AIChatIconBarProps {
  onGenerate: () => void;
  canGenerate: boolean;
  isGenerating: boolean;
  selectedChips: CategoryChip[];
  onRemoveChip: (chipId: string) => void;
  onSuggestionsClick: () => void;
  onUploadClick: () => void;
  lightbulbRef?: React.RefObject<HTMLButtonElement>;
  paperclipRef?: React.RefObject<HTMLButtonElement>;
  // Layout + Quality controls, inline in the icon bar
  orientation: InfographicOrientation;
  qualityTier: QualityTier;
  onOrientationChange: (o: InfographicOrientation) => void;
  onQualityTierChange: (q: QualityTier) => void;
  settingsDisabled?: boolean;
}

export function AIChatIconBar({
  onGenerate,
  canGenerate,
  isGenerating,
  selectedChips,
  onRemoveChip,
  onSuggestionsClick,
  onUploadClick,
  lightbulbRef,
  paperclipRef,
  orientation,
  qualityTier,
  onOrientationChange,
  onQualityTierChange,
  settingsDisabled = false,
}: AIChatIconBarProps) {
  const orientations: InfographicOrientation[] = ['landscape', 'portrait', 'square'];
  // US-PAY-128: plan access and trials per tier, only when there is a picker to show.
  const { data: qualityAccess } = useQuery({
    queryKey: QUALITY_ACCESS_KEY,
    queryFn: () => generationsApi.getQualityAccess(),
    enabled: SHOW_QUALITY_PICKER,
    staleTime: 30_000,
  });
  // A picked tier that is (or becomes) locked falls back to Standard, so Generate never sends a refused tier.
  const selectedAccess = qualityAccess?.tiers.find(t => t.tier === qualityTier);
  const selectedLocked = !!selectedAccess && !selectedAccess.allowed && selectedAccess.trialsLeft <= 0;
  useEffect(() => { if (selectedLocked) onQualityTierChange('standard'); }, [selectedLocked, onQualityTierChange]);

  return (
    <div className="flex items-center gap-1.5 mt-3 pt-2 border-t border-border -mx-1 flex-wrap">
      {/* ── Attach + selected chips ── */}
      <Button
        ref={paperclipRef}
        type="button"
        variant="ghost"
        size="icon"
        className="h-8 w-8 shrink-0 hover:bg-muted text-muted-foreground"
        title="Attach file"
        onClick={onUploadClick}
      >
        <Paperclip className="w-4 h-4" />
      </Button>

      {selectedChips.length > 0 && (
        <div className="flex items-center gap-1.5">
          <AnimatePresence>
            {selectedChips.map((chip) => (
              <ChipTag key={chip.id} chip={chip} onRemove={() => onRemoveChip(chip.id)} />
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* ── Divider ── */}
      <div className="w-px h-5 bg-border mx-0.5 shrink-0" />

      {/* ── Layout toggles (each has its own colour) ── */}
      <div className="flex items-center gap-0.5" title="Layout">
        {(
          [
            { id: 'landscape', activeColor: 'bg-blue-500/15 text-blue-600 dark:text-blue-400',   inactiveColor: 'text-blue-400/50 hover:bg-blue-500/10 hover:text-blue-500' },
            { id: 'portrait',  activeColor: 'bg-violet-500/15 text-violet-600 dark:text-violet-400', inactiveColor: 'text-violet-400/50 hover:bg-violet-500/10 hover:text-violet-500' },
            { id: 'square',    activeColor: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400', inactiveColor: 'text-emerald-400/50 hover:bg-emerald-500/10 hover:text-emerald-500' },
          ] as const
        ).map(({ id, activeColor, inactiveColor }) => {
          const Icon = ORIENTATION_ICONS[id];
          const active = orientation === id;
          return (
            <button
              key={id}
              type="button"
              disabled={settingsDisabled}
              title={ORIENTATION_LABELS[id]}
              onClick={() => onOrientationChange(id)}
              className={`h-7 w-7 flex items-center justify-center rounded-md transition-colors ${
                active ? activeColor : inactiveColor
              } ${settingsDisabled ? 'opacity-40 cursor-not-allowed' : ''}`}
            >
              <Icon className="w-3.5 h-3.5" />
            </button>
          );
        })}
      </div>

      {/* ── Quality picker (US-PAY-119) — hidden while only Standard exists ── */}
      {SHOW_QUALITY_PICKER && (
        <div className="flex items-center gap-0.5" role="radiogroup" aria-label="Quality" data-testid="quality-picker">
          {QUALITY_OPTIONS.map(({ id, label, description, credits }) => {
            const Icon = QUALITY_ICONS[id];
            const active = qualityTier === id;
            // US-PAY-128: the server decides access; while it is unknown nothing is locked (the server still refuses).
            const access = qualityAccess?.tiers.find(t => t.tier === id);
            const locked = !!access && !access.allowed && access.trialsLeft <= 0;
            const note = access && !access.allowed
              ? access.trialsLeft > 0 ? `${access.trialsLeft} trial${access.trialsLeft === 1 ? '' : 's'} left` : `${access.fromPlan} plan`
              : null;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={active}
                aria-disabled={locked || undefined}
                disabled={settingsDisabled || locked}
                data-tier={id}
                title={`${label} — ${description} ${creditsLabel(credits)} per design.${note ? ` ${note}.` : ''}`}
                onClick={() => onQualityTierChange(id)}
                className={`h-7 flex items-center gap-1 px-2 rounded-md text-[11px] font-medium transition-colors ${
                  active ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400' : 'text-muted-foreground hover:bg-amber-500/10 hover:text-amber-500'
                } ${settingsDisabled || locked ? 'opacity-40 cursor-not-allowed' : ''}`}
              >
                <Icon className="w-3 h-3" />
                <span data-part="label">{label}</span>
                <span data-part="cost" className="opacity-70">{credits}</span>
                {note && <span data-part="note" className="text-[10px] opacity-80">· {note}</span>}
              </button>
            );
          })}
        </div>
      )}

      {/* ── Spacer ── */}
      <div className="flex-grow" />

      {/* ── Utility icons ── */}
      <div className="flex items-center gap-1">
        <Button
          ref={lightbulbRef}
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8 hover:bg-muted text-muted-foreground"
          title="AI Suggestions"
          onClick={onSuggestionsClick}
        >
          <Lightbulb className="w-4 h-4" />
        </Button>

        {/* Send */}
        <Button
          type="button"
          size="icon"
          className={`h-9 w-9 rounded-full transition-all ${
            canGenerate
              ? 'bg-primary hover:bg-primary/90 text-primary-foreground'
              : 'bg-muted text-muted-foreground/50 cursor-not-allowed'
          }`}
          onClick={onGenerate}
          disabled={!canGenerate || isGenerating}
          title="Generate"
        >
          {isGenerating ? (
            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M8 12L8 4M8 4L5 7M8 4L11 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </Button>
      </div>
    </div>
  );
}
