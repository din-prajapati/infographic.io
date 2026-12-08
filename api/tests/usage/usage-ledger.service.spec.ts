// US-PAY-117 — the usage ledger writer: one row per AI call, idempotent, best effort, ids and amounts only.
import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Logger } from '@nestjs/common';

const { db } = vi.hoisted(() => ({ db: { usageLedger: { createMany: vi.fn() } } }));
vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));

import { UsageLedgerService, type UsageEntry } from '../../src/modules/usage/usage-ledger.service';

const entry = (extra: Partial<UsageEntry> = {}): UsageEntry => ({
  userId: 'user-1', organizationId: 'org-1', source: 'assistant', surface: 'quick-edit', outcome: 'ok',
  providerCalled: true, credits: 0, providerCostUsd: 0.0006, idempotencyKey: 'k1', ...extra,
});

let warn: ReturnType<typeof vi.spyOn>;
let service: UsageLedgerService;
beforeEach(() => {
  vi.resetAllMocks();
  warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  db.usageLedger.createMany.mockResolvedValue({ count: 1 });
  service = new UsageLedgerService();
});

describe('UsageLedgerService.record', () => {
  it('writes one row with the given ids and amounts, nulls for what is not known', async () => {
    await expect(service.record(entry())).resolves.toBe(true);
    expect(db.usageLedger.createMany).toHaveBeenCalledTimes(1);
    const { data, skipDuplicates } = db.usageLedger.createMany.mock.calls[0][0];
    expect(skipDuplicates).toBe(true);
    expect(data).toEqual([expect.objectContaining({
      userId: 'user-1', organizationId: 'org-1', source: 'assistant', surface: 'quick-edit', outcome: 'ok',
      providerCalled: true, credits: 0, providerCostUsd: 0.0006, idempotencyKey: 'k1', designId: null, model: null, tier: null,
    })]);
  });

  it('TC-PAY-117-03 the same key recorded twice is skipped by the database, not thrown', async () => {
    db.usageLedger.createMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
    await expect(service.record(entry())).resolves.toBe(true);
    await expect(service.record(entry())).resolves.toBe(true);
    expect(db.usageLedger.createMany.mock.calls.every((call: any[]) => call[0].skipDuplicates === true)).toBe(true);
    expect(warn).not.toHaveBeenCalled();
  });

  it('TC-PAY-117-05 a failed write is logged with ids only and never thrown', async () => {
    db.usageLedger.createMany.mockRejectedValue(new TypeError('db down'));
    await expect(service.record(entry())).resolves.toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(warn.mock.calls[0][0]))).toEqual({ msg: 'usage_ledger_write_failed', userId: 'user-1', source: 'assistant', error: 'TypeError' });
  });

  it('never stores a negative or non-numeric cost', async () => {
    await service.record(entry({ providerCostUsd: -1 }));
    await service.record(entry({ providerCostUsd: Number.NaN, idempotencyKey: 'k2' }));
    expect(db.usageLedger.createMany.mock.calls.map((call: any[]) => call[0].data[0].providerCostUsd)).toEqual([0, 0]);
  });
});
