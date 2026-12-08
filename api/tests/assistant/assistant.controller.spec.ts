import 'reflect-metadata';
import { EventEmitter } from 'events';
import { describe, expect, it, vi } from 'vitest';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ProxyAwareThrottlerGuard } from '../../src/common/guards/proxy-aware-throttler.guard';
import { AssistantController } from '../../src/modules/assistant/assistant.controller';
import { assistantEventSchema, type AssistantEvent } from '@shared/assistant';

// Expected exports (see report): AssistantController(service) with
//   run(req, res, body): Promise<void>; service.run({ user, body, signal }): Promise<AsyncIterable<AssistantEvent>>
// (service.run rejects with Nest NotFoundException BEFORE the stream opens).
// SSE frames are written as `data: <json>\n\n` via res.write; headers via res.setHeader.

const validBody = { request: { kind: 'message', text: 'three design ideas' }, selection: [], idempotencyKey: 'k1', surface: 'panel' };

function makeRes() {
  const headers: Record<string, string> = {};
  const writes: string[] = [];
  const res: any = {
    headers, writes,
    setHeader: vi.fn((k: string, v: string) => { headers[k.toLowerCase()] = v; }),
    flushHeaders: vi.fn(),
    write: vi.fn((chunk: string) => { writes.push(String(chunk)); return true; }),
    end: vi.fn(),
  };
  return res;
}
function makeReq() {
  const req: any = new EventEmitter();
  req.user = { id: 'user-1', organizationId: 'org-1' };
  return req;
}
const parseSse = (writes: string[]) =>
  writes.join('').split('\n').filter(l => l.startsWith('data:')).map(l => JSON.parse(l.slice(5).trim()));
async function* events(list: AssistantEvent[]) { for (const e of list) yield e; }

describe('AssistantController route contract', () => {
  // AC3/AC6 Contract:
  //   Expected: JWT guard installed on the route; the throttler is NOT re-installed here.
  //   ProxyAwareThrottlerGuard is already global (APP_GUARD, app.module.ts:73); adding it on the
  //   controller counted every request twice (effective ~10/min). Corrected 2026-12-01 (orchestrator).
  //   Location: POST assistant/runs handler metadata
  //   Condition: static decorators (guards reject with 401 / 429 before the handler runs)
  it('installs the JWT guard and relies on the global throttler (no duplicate count)', () => {
    const guards = [
      ...(Reflect.getMetadata(GUARDS_METADATA, AssistantController) ?? []),
      ...(Reflect.getMetadata(GUARDS_METADATA, AssistantController.prototype.run) ?? []),
    ];
    expect(guards.length).toBeGreaterThanOrEqual(1);
    expect(guards).not.toContain(ProxyAwareThrottlerGuard);
  });
  // Contract changed in US-PAY-121 (2026-12-08): the 20-a-minute limit is now per USER, enforced by FairUseService
  // (429 `burst_limit`, see tests/usage/fair-use.service.spec.ts). The per-IP throttle stays as an abuse backstop at 60,
  // so several agents behind one office IP never hit it before their own limit.
  it('keeps a per-IP backstop of 60 requests per minute on the route', () => {
    const handler = AssistantController.prototype.run;
    expect(Reflect.getMetadata('THROTTLER:LIMITdefault', handler)).toBe(60);
    expect(Reflect.getMetadata('THROTTLER:TTLdefault', handler)).toBe(60_000);
  });
  it('is mounted at assistant/runs as POST', () => {
    expect(Reflect.getMetadata('path', AssistantController)).toBe('assistant');
    expect(Reflect.getMetadata('path', AssistantController.prototype.run)).toBe('runs');
    expect(Reflect.getMetadata('method', AssistantController.prototype.run)).toBe(1); // RequestMethod.POST
  });
});

describe('AssistantController.run streaming', () => {
  // TC-01 / AC2 Contract:
  //   Expected: SSE headers, frames in service order, ending with done, each parses against the shared union
  //   Location: res headers + res.write payloads
  //   Condition: valid body, service yields step -> text -> done
  it('streams SSE with required headers and ordered, schema-valid events', async () => {
    const list: AssistantEvent[] = [
      { type: 'step', label: 'Reading your request' } as any,
      { type: 'text', text: 'Here you go' } as any,
      { type: 'done' } as any,
    ];
    const service = { run: vi.fn().mockResolvedValue(events(list)) };
    const res = makeRes();
    await new AssistantController(service as any, {} as any, {} as any).run(makeReq(), res, validBody as any);

    expect(res.headers['content-type']).toMatch(/^text\/event-stream/);
    expect(res.headers['cache-control']).toBe('no-cache');
    expect(res.headers['x-accel-buffering']).toBe('no');
    const parsed = parseSse(res.writes);
    expect(parsed.map(e => e.type)).toEqual(['step', 'text', 'done']);
    for (const e of parsed) expect(assistantEventSchema.safeParse(e).success).toBe(true);
    expect(res.end).toHaveBeenCalledTimes(1);
  });

  // TC-03 / AC3 Contract:
  //   Expected: identity passed to the service is req.user only; body-supplied ids ignored
  //   Condition: body carries userId/organizationId of another tenant
  it('passes req.user identity, never body ids, to the service', async () => {
    const service = { run: vi.fn().mockResolvedValue(events([{ type: 'done' } as any])) };
    const body = { ...validBody, userId: 'evil', organizationId: 'evil-org' };
    await new AssistantController(service as any, {} as any, {} as any).run(makeReq(), makeRes(), body as any);
    const arg = service.run.mock.calls[0][0];
    expect(arg.user).toMatchObject({ id: 'user-1', organizationId: 'org-1' });
    expect(JSON.stringify(arg.user)).not.toContain('evil');
    expect(arg.signal).toBeInstanceOf(AbortSignal);
  });

  // TC-02 Contract: unowned/unknown property -> service rejects 404 -> propagates before any header/stream write.
  it('propagates a 404 before opening the stream', async () => {
    const { NotFoundException } = await import('@nestjs/common');
    const service = { run: vi.fn().mockRejectedValue(new NotFoundException('Property not found')) };
    const res = makeRes();
    await expect(new AssistantController(service as any, {} as any, {} as any).run(makeReq(), res, { ...validBody, propertyId: 'p-other' } as any))
      .rejects.toMatchObject({ status: 404 });
    expect(res.write).not.toHaveBeenCalled();
    expect(res.headers['content-type']).toBeUndefined();
  });

  // Negative: malformed body -> 400, service never called.
  it('rejects a malformed body with 400 and never calls the service', async () => {
    const service = { run: vi.fn() };
    const bad = { request: { kind: 'action', actionId: 'drop-tables', args: {} }, selection: [], idempotencyKey: 'k' };
    await expect(new AssistantController(service as any, {} as any, {} as any).run(makeReq(), makeRes(), bad as any))
      .rejects.toMatchObject({ status: 400 });
    expect(service.run).not.toHaveBeenCalled();
  });
  it('rejects a selection over 20 items with 400', async () => {
    const service = { run: vi.fn() };
    const selection = Array.from({ length: 21 }, (_, i) => ({ id: `e${i}`, type: 'text' }));
    await expect(new AssistantController(service as any, {} as any, {} as any).run(makeReq(), makeRes(), { ...validBody, selection } as any))
      .rejects.toMatchObject({ status: 400 });
    expect(service.run).not.toHaveBeenCalled();
  });

  // TC-08 / AC7 Contract:
  //   Expected: signal passed to service aborts on req 'close'; no res.write afterwards
  //   Condition: client disconnects after the first event
  it('aborts the model signal on client close and writes nothing afterwards', async () => {
    const req = makeReq();
    const res = makeRes();
    let signal!: AbortSignal;
    async function* slow() {
      yield { type: 'step', label: 's' } as any;
      req.emit('close');
      yield { type: 'text', text: 'late' } as any;
      yield { type: 'done' } as any;
    }
    const service = { run: vi.fn(async (arg: any) => { signal = arg.signal; return slow(); }) };
    await new AssistantController(service as any, {} as any, {} as any).run(req, res, validBody as any);
    expect(signal.aborted).toBe(true);
    expect(res.writes).toHaveLength(1);
    expect(parseSse(res.writes).map(e => e.type)).toEqual(['step']);
  });

  it('does not abort the signal when the stream completes normally', async () => {
    let signal!: AbortSignal;
    const service = { run: vi.fn(async (arg: any) => { signal = arg.signal; return events([{ type: 'done' } as any]); }) };
    await new AssistantController(service as any, {} as any, {} as any).run(makeReq(), makeRes(), validBody as any);
    expect(signal.aborted).toBe(false);
  });
});

describe('AssistantController disconnect detection (re-review gap)', () => {
  // AC7 Contract: Expected: req 'close' with a live socket (body fully read) does NOT abort or stop writes;
  // socket destroyed / res 'close' aborts the signal and no res.write follows.
  it('ignores req close while the socket is alive, aborts on socket destroy / res close', async () => {
    const socket: any = new EventEmitter(); socket.destroyed = false;
    const req = makeReq(); req.socket = socket;
    const res = makeRes(); Object.assign(res, new EventEmitter()); res.on = EventEmitter.prototype.on.bind(res);
    res.once = EventEmitter.prototype.once.bind(res); res.emit = EventEmitter.prototype.emit.bind(res);
    res.removeListener = EventEmitter.prototype.removeListener.bind(res); res.socket = socket; res.writableEnded = false;
    let signal!: AbortSignal; let abortedMid: boolean | undefined;
    async function* stream() {
      yield { type: 'step', label: 's' } as any;
      req.emit('close');
      abortedMid = signal.aborted;
      yield { type: 'text', text: 'still-alive' } as any;
      socket.destroyed = true; socket.emit('close'); res.emit('close');
      yield { type: 'text', text: 'late' } as any;
      yield { type: 'done' } as any;
    }
    const service = { run: vi.fn(async (arg: any) => { signal = arg.signal; return stream(); }) };
    await new AssistantController(service as any, {} as any, {} as any).run(req, res, validBody as any);
    expect(abortedMid).toBe(false);
    expect(parseSse(res.writes).map(e => e.type)).toEqual(['step', 'text']);
    expect(signal.aborted).toBe(true);
  });
});
