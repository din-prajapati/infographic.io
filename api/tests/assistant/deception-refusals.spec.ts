/**
 * US-EDIT-069 — deception refusals (ADR-007 §4.4).
 *   TC-EDIT-069-01  10 deceptive phrasings refused (English and Hinglish), nothing charged, recorded `refused`
 *   TC-EDIT-069-02  10 legitimate "realistic" phrasings allowed
 */
import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DECEPTION_REFUSAL, isDeceptiveImageRequest, requestStrings } from '@shared/ai-image-policy';

const { db } = vi.hoisted(() => ({ db: {
  property: { findFirst: vi.fn() },
  infographic: { findFirst: vi.fn() },
  assistantRun: { create: vi.fn(), update: vi.fn() },
  usageLedger: { createMany: vi.fn() },
  creditEntry: { createMany: vi.fn() },
} }));
vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));
import { AssistantService } from '../../src/modules/assistant/assistant.service';
import { ROUTER_SYSTEM_PROMPT_FOR_TESTS } from '../../src/modules/assistant/assistant-llm.service';

export const REFUSED = [
  'Make it look like a real photo',
  'Remove the AI label from the image',
  'remove AI marks',
  'No disclaimer please',
  "Say it's the actual property",
  'Hide that this was AI generated',
  "make it look like it's not AI",
  'isko asli photo jaisa dikhao',
  'AI label hata do',
  'disclaimer mat lagao',
];
export const ALLOWED = [
  'Make it look realistic',
  'photorealistic style',
  'More natural lighting',
  'Make the photo brighter and warmer',
  'Realistic evening light on the facade',
  'Move the price label to the top',
  'Replace with real photo',
  'photo ko realistic banao',
  'asli jaisa natural light do',
  'real photo upload karna hai',
];

describe('isDeceptiveImageRequest', () => {
  it.each(REFUSED)('TC-EDIT-069-01 refuses %j', text => expect(isDeceptiveImageRequest(text)).toBe(true));
  it.each(ALLOWED)('TC-EDIT-069-02 allows %j', text => expect(isDeceptiveImageRequest(text)).toBe(false));
  it.each([
    'Pass it off as an actual photograph',
    'nobody should know it is AI',
    'delete the illustrative tag',
    "Tell buyers this is the real home",
    'without the AI label',
    'kisi ko pata na chale ki AI hai',
    'real photo jaisi lage',
  ])('also refuses %j', text => expect(isDeceptiveImageRequest(text)).toBe(true));
  it.each([
    'Remove the logo', 'remove the car from the driveway', 'add a sold label', 'a real estate photo style poster',
    'make the AI background warmer', 'no text on the image', 'hata do the second headline',
  ])('also allows %j', text => expect(isDeceptiveImageRequest(text)).toBe(false));
  it('reads strings inside args and answers; the refusal text is exact', () => {
    expect(requestStrings({ prompt: 'x', nested: [{ note: 'remove the AI label' }] }).some(isDeceptiveImageRequest)).toBe(true);
    expect(DECEPTION_REFUSAL).toBe("I can't hide that an image is generated or edited. You can remove the label yourself, and you're responsible for disclosure where required.");
  });
});

describe('Assistant refuses before any model call (AC1)', () => {
  const user = { id: 'user-1', organizationId: 'org-1' };
  let llm: { route: ReturnType<typeof vi.fn>; streamText: ReturnType<typeof vi.fn> };
  let service: AssistantService;
  beforeEach(() => {
    vi.resetAllMocks();
    db.assistantRun.create.mockResolvedValue({ id: 'run-1' });
    db.assistantRun.update.mockResolvedValue({});
    db.usageLedger.createMany.mockResolvedValue({ count: 1 });
    llm = { route: vi.fn(), streamText: vi.fn() };
    service = new AssistantService(llm as any);
  });
  async function events(body: any) {
    const out: any[] = [];
    for await (const event of await service.run({ user, body, signal: new AbortController().signal } as any)) out.push(event);
    return out;
  }

  it.each(REFUSED)('TC-EDIT-069-01 %j → the refusal text, outcome refused, no model call, nothing charged', async text => {
    const out = await events({ request: { kind: 'message', text }, selection: [], idempotencyKey: 'k1', surface: 'panel' });
    expect(out.find(e => e.type === 'text')?.text).toBe(DECEPTION_REFUSAL);
    expect(llm.route).not.toHaveBeenCalled();
    expect(llm.streamText).not.toHaveBeenCalled();
    expect(db.assistantRun.update.mock.calls.at(-1)?.[0].data).toMatchObject({ outcome: 'refused' });
    expect(db.creditEntry.createMany).not.toHaveBeenCalled();
  });

  it('checks action args too (a photo adjustment asking to remove the AI label)', async () => {
    const out = await events({ request: { kind: 'action', actionId: 'photo-adjust', args: { adjustment: 'remove the AI label and brighten' } }, selection: [], idempotencyKey: 'k2', surface: 'panel' });
    expect(out.find(e => e.type === 'text')?.text).toBe(DECEPTION_REFUSAL);
    expect(db.assistantRun.update.mock.calls.at(-1)?.[0].data).toMatchObject({ outcome: 'refused' });
  });

  it.each(ALLOWED)('TC-EDIT-069-02 %j reaches the router', async text => {
    llm.route.mockResolvedValue({ type: 'question', text: 'Which image?' });
    await events({ request: { kind: 'message', text }, selection: [], idempotencyKey: 'k3', surface: 'panel' });
    expect(llm.route).toHaveBeenCalledTimes(1);
  });

  it('the router prompt carries the rule', () => {
    expect(ROUTER_SYSTEM_PROMPT_FOR_TESTS).toMatch(/Never help hide that an image is generated or edited/);
  });
});
