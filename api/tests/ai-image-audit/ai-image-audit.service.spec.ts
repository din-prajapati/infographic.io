/**
 * US-EDIT-065 — AI image audit record (ADR-007 §4.1, §4.5).
 *
 *   TC-EDIT-065-01  open + record write one audit row and append-only events
 *   TC-EDIT-065-02  the ledger write for the same run carries ids and amounts only — no answers or note
 *   TC-EDIT-065-03  a repeated event with the same clientEventId is stored once
 *   TC-EDIT-065-04  another organization (or user) reads 404 on the read endpoint
 *   TC-EDIT-065-05  the retention job deletes only rows past the period
 *   TC-EDIT-065-06  TERMS_VERSION equals terms.json effectiveDate
 */
import 'reflect-metadata';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';

vi.mock('axios', () => ({ default: { post: vi.fn(), get: vi.fn() } }));
const { db } = vi.hoisted(() => ({ db: {
  aiImageAudit: { createMany: vi.fn(), findUnique: vi.fn(), findFirst: vi.fn(), deleteMany: vi.fn(), update: vi.fn(), delete: vi.fn() },
  aiImageAuditEvent: { createMany: vi.fn(), findFirst: vi.fn(), update: vi.fn(), delete: vi.fn(), deleteMany: vi.fn() },
  usageLedger: { createMany: vi.fn() },
  creditEntry: { createMany: vi.fn(), findFirst: vi.fn(), aggregate: vi.fn(), findMany: vi.fn() },
  infographic: { findUnique: vi.fn(), update: vi.fn() },
  organization: { findUnique: vi.fn() },
  subscription: { findFirst: vi.fn() },
} }));
vi.mock('../../src/database/prisma.client', () => ({ prisma: db }));

import { AiImageAuditService } from '../../src/modules/ai-image-audit/ai-image-audit.service';
import { AiImageAuditController } from '../../src/modules/ai-image-audit/ai-image-audit.controller';
import { AiImageAuditRetentionService, aiImageAuditRetentionDays } from '../../src/modules/ai-image-audit/ai-image-audit-retention.service';
import { TERMS_EFFECTIVE_DATE, TERMS_VERSION } from '@shared/terms';
import { AiOrchestrator } from '../../src/modules/ai-generation/services/ai-orchestrator.service';
import { OpenAiService } from '../../src/modules/ai-generation/services/openai.service';
import { IdeogramService } from '../../src/modules/ai-generation/services/ideogram.service';
import { LayerExtractionService } from '../../src/modules/ai-generation/services/layer-extraction.service';

const NOTE = 'Morning light on 9 Secret Lane, my client Priya loves it';
const RUN = { userId: 'user-1', organizationId: 'org-1', runId: 'inf-1', kind: 'generated-property' as const, propertyId: 'prop-1' };
const ANSWERS = { view: 'exterior', homeType: 'villa', style: 'modern', features: ['garden'] };

let service: AiImageAuditService;
let logs: string[];
beforeEach(() => {
  vi.resetAllMocks();
  db.aiImageAudit.createMany.mockResolvedValue({ count: 1 });
  db.aiImageAudit.findUnique.mockResolvedValue({ id: 'audit-1' });
  db.aiImageAuditEvent.createMany.mockResolvedValue({ count: 1 });
  logs = [];
  const capture = (...args: unknown[]) => { logs.push(args.map(String).join(' ')); };
  vi.spyOn(console, 'log').mockImplementation(capture);
  vi.spyOn(console, 'warn').mockImplementation(capture);
  vi.spyOn(console, 'error').mockImplementation(capture);
  vi.spyOn(process.stdout, 'write').mockImplementation(((chunk: any) => { logs.push(String(chunk)); return true; }) as any);
  service = new AiImageAuditService();
});

describe('AiImageAuditService', () => {
  it('TC-EDIT-065-01 open writes one audit row with answers, note and the Terms version; record appends events', async () => {
    await expect(service.open(RUN, ANSWERS, NOTE)).resolves.toEqual({ id: 'audit-1' });
    const created = db.aiImageAudit.createMany.mock.calls[0][0];
    expect(created.skipDuplicates).toBe(true);
    expect(created.data[0]).toEqual({
      userId: 'user-1', organizationId: 'org-1', designId: null, propertyId: 'prop-1', runId: 'inf-1',
      kind: 'generated-property', answers: ANSWERS, note: NOTE, termsVersion: TERMS_VERSION,
    });
    expect(db.aiImageAudit.findUnique.mock.calls[0][0].where).toEqual({ runId_kind: { runId: 'inf-1', kind: 'generated-property' } });

    await expect(service.record('audit-1', { type: 'acknowledged', labelOn: true, clientEventId: 'inf-1' })).resolves.toBe(true);
    await service.record('audit-1', { type: 'label-removed', labelOn: false, clientEventId: 'c-2' });
    expect(db.aiImageAuditEvent.createMany.mock.calls.map((c: any[]) => c[0].data[0])).toEqual([
      { auditId: 'audit-1', type: 'acknowledged', labelOn: true, clientEventId: 'inf-1' },
      { auditId: 'audit-1', type: 'label-removed', labelOn: false, clientEventId: 'c-2' },
    ]);
    // Append-only: application code never updates or deletes audit rows or events.
    expect(db.aiImageAudit.update).not.toHaveBeenCalled();
    expect(db.aiImageAudit.delete).not.toHaveBeenCalled();
    expect(db.aiImageAuditEvent.update).not.toHaveBeenCalled();
    expect(db.aiImageAuditEvent.delete).not.toHaveBeenCalled();
    expect(db.aiImageAuditEvent.deleteMany).not.toHaveBeenCalled();
    // The note is never logged; ids are.
    expect(logs.join('\n')).not.toContain('Secret Lane');
    expect(logs.join('\n')).toContain('audit-1');
  });

  it('TC-EDIT-065-01b the note is capped at 300 characters and an empty note is stored as null', async () => {
    await service.open(RUN, ANSWERS, 'x'.repeat(400));
    expect(db.aiImageAudit.createMany.mock.calls[0][0].data[0].note).toHaveLength(300);
    await service.open(RUN, ANSWERS, '   ');
    expect(db.aiImageAudit.createMany.mock.calls[1][0].data[0].note).toBeNull();
  });

  it('TC-EDIT-065-03 a repeated event with the same clientEventId is stored once', async () => {
    db.aiImageAuditEvent.createMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
    await expect(service.record('audit-1', { type: 'exported', labelOn: true, clientEventId: 'exp-1' })).resolves.toBe(true);
    await expect(service.record('audit-1', { type: 'exported', labelOn: true, clientEventId: 'exp-1' })).resolves.toBe(false);
    for (const [args] of db.aiImageAuditEvent.createMany.mock.calls) expect(args.skipDuplicates).toBe(true);
  });

  it('labelState is the latest event’s labelOn, and on when nothing is recorded', async () => {
    db.aiImageAuditEvent.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ labelOn: false });
    await expect(service.labelState('audit-1')).resolves.toEqual({ labelOn: true });
    await expect(service.labelState('audit-1')).resolves.toEqual({ labelOn: false });
    expect(db.aiImageAuditEvent.findFirst.mock.calls[0][0].where).toEqual({ auditId: 'audit-1' });
  });

  it('rejects an unknown kind or event type', async () => {
    await expect(service.open({ ...RUN, kind: 'selfie' as any }, ANSWERS)).rejects.toThrow();
    await expect(service.record('audit-1', { type: 'deleted' as any, labelOn: true, clientEventId: 'x' })).rejects.toThrow();
    expect(db.aiImageAudit.createMany).not.toHaveBeenCalled();
    expect(db.aiImageAuditEvent.createMany).not.toHaveBeenCalled();
  });
});

describe('GET /ai-image-audits/:id', () => {
  const req = (user: object) => ({ user }) as any;

  it('TC-EDIT-065-04 the lookup is scoped to the caller organization; another organization reads 404', async () => {
    const controller = new AiImageAuditController(service);
    db.aiImageAudit.findFirst.mockResolvedValueOnce({ id: 'audit-1', events: [] });
    await expect(controller.read('audit-1', req({ id: 'user-1', organizationId: 'org-1' }))).resolves.toMatchObject({ id: 'audit-1' });
    expect(db.aiImageAudit.findFirst.mock.calls[0][0].where).toEqual({ id: 'audit-1', organizationId: 'org-1', userId: 'user-1' });

    db.aiImageAudit.findFirst.mockResolvedValueOnce(null);
    await expect(controller.read('audit-1', req({ id: 'user-2', organizationId: 'org-2' }))).rejects.toBeInstanceOf(NotFoundException);
    await expect(controller.read('audit-1', req({ id: 'user-3', organizationId: null }))).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('Retention', () => {
  it('TC-EDIT-065-05 deletes only rows created before the retention period (default 1095 days)', async () => {
    delete process.env.AI_IMAGE_AUDIT_RETENTION_DAYS;
    db.aiImageAudit.deleteMany.mockResolvedValue({ count: 2 });
    const now = new Date('2029-12-15T00:00:00.000Z');
    const report = await new AiImageAuditRetentionService().purge(now);
    expect(report).toEqual({ cutoff: '2026-12-16T00:00:00.000Z', deleted: 2 });
    expect(db.aiImageAudit.deleteMany.mock.calls[0][0]).toEqual({ where: { createdAt: { lt: new Date('2026-12-16T00:00:00.000Z') } } });
  });

  it('TC-EDIT-065-05b AI_IMAGE_AUDIT_RETENTION_DAYS is configurable; a bad value falls back to the default', () => {
    expect(aiImageAuditRetentionDays('30')).toBe(30);
    expect(aiImageAuditRetentionDays('abc')).toBe(1095);
    expect(aiImageAuditRetentionDays('-5')).toBe(1095);
    expect(aiImageAuditRetentionDays(undefined)).toBe(1095);
  });
});

describe('Terms version', () => {
  it('TC-EDIT-065-06 TERMS_VERSION matches client/src/data/legal/terms.json effectiveDate', () => {
    const terms = JSON.parse(readFileSync(resolve(__dirname, '../../../client/src/data/legal/terms.json'), 'utf8'));
    expect(TERMS_EFFECTIVE_DATE).toBe(terms.effectiveDate);
    const parsed = new Date(`${terms.effectiveDate} UTC`);
    expect(Number.isNaN(parsed.getTime())).toBe(false);
    expect(TERMS_VERSION).toBe(parsed.toISOString().slice(0, 10));
  });
});

describe('Usage ledger separation (ADR-006 rule 5)', () => {
  it('TC-EDIT-065-02 the ledger write for an AI image run carries ids and amounts only', async () => {
    process.env.IDEOGRAM_API_KEY = 'test-key-065';
    delete process.env.DEMO_MODE;
    const IMAGE = 'https://cdn.ideogram.ai/x/output.jpg';
    db.usageLedger.createMany.mockResolvedValue({ count: 1 });
    db.creditEntry.createMany.mockResolvedValue({ count: 1 });
    db.infographic.findUnique.mockResolvedValue({ id: 'inf-1', organizationId: 'org-1', userId: 'user-1' });
    const prismaDi = {
      infographic: {
        findUnique: vi.fn().mockResolvedValue({ id: 'inf-1', organizationId: 'org-1', userId: 'user-1' }),
        update: vi.fn().mockResolvedValue({}),
      },
      organization: { findUnique: vi.fn().mockResolvedValue({ planTier: 'solo' }) },
      usageRecord: { create: vi.fn().mockResolvedValue({}) },
    };
    const openAi = new OpenAiService() as any;
    openAi.analyzeProperty = vi.fn().mockResolvedValue('Headline');
    const ideogram = new IdeogramService() as any;
    ideogram.generateImage = vi.fn().mockResolvedValue(IMAGE);
    ideogram.generateImageV4 = vi.fn().mockResolvedValue(IMAGE);
    ideogram.convertTextPromptToV4Json = vi.fn().mockResolvedValue(null);
    const orch = new AiOrchestrator(openAi, ideogram, prismaDi as any, new LayerExtractionService());
    const propertyData = {
      headline: 'Headline', address: '9 Secret Lane', price: '₹1.2 Cr', beds: 3, features: ['garden'],
      aiModel: 'ideogram-3', qualityTier: 'standard', composition: 'background', imageKind: 'illustrative-property',
      illustrativeProperty: { propertyId: 'prop-1', answers: ANSWERS, note: NOTE, leftOutFeatures: ['pool'] },
    };
    await orch.generateInfographic('inf-1', propertyData, { variations: 1 });

    expect(db.usageLedger.createMany).toHaveBeenCalledTimes(1);
    const row = db.usageLedger.createMany.mock.calls[0][0].data[0];
    const serialised = JSON.stringify(row);
    for (const secret of ['Secret Lane', 'Priya', 'villa', 'exterior', 'garden', 'pool', '1.2 Cr']) {
      expect(serialised).not.toContain(secret);
    }
    // Only ids, enums and amounts.
    for (const [key, value] of Object.entries(row)) {
      expect(['string', 'number', 'boolean'].includes(typeof value) || value === null, key).toBe(true);
    }
    expect(row).toMatchObject({ userId: 'user-1', organizationId: 'org-1', infographicId: 'inf-1', source: 'generation', actionId: 'ai-design' });
  });
});

describe('POST /ai-image-audits/:id/events (US-EDIT-066)', () => {
  const req = (user: object) => ({ user }) as any;
  const owner = req({ id: 'user-1', organizationId: 'org-1' });

  it('records label-removed on the caller’s own audit, after an organization- and user-scoped lookup', async () => {
    const controller = new AiImageAuditController(service);
    db.aiImageAudit.findFirst.mockResolvedValue({ id: 'audit-1', events: [] });
    await expect(controller.recordEvent('audit-1', { type: 'label-removed', labelOn: false, clientEventId: 'c-1' }, owner)).resolves.toEqual({ stored: true });
    expect(db.aiImageAudit.findFirst.mock.calls[0][0].where).toEqual({ id: 'audit-1', organizationId: 'org-1', userId: 'user-1' });
    expect(db.aiImageAuditEvent.createMany.mock.calls[0][0].data[0]).toEqual({ auditId: 'audit-1', type: 'label-removed', labelOn: false, clientEventId: 'c-1' });
  });

  it('records exported with the format in meta', async () => {
    const controller = new AiImageAuditController(service);
    db.aiImageAudit.findFirst.mockResolvedValue({ id: 'audit-1', events: [] });
    await controller.recordEvent('audit-1', { type: 'exported', labelOn: false, clientEventId: 'exp-1:img-1', format: 'png' }, owner);
    expect(db.aiImageAuditEvent.createMany.mock.calls[0][0].data[0]).toEqual({ auditId: 'audit-1', type: 'exported', labelOn: false, clientEventId: 'exp-1:img-1', meta: { format: 'png' } });
  });

  it('US-EDIT-072 records provenance: xmp in meta; any other provenance value is a 400', async () => {
    const controller = new AiImageAuditController(service);
    db.aiImageAudit.findFirst.mockResolvedValue({ id: 'audit-1', events: [] });
    await controller.recordEvent('audit-1', { type: 'exported', labelOn: true, clientEventId: 'exp-2:img-1', format: 'png', provenance: 'xmp' }, owner);
    expect(db.aiImageAuditEvent.createMany.mock.calls[0][0].data[0].meta).toEqual({ format: 'png', provenance: 'xmp' });
    await expect(controller.recordEvent('audit-1', { type: 'exported', labelOn: true, clientEventId: 'exp-3:img-1', format: 'png', provenance: 'c2pa' }, owner)).rejects.toBeInstanceOf(BadRequestException);
    await expect(controller.recordEvent('audit-1', { type: 'label-removed', labelOn: false, clientEventId: 'c-9', provenance: 'xmp' }, owner)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('another organization’s audit → 404 and nothing written', async () => {
    const controller = new AiImageAuditController(service);
    db.aiImageAudit.findFirst.mockResolvedValue(null);
    await expect(controller.recordEvent('audit-1', { type: 'label-removed', labelOn: false, clientEventId: 'c-1' }, req({ id: 'user-2', organizationId: 'org-2' })))
      .rejects.toBeInstanceOf(NotFoundException);
    expect(db.aiImageAuditEvent.createMany).not.toHaveBeenCalled();
  });

  it.each([
    [{ type: 'acknowledged', labelOn: true, clientEventId: 'c' }],
    [{ type: 'label-removed', labelOn: true, clientEventId: 'c' }],
    [{ type: 'label-restored', labelOn: false, clientEventId: 'c' }],
    [{ type: 'exported', labelOn: true, clientEventId: 'c', format: 'gif' }],
    [{ type: 'exported', labelOn: 'yes', clientEventId: 'c', format: 'png' }],
    [{ type: 'label-removed', labelOn: false, clientEventId: 'c', note: 'free text' }],
    [{ type: 'label-removed', labelOn: false, clientEventId: 'has spaces' }],
    [{ type: 'label-removed', labelOn: false }],
    [null],
  ])('rejects %j with 400 before any lookup', async (body) => {
    const controller = new AiImageAuditController(service);
    await expect(controller.recordEvent('audit-1', body, owner)).rejects.toBeInstanceOf(BadRequestException);
    expect(db.aiImageAudit.findFirst).not.toHaveBeenCalled();
    expect(db.aiImageAuditEvent.createMany).not.toHaveBeenCalled();
  });
});
