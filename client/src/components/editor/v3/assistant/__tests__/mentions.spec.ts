// M-EDIT-10 — @ mention helpers.
import { beforeEach, describe, expect, it } from 'vitest';
import { createEmptyListing } from '@shared/listingWorkflow';
import { useCanvasStore } from '../../../../../hooks/useCanvasStore';
import { useV3ListingStore } from '../../../../../hooks/useV3ListingWorkflow';
import { createTextElement } from '../../../../../lib/canvasUtils';
import { createListingSnapshot } from '../../../../../lib/v3ListingWorkflow';
import { insertMention, mentionOptions, mentionQueryAt } from '../mentions';

beforeEach(() => {
  const headline = { ...createTextElement(0, 0, 'Lake View Villa'), id: 'headline', name: 'Headline', zIndex: 2 };
  const body = { ...createTextElement(0, 80, 'Three bedrooms by the lake'), id: 'body', name: '', zIndex: 1 };
  useCanvasStore.setState({ elements: [body, headline], selectedElementIds: [] });
  const record = createEmptyListing();
  record.property.amount = '900000'; record.property.currency = 'USD'; record.agent.name = 'Asha Rao';
  record.photos = [{ id: 'ph1', name: 'Front', src: 'https://cdn.example.test/front.jpg' }];
  useV3ListingStore.setState({ snapshot: createListingSnapshot(record) });
});

describe('mentions', () => {
  it('TC-01 finds the @ token before the caret only', () => {
    expect(mentionQueryAt('make @head', 10)).toEqual({ start: 5, query: 'head' });
    expect(mentionQueryAt('@', 1)).toEqual({ start: 0, query: '' });
    expect(mentionQueryAt('mail me@site', 12)).toBeNull();
    expect(mentionQueryAt('make @head bigger', 17)).toBeNull();
  });

  it('TC-02 inserts the label and puts the caret after it', () => {
    expect(insertMention('make @he bigger', { start: 5, query: 'he' }, 'Headline')).toEqual({ text: 'make @Headline  bigger', caret: 15 });
  });

  it('TC-03 lists elements (top first), facts with values, and photos; filters and skips taken ones', () => {
    const all = mentionOptions('');
    expect(all.map(o => `${o.kind}:${o.label}`)).toEqual(['element:Headline', 'element:Three bedrooms by the lake', 'fact:Price', 'fact:Agent', 'photo:Front']);
    expect(mentionOptions('pri').map(o => o.id)).toEqual(['property.price']);
    expect(mentionOptions('', [{ kind: 'element', id: 'headline', role: 'target', label: 'Headline' }]).some(o => o.id === 'headline')).toBe(false);
  });
});
