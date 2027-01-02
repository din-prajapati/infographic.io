import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyListing } from '@shared/listingWorkflow';
import { PREMIUM_CANVAS_TEMPLATES } from '../../../../../api/scripts/data/premium-templates.data';
import { groupChats, turnMessages, turnsFrom } from '../chats';
import type { StudioTemplate } from '../kinds';

const api = vi.hoisted(() => ({ property: vi.fn(), save: vi.fn(), design: vi.fn(), template: vi.fn(), create: vi.fn(), append: vi.fn(), draw: vi.fn() }));
vi.mock('@/lib/listingApi', () => ({ propertiesApi: { get: api.property } }));
vi.mock('@/lib/api', () => ({ designsApi: { save: api.save, getOne: api.design }, canvasTemplatesApi: { getOne: api.template } }));
vi.mock('@/lib/assistantApi', () => ({ assistantConversationsApi: { create: api.create, append: api.append } }));
vi.mock('../previews', () => ({ drawDocument: api.draw, drawThumbnail: api.draw }));
const { save, setStudioOwner, startStudioRun, stopStudioRun, useStudioChats } = await import('../studioRun');

const templates = PREMIUM_CANVAS_TEMPLATES.map(template => ({ ...template, source: 'curated' }) as unknown as StudioTemplate);
const flyer = templates.find(template => template.id === 'premium-open-house-flyer')!;
const square = templates.find(template => template.id === 'premium-square-listing')!;
const record = createEmptyListing();
Object.assign(record.property, { name: 'Palm Grove Villa', address: 'Bopal', amount: '28500000', features: ['Garden', 'Pool'] });
Object.assign(record.agent, { name: 'Asha Rao', phone: '+91 98765 43210' });
record.photos = [{ id: 'p1', name: '', src: 'https://cdn.example.test/villa.jpg' }];
const request = { listingId: 'listing-1', listingName: 'Palm Grove Villa' };
const withTemplate = (template: StudioTemplate) => ({ ...request, templateId: template.id, templateName: template.name, templateSource: 'curated' as const });
const chat = (id: string) => useStudioChats.getState().chats[id];
const settled = (id: string) => vi.waitFor(() => { const last = chat(id).turns.at(-1)!; if (last.status === 'running') throw new Error('running'); return last; }, { timeout: 8000, interval: 5 });
const said = (id: string) => chat(id).turns.at(-1)!.blocks.filter(block => block.type === 'say').map(block => (block as { text: string }).text).join(' ');
const today = new Date(2027, 0, 1);

beforeEach(() => {
  vi.resetAllMocks();
  setStudioOwner(null); setStudioOwner('user-1');
  api.property.mockResolvedValue({ id: 'listing-1', version: 3, record });
  let count = 0;
  api.save.mockImplementation(async (design: object) => ({ ...design, id: `c${String(++count).padStart(24, '0')}` }));
  api.draw.mockResolvedValue('data:image/png;base64,AAAA');
});

describe('a Studio request', () => {
  it('runs real steps, saves one design from the template, and saves the chat without pictures', async () => {
    const id = startStudioRun({ text: 'An open house flyer for Palm Grove Villa, Sunday 4 to 6 PM', request: withTemplate(flyer), template: flyer, templates }, { today });
    const turn = await settled(id);
    expect(turn.status).toBe('done');
    expect(turn.blocks.filter(block => block.type === 'step').map(block => (block as { text: string }).text)).toEqual(['Read your listing', 'Created the open house flyer from the template', 'Removed the empty boxes and enlarged the photo', 'Saved it to your designs']);
    expect(api.save).toHaveBeenCalledTimes(1);
    expect(api.save.mock.calls[0][0]).toMatchObject({ id: '', name: 'Palm Grove Villa open house flyer', type: 'design', sourceTemplateId: flyer.id, thumbnail: 'data:image/png;base64,AAAA', canvasData: { v3Listing: { appliedListingId: 'listing-1' } } });
    expect(chat(id).title).toBe('Open house flyer, Sunday 4 to 6 PM · Palm Grove Villa');
    expect(said(id)).toContain('RERA number');
    await vi.waitFor(() => expect(api.append).toHaveBeenCalledTimes(2));
    expect(api.create).toHaveBeenCalledWith({ id, surface: 'studio', title: 'Open house flyer, Sunday 4 to 6 PM · Palm Grove Villa' });
    expect(api.append.mock.calls.map(call => call[1].role)).toEqual(['user', 'assistant']);
    expect(JSON.stringify(api.append.mock.calls)).not.toContain('base64');
  });

  it('picks the closest template when none is chosen, and remembers it for the next request', async () => {
    const id = startStudioRun({ text: 'An open house flyer for Palm Grove Villa', request, template: null, templates }, { today });
    const turn = await settled(id);
    expect(said(id)).toContain('You didn’t choose a template');
    expect(said(id)).toContain('you didn’t give a day or time');
    expect(turn.request.templateId).toBe(flyer.id);
  });

  it('a follow-up that changes nothing Studio can change makes no second design', async () => {
    const first = { text: 'A listing post for Palm Grove Villa', request: withTemplate(square), template: square, templates };
    const id = startStudioRun(first, { today });
    await settled(id);
    startStudioRun({ ...first, text: 'Make the headline gold' }, { chatId: id, today });
    await settled(id);
    expect(chat(id).turns).toHaveLength(2);
    expect(api.save).toHaveBeenCalledTimes(1);
    expect(said(id)).toContain('open the design and ask the Assistant there');
  });

  it('a follow-up with another template makes a second design and keeps the open house time', async () => {
    const id = startStudioRun({ text: 'Open house, Sunday 4 to 6 PM', request: withTemplate(square), template: square, templates }, { today });
    await settled(id);
    expect(said(id)).toContain('has no place for the open house time');
    startStudioRun({ text: 'Use this one', request: withTemplate(flyer), template: flyer, templates }, { chatId: id, today });
    await settled(id);
    expect(api.save).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(api.save.mock.calls[1][0].canvasData)).toContain('SUNDAY\\n4 – 6 PM');
  });

  it('Stop before saving makes no design', async () => {
    let release = () => {};
    api.property.mockImplementation(() => new Promise(resolve => { release = () => resolve({ id: 'listing-1', version: 1, record }); }));
    const id = startStudioRun({ text: 'A post', request: withTemplate(square), template: square, templates }, { today });
    await vi.waitFor(() => expect(api.property).toHaveBeenCalled());
    stopStudioRun(id); release();
    expect((await settled(id)).status).toBe('stopped');
    expect(api.save).not.toHaveBeenCalled();
    expect(said(id)).toContain('Stopped. No design was made.');
  });

  it('a failed step says so, is not saved as a chat, and Try again replaces it', async () => {
    api.save.mockRejectedValueOnce(new Error('Design limit reached.'));
    const input = { text: 'A post', request: withTemplate(square), template: square, templates };
    const id = startStudioRun(input, { today });
    const failed = await settled(id);
    expect(failed.status).toBe('failed');
    expect(failed.blocks.at(-2)).toMatchObject({ type: 'step', state: 'failed' });
    expect(said(id)).toContain('Design limit reached.');
    await save(id);
    expect(api.append).not.toHaveBeenCalled();
    startStudioRun(input, { chatId: id, replaceTurn: failed.id, today });
    expect((await settled(id)).status).toBe('done');
    expect(chat(id).turns).toHaveLength(1);
  });

  it('a chat that could not be saved is marked and can be saved again once', async () => {
    api.append.mockRejectedValueOnce(new Error('offline'));
    const id = startStudioRun({ text: 'A post', request: withTemplate(square), template: square, templates }, { today });
    await settled(id);
    await vi.waitFor(() => expect(chat(id).unsaved).toBe(true));
    await save(id); await save(id);
    expect(chat(id).unsaved).toBe(false);
    expect(api.append).toHaveBeenCalledTimes(3);
  });

  it('one person’s chats are gone when another signs in', async () => {
    const id = startStudioRun({ text: 'A post', request: withTemplate(square), template: square, templates }, { today });
    setStudioOwner('user-2');
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(chat(id)).toBeUndefined();
    expect(api.save).not.toHaveBeenCalled();
    expect(api.create).not.toHaveBeenCalled();
  });
});

describe('saved chats', () => {
  it('come back as they were, and unreadable parts are skipped', () => {
    const turn = { id: 'turn-00001', text: 'A post', request, status: 'done' as const, blocks: [{ type: 'say' as const, text: 'Hello' }, { type: 'step' as const, text: 'Read', state: 'done' as const, ms: 12, details: ['x'] }, { type: 'design' as const, designId: 'd1', name: 'Post' }] };
    const messages = turnMessages(turn, null).map(message => ({ ...message, createdAt: '', meta: null, request: null }));
    expect(turnsFrom({ messages } as never)).toEqual([turn]);
    (messages[1].parts[0] as unknown as { blocks: unknown }).blocks = [{ type: 'other' }, null, { type: 'say', text: 'Hello' }];
    expect(turnsFrom({ messages } as never)[0].blocks).toEqual([{ type: 'say', text: 'Hello' }]);
    expect(turnsFrom({ messages: [{ id: 'x', parentId: null, role: 'user', parts: [] }] } as never)).toEqual([]);
  });
  it('group by day and month, newest first, and search by title', () => {
    const now = new Date(2027, 0, 20, 12);
    const chats = [{ id: 'a', title: 'Palm Grove flyer', updatedAt: new Date(2027, 0, 20, 9).getTime() }, { id: 'b', title: 'Lakeview story', updatedAt: new Date(2027, 0, 3).getTime() }, { id: 'c', title: 'Palm Grove post', updatedAt: new Date(2026, 11, 3).getTime() }];
    expect(groupChats(chats, '', now).map(group => [group.title, group.items.map(item => item.id)])).toEqual([['Today', ['a']], ['This month', ['b']], ['Older', ['c']]]);
    expect(groupChats(chats, ' palm ', now).flatMap(group => group.items.map(item => item.id))).toEqual(['a', 'c']);
    expect(groupChats(chats, 'zzz', now)).toEqual([]);
  });
});
