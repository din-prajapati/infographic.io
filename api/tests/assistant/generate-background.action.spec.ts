import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { db, gen, llmProbe } = vi.hoisted(() => {
  const w = () => vi.fn();
  return {
    db: new Proxy({} as Record<string, any>, {
      get: (t, model: string) => (t[model] ??= { create: w(), update: w(), updateMany: w(), upsert: w(), delete: w(), deleteMany: w(), createMany: w(), findFirst: w(), findUnique: w(), findMany: w(), count: w() }),
    }),
    gen: { generateFromChat: vi.fn(), generate: vi.fn() },
    llmProbe: { streamText: undefined as any },
  };
});
vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));
vi.mock('../../src/modules/infographics/services/generations.service', () => ({
  GenerationsService: class { generateFromChat = gen.generateFromChat; generate = gen.generate; },
}));
vi.mock('../../src/modules/infographics/services/usage-limit.service', () => ({
  UsageLimitService: class { checkLimit = gen.generate; recordUsage = gen.generate; },
}));
vi.mock('../../src/modules/assistant/assistant-llm.service', () => ({
  PROMPT_BUDGET_CHARS: 8000,
  AssistantLlmService: class { streamText(...a: any[]) { return llmProbe.streamText(...a); } route = vi.fn(); },
}));

import { assistantActionArgsSchemas, type AssistantEvent } from '@shared/assistant';
import { generateBackgroundAction } from '../../src/modules/assistant/actions/generate-background.action';

// Args: { instruction?: string, photoReference?: string }   (client passes the listing main photo URL)
// Result data: { kind:'background', prompt: string, names: [string,string,string], photoReference?: string }
const SECRETS = { price: '12000000', priceFmt: '12,000,000', phone: '+91 99999 11111', email: 'agent.secret@example.com', address: '9 Secret Lane', agent: 'Priya Sharma-Verma', name: 'Sea View Villa' };
const context: any = {
  surface: 'panel', selection: [{ id: 'e1', type: 'text', text: `${SECRETS.priceFmt} call ${SECRETS.phone}` }], design: { id: 'd1' },
  property: { id: 'p1', name: SECRETS.name, address: SECRETS.address, type: 'Villa', transaction: 'sale', currency: 'INR', amount: SECRETS.price, beds: '4', baths: '3', area: '2400', features: ['Sea view', 'Pool'], agent: { name: SECRETS.agent, phone: SECRETS.phone, email: SECRETS.email } },
};
const user = { id: 'u1', organizationId: 'org-1' };

async function collect(it: AsyncIterable<AssistantEvent>) { const out: AssistantEvent[] = []; for await (const e of it) out.push(e); return out; }
const run = (args: unknown) => collect(generateBackgroundAction({ args, context, user, signal: new AbortController().signal }));
const data = (l: AssistantEvent[]) => (l.find(e => e.type === 'result') as any)?.data;

beforeEach(() => {
  vi.clearAllMocks();
  llmProbe.streamText = vi.fn(async function* () { yield 'warm golden light over a calm coast'; });
});

describe('generate-background: text-free prompt (AC1, TC-01)', () => {
  // Contract: Expected: result.prompt is a non-empty text-free backdrop prompt using the user's words; Condition: args.instruction
  it('builds a text-free prompt from the user words', async () => {
    const events = await run({ instruction: 'soft pastel sunrise' });
    const d = data(events);
    expect(d.kind).toBe('background');
    expect(d.prompt).toEqual(expect.stringMatching(/soft pastel sunrise/i));
    expect(d.prompt).toEqual(expect.stringMatching(/no (text|words|letters|typography)|text-free|without (any )?text/i));
    expect(events.at(-1)).toEqual({ type: 'done' });
  });

  // Re-scoped 2026-12-02 (orchestrator, Codex review of 051): the existing generation endpoint extracts address + price
  // from its prompt and rejects it without them, so those two now travel (the photoReference keeps the image text-free).
  // Contact facts still never do.
  it.each([['no instruction', {}], ['with instruction', { instruction: 'a Diwali backdrop' }]])('never leaks phone, email or agent name (%s)', async (_n, args) => {
    const p: string = data(await run({ ...args, photoReference: 'https://cdn.example.com/p.jpg' })).prompt;
    for (const v of [SECRETS.phone, SECRETS.email, SECRETS.agent, 'Priya']) {
      expect(p, `prompt must not contain ${v}`).not.toContain(v);
    }
  });

  it('does not feed listing facts to the mood model either', async () => {
    await run({ instruction: 'fresh look' });
    for (const call of llmProbe.streamText.mock.calls) {
      for (const v of [SECRETS.price, SECRETS.phone, SECRETS.email, SECRETS.address, SECRETS.agent]) expect(String(call[0])).not.toContain(v);
    }
  });
});

describe('generate-background: names (AC2)', () => {
  it('returns exactly three distinct non-empty names, defaulting to calm ones including "Warm dusk"', async () => {
    const names: string[] = data(await run({ instruction: 'something fresh' })).names;
    expect(names).toHaveLength(3);
    expect(new Set(names).size).toBe(3);
    names.forEach(n => expect(n.trim().length).toBeGreaterThan(0));
    expect(names).toContain('Warm dusk');
    expect(names.join(' ')).not.toMatch(/diwali|christmas/i);
  });

  it('gives Diwali-themed names for a Diwali request', async () => {
    const names: string[] = data(await run({ instruction: 'a Diwali backdrop' })).names;
    expect(names).toHaveLength(3);
    expect(names.some(n => /diwali|diya|rangoli|lantern|festiv/i.test(n))).toBe(true);
    expect(names).not.toContain('Warm dusk');
  });

  it('gives Christmas-themed names for a Christmas request', async () => {
    const names: string[] = data(await run({ instruction: 'Christmas look please' })).names;
    expect(names).toHaveLength(3);
    expect(names.some(n => /christmas|snow|holiday|pine|winter|festiv/i.test(n))).toBe(true);
    expect(names.join(' ')).not.toMatch(/diwali|diya/i);
  });
});

describe('generate-background: photoReference (AC6, TC-02 server side)', () => {
  // Contract: https URL is echoed; data:, http:, junk are dropped (key absent/undefined) and never reach the prompt
  it('passes through an https photo URL', async () => {
    expect(data(await run({ photoReference: 'https://cdn.example.com/p.jpg' })).photoReference).toBe('https://cdn.example.com/p.jpg');
  });
  it.each([['data:image/png;base64,AAAA'], ['http://cdn.example.com/p.jpg'], ['javascript:alert(1)'], ['']])('drops %s', async ref => {
    const events = await run({ photoReference: ref });
    expect(data(events).kind).toBe('background');
    expect(data(events).photoReference).toBeUndefined();
    expect(data(events).prompt).not.toContain('base64');
  });
  it('still produces a prompt and names without any photo', async () => {
    const d = data(await run({ instruction: 'evening glow' }));
    expect(d.prompt.length).toBeGreaterThan(0);
    expect(d.names).toHaveLength(3);
  });
});

describe('generate-background: no charge, no generation (T1 scope)', () => {
  it('writes nothing, starts no generation, makes no quota call and no network call', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('network forbidden'));
    const events = await run({ instruction: 'a Diwali backdrop', photoReference: 'https://cdn.example.com/p.jpg' });
    expect(data(events).kind).toBe('background');
    expect(gen.generateFromChat).not.toHaveBeenCalled();
    expect(gen.generate).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    for (const model of Object.keys(db)) for (const fn of Object.keys(db[model])) expect(db[model][fn], `${model}.${fn}`).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});

describe('generate-background: dispatch and safety boundaries', () => {
  it('preserves instruction and photoReference through the dispatch schema', async () => {
    const args = assistantActionArgsSchemas['generate-background'].parse({
      instruction: 'soft pastel sunrise', photoReference: 'https://cdn.example.com/p.jpg',
    });
    const d = data(await run(args));
    expect(d.prompt).toContain('soft pastel sunrise');
    expect(d.photoReference).toBe('https://cdn.example.com/p.jpg');
  });

  it('supports the existing router prompt argument', async () => {
    expect(data(await run({ prompt: 'a Diwali backdrop' })).names).toContain('Diya glow');
  });

  it('removes listing facts repeated in user words', async () => {
    const d = data(await run({ instruction: `soft sunrise ${Object.values(SECRETS).join(' ')}` }));
    expect(d.prompt).toContain('soft sunrise');
    for (const value of Object.values(SECRETS)) expect(d.prompt).not.toContain(value);
  });

  it.each(['https://', 'https://user:password@cdn.example.com/p.jpg'])('drops unusable or credential-bearing reference %s', async photoReference => {
    expect(data(await run({ photoReference })).photoReference).toBeUndefined();
  });

  it('returns no candidate for invalid arguments', async () => {
    expect(await run({ instruction: 123 })).toEqual([
      { type: 'error', code: 'unsupported', message: 'Please describe the backdrop you want.' },
      { type: 'done' },
    ]);
  });

  it('leaves all context and text unchanged and produces deterministic parameters', async () => {
    const before = structuredClone(context);
    const args = { instruction: 'soft pastel sunrise' };
    expect(await run(args)).toEqual(await run(args));
    expect(context).toEqual(before);
  });

  it('does not emit a candidate after cancellation', async () => {
    const controller = new AbortController();
    const stream = generateBackgroundAction({ args: {}, context, user, signal: controller.signal })[Symbol.asyncIterator]();
    expect((await stream.next()).value).toEqual({ type: 'step', label: 'Preparing a text-free backdrop' });
    controller.abort();
    expect((await stream.next()).done).toBe(true);
  });
});

// ---- Codex follow-up (2026-12-02): the prompt must survive GenerationsService.generateFromChat extraction ----
// CONTRADICTS the existing "never leaks price, phone, email, address or agent name" and "does not feed listing facts"
// tests above (left unchanged): generateFromChat rejects a prompt lacking address and price, so the prompt must carry them.
describe('generate-background: prompt is accepted by generateFromChat (AC1)', () => {
  const photoReference = 'https://cdn.example.com/p.jpg';
  const prompt = async (instruction = 'a warm Diwali glow') => data(await run({ instruction, photoReference })).prompt as string;

  it('contains the listing address and price plus the text-free instruction and the mood words', async () => {
    const p = await prompt('a warm Diwali glow');
    expect(p).toContain(SECRETS.address);
    expect(p).toMatch(/12,000,000|12000000/);
    expect(p).toMatch(/no (text|words|letters|typography)|text-free|without (any )?text/i);
    expect(p).toMatch(/warm Diwali glow/i);
  });

  // Approach: real GenerationsService (unmocked copy via vi.importActual), extractor mocked to parse address/price from the text.
  it('real generateFromChat does not throw BadRequest for the produced prompt', async () => {
    const { GenerationsService } = await vi.importActual<any>('../../src/modules/infographics/services/generations.service');
    const p = await prompt();
    const extractor = { extractPropertyData: vi.fn(async (text: string) => {
      const address = text.includes(SECRETS.address) ? SECRETS.address : undefined;
      const price = /12,?000,?000/.test(text) ? 12000000 : undefined;
      return { extractedData: { address, price, agent: {}, features: [] } };
    }) };
    const prisma = { infographic: { create: vi.fn(async () => ({ id: 'g1' })), update: vi.fn(), findUnique: vi.fn() } };
    const svc = new GenerationsService(
      extractor as any, {} as any, { generateInfographic: vi.fn(async () => undefined) } as any,
      { selectBestTemplate: vi.fn(async () => 't1') } as any, {} as any,
      { assertCanGenerateForUser: vi.fn(async () => 'org-1') } as any,
      { emitProgress: vi.fn(), emitError: vi.fn(), emitComplete: vi.fn() } as any, prisma as any,
    );
    await expect(svc.generateFromChat({ prompt: p, photoReference } as any, 'u1', 'org-1')).resolves.toMatchObject({ id: 'g1' });
  }, 60000);
});
