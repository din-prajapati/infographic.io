// US-EDIT-023 contract (written before implementation). Required API: hooks/useV3Assistant.ts
//   useV3Assistant: zustand store, state {open:boolean, draft:string, conversations:{id:string,title:string}[] (newest first), activeId:string|null}
//   openAssistant(opts?:{draft?:string}) ; closeAssistant() ; toggleAssistant()
//   startConversation(title:string): string  -> adds at FRONT, makes active, returns id
//   selectConversation(id) ; newConversation() -> activeId=null (home state), conversations kept
//   resetAssistantSession() -> everything back to initial
import { beforeEach, describe, expect, it } from 'vitest';
import { useV3Assistant, openAssistant, closeAssistant, toggleAssistant, startConversation, selectConversation, newConversation, resetAssistantSession } from '../useV3Assistant';

beforeEach(() => resetAssistantSession());
const s = () => useV3Assistant.getState();

describe('US-EDIT-023 useV3Assistant', () => {
  it('starts closed, empty draft, no conversations', () => {
    expect(s()).toMatchObject({ open: false, draft: '', conversations: [], activeId: null });
  });
  it('AC1 open / close / toggle', () => {
    openAssistant(); expect(s().open).toBe(true);
    closeAssistant(); expect(s().open).toBe(false);
    toggleAssistant(); expect(s().open).toBe(true);
    toggleAssistant(); expect(s().open).toBe(false);
  });
  it('openAssistant({draft}) opens and sets the draft; without draft keeps the existing one', () => {
    openAssistant({ draft: 'Make it Open house' });
    expect(s()).toMatchObject({ open: true, draft: 'Make it Open house' });
    closeAssistant();
    openAssistant();
    expect(s().draft).toBe('Make it Open house');
  });
  it('AC6 closing the panel never discards the draft or conversations', () => {
    openAssistant({ draft: 'keep me' }); startConversation('First');
    closeAssistant();
    expect(s().draft).toBe('keep me');
    expect(s().conversations).toHaveLength(1);
  });
  it('AC7 History lists conversations newest first and activates the newest', () => {
    const a = startConversation('First'); const b = startConversation('Second');
    expect(a).not.toBe(b);
    expect(s().conversations.map(c => c.id)).toEqual([b, a]);
    expect(s().conversations.map(c => c.title)).toEqual(['Second', 'First']);
    expect(s().activeId).toBe(b);
  });
  it('AC7 selectConversation restores an older thread; unknown id is ignored', () => {
    const a = startConversation('First'); startConversation('Second');
    selectConversation(a);
    expect(s().activeId).toBe(a);
    selectConversation('nope');
    expect(s().activeId).toBe(a);
    expect(s().conversations).toHaveLength(2);
  });
  it('AC3/AC7 New conversation returns to home (activeId null) and keeps history', () => {
    startConversation('First');
    newConversation();
    expect(s().activeId).toBeNull();
    expect(s().conversations).toHaveLength(1);
  });
});
