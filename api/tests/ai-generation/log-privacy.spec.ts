import 'reflect-metadata';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Logger } from '@nestjs/common';

// No transport in this suite may reach a real provider or database.
vi.mock('axios', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('../../src/database/prisma.client', () => ({ prisma: {} }));

import axios from 'axios';
import { AiOrchestrator } from '../../src/modules/ai-generation/services/ai-orchestrator.service';
import { LayerExtractionService } from '../../src/modules/ai-generation/services/layer-extraction.service';
import { buildExpectedTexts } from '../../src/modules/ai-generation/services/infographic-prompt.builder';

const MARKERS = {
  headline: 'PRIVATEHEADLINEALPHA',
  address: 'PRIVATEADDRESSBRAVO',
  agent: 'PRIVATEAGENTCHARLIE',
  mood: 'PRIVATEMOODDELTA',
  note: 'PRIVATENOTEECHO',
  invented: 'PRIVATEINVENTEDFOXTROT',
  error: 'PRIVATEERRORGOLF',
  path: 'PRIVATEPATHHOTEL',
  signature: 'PRIVATESIGNATUREINDIA',
};
const SIGNED_IMAGE = `https://cdn.ideogram.ai/${MARKERS.path}/output.jpg?exp=1900000000&sig=${MARKERS.signature}`;
const listing = () => ({
  headline: MARKERS.headline,
  address: MARKERS.address,
  price: 19000000,
  locale: 'en-IN',
  beds: 3,
  baths: 2,
  sqft: 1450,
  agent: { name: MARKERS.agent },
  mood: MARKERS.mood,
  note: MARKERS.note,
  aiModel: 'ideogram-4',
  composition: 'poster',
});

type CapturedCall = { method: string; args: unknown[] };
let calls: CapturedCall[];

function capture(method: string) {
  return (...args: unknown[]) => { calls.push({ method, args }); };
}

function event(name: string): Record<string, unknown> {
  const entries = calls.flatMap(({ args }) => args.flatMap(arg => {
    if (typeof arg !== 'string' || !arg.startsWith('{')) return [];
    try { return [JSON.parse(arg) as Record<string, unknown>]; } catch { return []; }
  }));
  const found = entries.find(entry => entry.event === name);
  expect(found, `expected log event ${name}`).toBeDefined();
  return found!;
}

function expectNoMarkers() {
  const serialized = JSON.stringify(calls, (_key, value) => value instanceof Error
    ? { name: value.name, message: value.message, stack: value.stack, ...value }
    : value);
  for (const marker of Object.values(MARKERS)) expect(serialized).not.toContain(marker);
}

function harness() {
  const prisma = {
    infographic: {
      // No owner means there is no ledger or credit transaction to run in this harness.
      findUnique: vi.fn().mockResolvedValue({ id: 'privacy-generation', composedDesigns: null }),
      update: vi.fn().mockResolvedValue({ id: 'privacy-generation' }),
    },
    organization: { findUnique: vi.fn().mockResolvedValue(null) },
    usageRecord: { update: vi.fn().mockResolvedValue({}) },
  };
  const openAi = { analyzeProperty: vi.fn().mockResolvedValue(MARKERS.headline) };
  const ideogram = {
    generateImage: vi.fn().mockResolvedValue(SIGNED_IMAGE),
    generateImageV4: vi.fn().mockResolvedValue(SIGNED_IMAGE),
    convertTextPromptToV4Json: vi.fn().mockResolvedValue({
      high_level_description: 'poster',
      compositional_deconstruction: {
        background: 'navy',
        // The converter invented this text and omitted every real fact: both sanitization paths must run.
        elements: [{ type: 'text', text: MARKERS.invented, desc: 'heading' }],
      },
    }),
  };
  const layer = new LayerExtractionService();
  const orchestrator = new AiOrchestrator(
    openAi as unknown as ConstructorParameters<typeof AiOrchestrator>[0],
    ideogram as unknown as ConstructorParameters<typeof AiOrchestrator>[1],
    prisma as unknown as ConstructorParameters<typeof AiOrchestrator>[2],
    layer,
  );
  return { orchestrator, prisma, ideogram, openAi, layer };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv('DEMO_MODE', 'false');
  vi.stubEnv('IDEOGRAM_API_KEY', 'mock-only-no-live-provider');
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Unexpected network call in privacy test')));
  calls = [];
  for (const method of ['log', 'warn', 'error', 'debug', 'verbose', 'fatal'] as const) {
    vi.spyOn(Logger.prototype, method).mockImplementation(capture(`Logger.${method}`));
    vi.spyOn(Logger, method).mockImplementation(capture(`Logger.static.${method}`));
  }
  for (const method of ['log', 'warn', 'error', 'debug', 'info', 'trace', 'dir', 'table'] as const) {
    vi.spyOn(console, method).mockImplementation(capture(`console.${method}`));
  }
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('US-OBS-006 — generation log privacy', () => {
  // Contract: a provided headline produces its exact character count at the headline event, without copy.
  it('TC-OBS-006-01: logs headlineChars while preserving the headline sent to the image provider', async () => {
    const { orchestrator, ideogram, openAi } = harness();
    await orchestrator.generateInfographic('privacy-generation', listing());
    expect(event('gen:headline:user-provided')).toEqual({
      generationId: 'privacy-generation', event: 'gen:headline:user-provided',
      headlineChars: MARKERS.headline.length, ts: expect.any(String),
    });
    expect(openAi.analyzeProperty).not.toHaveBeenCalled();
    expect(JSON.stringify(ideogram.generateImageV4.mock.calls[0][0])).toContain(MARKERS.headline);
  });

  // Contract: the real V4 verifier repairs omitted listing fields; only repair/removal counts enter logs.
  it('TC-OBS-006-02: logs the repair count and invented-text count, preserving repaired provider input', async () => {
    const { orchestrator, ideogram } = harness();
    await orchestrator.generateInfographic('privacy-generation', listing());
    const expected = buildExpectedTexts(listing(), MARKERS.headline);
    expect(event('v4:jsonprompt:invented-text-removed')).toEqual({
      generationId: 'privacy-generation', event: 'v4:jsonprompt:invented-text-removed',
      removedCount: 1, ts: expect.any(String),
    });
    expect(event('v4:jsonprompt:repaired')).toEqual({
      generationId: 'privacy-generation', event: 'v4:jsonprompt:repaired',
      repairCount: expected.length, ts: expect.any(String),
    });
    const output = ideogram.generateImageV4.mock.calls[0][0] as {
      compositional_deconstruction: { elements: { text: string }[] };
    };
    expect(output.compositional_deconstruction.elements.map(element => element.text))
      .toEqual(expected.map(text => text.value));
  });

  // Contract: both start events contain exactly the CDN hostname for the same signed extraction input.
  it('TC-OBS-006-03: logs only imageHost in the orchestrator and extraction adapter', async () => {
    const { orchestrator } = harness();
    vi.mocked(axios.get).mockResolvedValue({ data: Buffer.from('mock image') });
    vi.mocked(axios.post).mockResolvedValue({ data: {} });
    const result = await orchestrator.composeDesignForEdit(SIGNED_IMAGE, listing(), 'privacy-generation');
    for (const name of ['edit:extract:start', 'extract:start']) {
      expect(event(name)).toEqual({
        generationId: 'privacy-generation', event: name,
        imageHost: 'cdn.ideogram.ai', ts: expect.any(String),
      });
    }
    expect(result).toMatchObject({ backgroundUrl: SIGNED_IMAGE, elements: [] });
    expect(axios.get).toHaveBeenCalledWith(SIGNED_IMAGE, expect.any(Object));
    expectNoMarkers();
  });

  // Contract: a malformed URL keeps the adapter's existing degraded result; logging never throws or repeats input.
  it('TC-OBS-006-03: malformed links still degrade and omit imageHost', async () => {
    const { orchestrator } = harness();
    const malformed = `not-a-url-${MARKERS.path}?sig=${MARKERS.signature}`;
    vi.mocked(axios.get).mockRejectedValue(new TypeError('Invalid URL'));
    const result = await orchestrator.composeDesignForEdit(malformed, listing(), 'privacy-generation');
    expect(result).toMatchObject({ backgroundUrl: malformed, extraction: { attempted: true, blocksDetected: 0 } });
    for (const name of ['edit:extract:start', 'extract:start']) {
      expect(event(name)).toEqual({ generationId: 'privacy-generation', event: name, ts: expect.any(String) });
    }
    expectNoMarkers();
  });

  // Contract: all Nest and console call arguments are free of listing markers after real generation branches and edit.
  it('TC-OBS-006-04: no listing, mood, note, repair text or signed link appears in any captured log', async () => {
    const { orchestrator, ideogram, prisma } = harness();
    await orchestrator.generateInfographic('privacy-generation', listing());
    await orchestrator.generateInfographic('privacy-backdrop', {
      ...listing(), imageKind: 'backdrop', composition: 'background',
      backdrop: { propertyId: 'property-1', mood: MARKERS.mood },
    });
    await orchestrator.generateInfographic('privacy-illustrative', {
      ...listing(), imageKind: 'illustrative-property', composition: 'background',
      illustrativeProperty: {
        propertyId: 'property-1', note: MARKERS.note,
        answers: { view: 'exterior', homeType: 'villa', style: 'modern', features: [] },
      },
    });
    vi.mocked(axios.get).mockResolvedValue({ data: Buffer.from('mock image') });
    vi.mocked(axios.post).mockResolvedValue({ data: {} });
    await orchestrator.composeDesignForEdit(SIGNED_IMAGE, listing(), 'privacy-generation');
    expect(ideogram.generateImageV4).toHaveBeenCalledTimes(1);
    expect(ideogram.generateImage).toHaveBeenCalledTimes(2);
    expect(ideogram.generateImage.mock.calls[0][0]).toContain(MARKERS.mood);
    expect(ideogram.generateImage.mock.calls[1][0]).toContain(MARKERS.note);
    expect(prisma.infographic.update).toHaveBeenCalledWith({ where: { id: 'privacy-generation' }, data: { status: 'completed' } });
    expect(event('v4:jsonprompt:repaired')).toBeDefined();
    expect(event('extract:start')).toBeDefined();
    expectNoMarkers();
  });

  // Contract: a rejected extraction request logs its error class and HTTP status, retaining the null fallback.
  it('TC-OBS-006-05: provider error payloads and messages are replaced by name and HTTP status', async () => {
    const { layer } = harness();
    const failure = Object.assign(new Error(`${MARKERS.error}: ${SIGNED_IMAGE}`), {
      name: 'AxiosError', response: { status: 429, data: { message: MARKERS.agent } },
    });
    vi.mocked(axios.get).mockRejectedValue(failure);
    expect(await layer.extractTextGeometry(SIGNED_IMAGE, 'privacy-generation')).toBeNull();
    expect(event('extract:error')).toEqual({
      generationId: 'privacy-generation', event: 'extract:error',
      durationMs: expect.any(Number), error: 'AxiosError', httpStatus: 429, ts: expect.any(String),
    });
    expectNoMarkers();
  });

  // Contract: image generation failure emits safe metadata while preserving the existing thrown error.
  it('TC-OBS-006-05: orchestrator error events do not echo a provider request', async () => {
    const { orchestrator, ideogram } = harness();
    const failure = Object.assign(new Error(MARKERS.error), { name: 'AxiosError', response: { status: 503 } });
    ideogram.generateImageV4.mockRejectedValue(failure);
    await expect(orchestrator.generateInfographic('privacy-generation', listing()))
      .rejects.toThrow(`Image generation failed: ${MARKERS.error}`);
    expect(event('gen:image:error')).toMatchObject({ error: 'AxiosError', httpStatus: 503 });
    expect(event('gen:failed')).toMatchObject({ error: 'Error' });
    expectNoMarkers();
  });
});

describe('US-OBS-006 — safe log field contracts', () => {
  // Contract: a rejection without an error class produces only the fixed fallback, never rejected content.
  it.each([null, undefined, MARKERS.error, 42, {}, { message: MARKERS.error }])(
    'unknown rejection %j has only the Error fallback', async rejected => {
      const { errorLogFields } = await import('../../src/common/utils/log-privacy');
      expect(errorLogFields(rejected)).toEqual({ error: 'Error' });
    },
  );

  // Contract: error metadata contains name and a supported numeric status; payloads and nested errors are excluded.
  it.each([
    { response: { status: 429 } },
    { status: 503 },
    { statusCode: 400 },
    { $metadata: { httpStatusCode: 502 } },
  ])('preserves a numeric status from %j with no request details', async statusFields => {
    const { errorLogFields } = await import('../../src/common/utils/log-privacy');
    const status = 'response' in statusFields ? statusFields.response!.status
      : 'status' in statusFields ? statusFields.status
      : 'statusCode' in statusFields ? statusFields.statusCode
      : statusFields.$metadata!.httpStatusCode;
    const error = Object.assign(new Error(MARKERS.error), {
      name: 'ProviderError', cause: new Error(MARKERS.agent),
      request: { prompt: MARKERS.headline, url: SIGNED_IMAGE },
      ...statusFields,
    });
    expect(errorLogFields(error)).toEqual({ error: 'ProviderError', httpStatus: status });
  });

  // Contract: only integer HTTP status codes are retained; malformed status metadata does not enter logs.
  it.each([undefined, null, '429', MARKERS.error, NaN, Infinity, 99, 600, 429.5])(
    'ignores invalid HTTP status %s', async status => {
      const { errorLogFields } = await import('../../src/common/utils/log-privacy');
      expect(errorLogFields({ name: 'ProviderError', response: { status }, message: MARKERS.error }))
        .toEqual({ error: 'ProviderError' });
    },
  );

  // Contract: imageHost returns only URL.hostname, even when credentials, port, path and query are present.
  it('extracts the hostname without credentials, port, signature or path', async () => {
    const { imageHost } = await import('../../src/common/utils/log-privacy');
    expect(imageHost(`https://${MARKERS.agent}:${MARKERS.error}@cdn.ideogram.ai:8443/${MARKERS.path}?sig=${MARKERS.signature}#${MARKERS.note}`))
      .toBe('cdn.ideogram.ai');
  });

  // Contract: malformed input and hostless data URLs expose no source material and do not throw.
  it.each(['', `malformed-${MARKERS.path}`, `data:image/png;base64,${MARKERS.signature}`])(
    'omits a hostname for non-network input %s', async input => {
      const { imageHost } = await import('../../src/common/utils/log-privacy');
      expect(imageHost(input)).toBeUndefined();
    },
  );
});
