// US-EDIT-023 AC5 (PR #100 review) contract.
//   Expected: getAssistantContext().propertyId is the CURRENTLY APPLIED listing (listing store appliedListingId), not the stale URL/handoff id
//   Location: getAssistantContext return value (sent as request body propertyId)
//   Condition: ids.propertyId='A' (handoff) while the listing store has applied listing 'B'
import { beforeEach, describe, expect, it } from 'vitest';
import { getAssistantContext } from '../assistantContext';
import { useV3ListingStore } from '../../../../../hooks/useV3ListingWorkflow';
import { createListingSnapshot } from '../../../../../lib/v3ListingWorkflow';

const apply = (id?: string) => useV3ListingStore.setState({ active: true, snapshot: { ...createListingSnapshot(), ...(id ? { selectedListingId: id, appliedListingId: id } : {}) } });
beforeEach(() => useV3ListingStore.setState({ active: false, snapshot: createListingSnapshot(), lastApply: null }));

describe('US-EDIT-023 AC5 context property', () => {
  it('uses the applied listing B over handoff property A', () => {
    apply('B');
    expect(getAssistantContext({ designId: 'd1', propertyId: 'A' }).propertyId).toBe('B');
  });
  it('negative: with no applied listing it falls back to the handoff property', () => {
    apply();
    expect(getAssistantContext({ designId: 'd1', propertyId: 'A' }).propertyId).toBe('A');
  });
});
