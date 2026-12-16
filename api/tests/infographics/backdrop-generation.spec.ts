/**
 * US-EDIT-062 — the backdrop generation path on the server: the listing's own photo staged server-side, the mood in the
 * text-free prompt, a user-scoped request id, and progress on the status endpoint.
 *
 *   TC-EDIT-062-07   DTO: bad requestId, long mood, backdrop + photoReference → 400
 */
import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

import { GenerateFromChatDto } from '../../src/modules/infographics/dto/generate-from-chat.dto';

const REQUEST_ID = '9b2f6c1e-4d3a-4f2b-8e1c-7a6b5c4d3e2f';
const PHOTO = '3f2b8c1e-1d2a-4c3b-9e8f-0a1b2c3d4e5f.jpg';

const body = (backdrop: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) => ({
  prompt: 'A Diwali backdrop',
  backdrop: { propertyId: 'prop-1', mood: 'Diwali evening, warm diya glow', requestId: REQUEST_ID, ...backdrop },
  ...extra,
}) as unknown as GenerateFromChatDto;

beforeEach(() => {
  vi.restoreAllMocks();
});

describe('TC-EDIT-062-07 request contract', () => {
  const errors = (b: unknown) => validateSync(plainToInstance(GenerateFromChatDto, b), { whitelist: true, forbidNonWhitelisted: true })
    .map(e => e.property);

  it('accepts a valid backdrop, with and without a mood', () => {
    expect(errors(body())).toEqual([]);
    expect(errors(body({ mood: undefined }))).toEqual([]);
  });

  it('accepts a mood of exactly 200 characters and refuses 201', () => {
    expect(errors(body({ mood: 'a'.repeat(200) }))).toEqual([]);
    expect(errors(body({ mood: 'a'.repeat(201) }))).toEqual(['backdrop']);
  });

  it.each([
    ['not a uuid', 'press-1'],
    ['a v1 uuid', 'a3bb189e-8bf9-11e4-b4a9-0800200c9a66'],
    ['missing', undefined],
  ])('refuses a requestId that is %s', (_label, requestId) => {
    expect(errors(body({ requestId }))).toEqual(['backdrop']);
  });

  it('refuses a missing propertyId', () => {
    expect(errors(body({ propertyId: undefined }))).toEqual(['backdrop']);
  });

  it('refuses backdrop with photoReference (mutually exclusive)', () => {
    expect(errors(body({}, { photoReference: PHOTO }))).toContain('backdrop');
  });

  it('refuses backdrop with illustrativeProperty (mutually exclusive)', () => {
    const illustrativeProperty = {
      propertyId: 'prop-1', acknowledged: true,
      answers: { view: 'exterior', homeType: 'villa', style: 'modern', features: [] },
    };
    expect(errors(body({}, { illustrativeProperty }))).toContain('backdrop');
  });

  it('refuses a photo URL smuggled into the backdrop object', () => {
    expect(errors(body({ photoUrl: 'https://example.com/a.jpg' }))).toEqual(['backdrop']);
  });

  it('a request without backdrop validates as before (regression)', () => {
    expect(errors({ prompt: '3BR in Pune for ₹1.2 Cr', photoReference: PHOTO })).toEqual([]);
  });
});
