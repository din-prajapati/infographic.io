import React from 'react';
import { Star } from 'lucide-react';
import { SKILL_EFFECT_LABELS, type SkillEffect, type SkillGroup } from '@shared/skills';

export interface SkillEntry {
  id: string;
  name: string;
  description: string;
  group: SkillGroup;
  steps: string[];
  needs: string;
  cost: string;
  /** US-EDIT-058: what running it does to the design, shown on the row and in the detail card. */
  effect: SkillEffect | 'none';
  version: number;
  /** Runnable now; otherwise shown with its note ("Coming soon", "In AI Studio"). */
  available: boolean;
  note?: string;
}
export type SkillsTab = 'all' | 'recent' | 'favourites';
const GROUP_LABELS: Record<SkillGroup, string> = { lifecycle: 'Listing lifecycle', copy: 'Copy & language', quality: 'Design & quality', seasonal: 'Seasonal' };
const GROUP_ORDER: SkillGroup[] = ['lifecycle', 'copy', 'quality', 'seasonal'];

/**
 * The "/" Skills panel (mockup K): built-in skills grouped by job, All / Recent / Favourites, and a detail card
 * for the highlighted skill. Arrow keys move through runnable skills (`entries`); unavailable ones are listed after.
 */
export function SkillsMenu({ entries, unavailable, active, tab, favourites, onTab, onHover, onRun, onFavourite }: {
  entries: SkillEntry[]; unavailable: SkillEntry[]; active: number; tab: SkillsTab; favourites: string[];
  onTab: (tab: SkillsTab) => void; onHover: (index: number) => void; onRun: (entry: SkillEntry) => void; onFavourite: (id: string) => void;
}) {
  const current = entries[active];
  const groups = GROUP_ORDER.map(group => ({ group, items: entries.map((entry, index) => ({ entry, index })).filter(({ entry }) => entry.group === group) }))
    .filter(group => group.items.length > 0);
  return <div className="v3-assistant-skills-panel">
    <div className="v3-assistant-skills-head">
      <strong>Skills</strong><span>Built-in · made for listings</span>
    </div>
    <div className="v3-assistant-skills-tabs" role="tablist" aria-label="Skill lists">
      {(['all', 'recent', 'favourites'] as const).map(name => <button key={name} type="button" role="tab" aria-selected={tab === name}
        onMouseDown={event => event.preventDefault()} onClick={() => onTab(name)}>{name === 'all' ? 'All' : name === 'recent' ? 'Recent' : 'Favourites'}</button>)}
    </div>
    <div className="v3-assistant-mentions v3-assistant-skills" role="listbox" id="v3-assistant-skill-list" aria-label="Skills">
      {entries.length === 0 && <p className="v3-assistant-skills-empty">{tab === 'favourites' ? 'Star a skill to keep it here.' : tab === 'recent' ? 'Skills you use show here.' : 'No skills match.'}</p>}
      {groups.map(({ group, items }) => <div key={group} role="group" aria-label={GROUP_LABELS[group]}>
        <span className="v3-assistant-skills-group" aria-hidden="true">{GROUP_LABELS[group]}</span>
        {items.map(({ entry, index }) => <div key={entry.id} role="option" id={`v3-skill-${index}`} aria-selected={index === active}
          className="v3-assistant-mention-option" onMouseDown={event => event.preventDefault()} onMouseEnter={() => onHover(index)} onClick={() => onRun(entry)}>
          <span className="v3-assistant-mention-text"><strong>/{entry.id}</strong><span>{entry.name} · {entry.description}</span></span>
          {favourites.includes(entry.id) && <Star className="v3-assistant-skill-star" aria-label="Favourite" />}
          <span className={`v3-assistant-skill-effect v3-assistant-skill-effect--${entry.effect}`}>{SKILL_EFFECT_LABELS[entry.effect]}</span>
          <span className={entry.cost === 'Free' ? 'v3-assistant-skill-free' : 'v3-assistant-cost'}>{entry.cost}</span>
        </div>)}
      </div>)}
      {tab === 'all' && unavailable.map(entry => <div key={entry.id} role="option" aria-disabled="true" aria-selected="false" className="v3-assistant-mention-option v3-assistant-skill-soon"
        onMouseDown={event => event.preventDefault()}>
        <span className="v3-assistant-mention-text"><strong>{entry.name}</strong><span>{entry.description}</span></span>
        <span className="v3-assistant-skill-note">{entry.note}</span>
      </div>)}
    </div>
    {current && <div className="v3-assistant-skill-detail" aria-live="polite">
      <div className="v3-assistant-skill-detail-head"><strong>{current.name}</strong>
        <button type="button" aria-pressed={favourites.includes(current.id)} aria-label={favourites.includes(current.id) ? `Remove ${current.name} from favourites` : `Favourite ${current.name}`}
          onMouseDown={event => event.preventDefault()} onClick={() => onFavourite(current.id)}><Star aria-hidden="true" /></button></div>
      <dl>
        <div><dt>Needs</dt><dd>{current.needs}</dd></div>
        <div><dt>Makes</dt><dd>{current.description}</dd></div>
        <div><dt>Result</dt><dd>{SKILL_EFFECT_LABELS[current.effect]}</dd></div>
        <div><dt>Steps</dt><dd>{current.steps.join(' → ')}</dd></div>
        <div><dt>Cost</dt><dd>{current.cost}</dd></div>
      </dl>
      <div className="v3-assistant-skill-use"><button type="button" onMouseDown={event => event.preventDefault()} onClick={() => onRun(current)}>Use skill</button><span>or press Enter</span></div>
    </div>}
  </div>;
}
