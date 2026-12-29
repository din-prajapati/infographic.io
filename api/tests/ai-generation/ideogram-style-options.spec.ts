/**
 * TC-EDIT-051-07 finding — IdeogramService.generateImage takes optional style options for text-free backdrops
 * (style_type and negative_prompt on the V3 form). Without them the request is exactly as before (style_type DESIGN,
 * no negative_prompt).
 */
import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { post } = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('axios', () => ({ default: { post, get: vi.fn() } }));

import { IdeogramService } from '../../src/modules/ai-generation/services/ideogram.service';
import { Logger } from '@nestjs/common';
import { afterEach } from 'vitest';

const formOf = (call: unknown[]) => call[1] as FormData;

beforeEach(() => {
  post.mockReset();
  post.mockResolvedValue({ data: { data: [{ url: 'https://ideogram.example/x.png' }] } });
  process.env.IDEOGRAM_API_KEY = 'test-key';
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
});

describe('IdeogramService.generateImage style options', () => {
  it('default V3 request is unchanged: style_type DESIGN, no negative_prompt', async () => {
    await new IdeogramService().generateImage('a prompt', 'ideogram-3', 'landscape', 'gen-1');
    const form = formOf(post.mock.calls[0]);
    expect(form.get('style_type')).toBe('DESIGN');
    expect(form.get('negative_prompt')).toBeNull();
    expect(form.get('magic_prompt')).toBe('OFF');
  });

  it('style options set style_type and negative_prompt', async () => {
    await new IdeogramService().generateImage('a prompt', 'ideogram-3', 'landscape', 'gen-1', undefined, { styleType: 'GENERAL', negativePrompt: 'text, letters' });
    const form = formOf(post.mock.calls[0]);
    expect(form.get('style_type')).toBe('GENERAL');
    expect(form.get('negative_prompt')).toBe('text, letters');
    expect(form.get('prompt')).toBe('a prompt');
  });

  it('TC-EDIT-062-16 an exact size replaces the aspect ratio; the API refuses both together', async () => {
    await new IdeogramService().generateImage('a prompt', 'ideogram-3', 'portrait', 'gen-1', undefined, { resolution: '896x1120' });
    const form = formOf(post.mock.calls[0]);
    expect(form.get('resolution')).toBe('896x1120');
    expect(form.get('aspect_ratio')).toBeNull();
    await new IdeogramService().generateImage('a prompt', 'ideogram-3', 'portrait', 'gen-1');
    expect(formOf(post.mock.calls[1]).get('aspect_ratio')).toBe('9x16');
    expect(formOf(post.mock.calls[1]).get('resolution')).toBeNull();
  });
});

describe('US-OBS-007 — image request size logs', () => {
  let entries: Record<string, unknown>[];
  let logSpy: ReturnType<typeof vi.spyOn>;
  let errorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    entries = [];
    const capture = (line: unknown) => {
      if (typeof line === 'string') entries.push(JSON.parse(line));
    };
    logSpy = vi.spyOn(Logger.prototype, 'log').mockImplementation(capture);
    errorSpy = vi.spyOn(Logger.prototype, 'error').mockImplementation(capture);
  });

  afterEach(() => {
    logSpy.mockRestore();
    errorSpy.mockRestore();
  });

  function event(name: string): Record<string, unknown> {
    const found = entries.find(entry => entry.event === name);
    expect(found, `expected ${name} log event`).toBeDefined();
    return found!;
  }

  function expectSize(name: string, size: { resolution: string } | { aspectRatio: string }) {
    const { resolution, aspectRatio } = event(name);
    expect({ ...(resolution === undefined ? {} : { resolution }), ...(aspectRatio === undefined ? {} : { aspectRatio }) })
      .toEqual(size);
  }

  // Contract: a V3 4:5 form's exact resolution appears on image:api:start, without an aspectRatio field.
  it('TC-OBS-007-01: exact 4:5 resolution is the logged request size', async () => {
    await new IdeogramService().generateImage('a prompt', 'ideogram-3', 'portrait', 'size-log-1', undefined, { resolution: '896x1120' });
    expect(event('image:api:start')).toEqual({
      generationId: 'size-log-1', event: 'image:api:start', imageModel: 'ideogram-3',
      resolution: '896x1120', ts: expect.any(String),
    });
    expect(formOf(post.mock.calls[0]).get('resolution')).toBe('896x1120');
    expect(formOf(post.mock.calls[0]).get('aspect_ratio')).toBeNull();
  });

  // Contract: a V3 portrait without explicit resolution keeps its existing aspectRatio log and request payload.
  it('TC-OBS-007-02: a plain portrait still logs aspectRatio 9x16', async () => {
    await new IdeogramService().generateImage('a prompt', 'ideogram-3', 'portrait', 'size-log-2');
    expect(event('image:api:start')).toEqual({
      generationId: 'size-log-2', event: 'image:api:start', imageModel: 'ideogram-3',
      aspectRatio: '9x16', ts: expect.any(String),
    });
    expect(formOf(post.mock.calls[0]).get('aspect_ratio')).toBe('9x16');
    expect(formOf(post.mock.calls[0]).get('resolution')).toBeNull();
  });

  // Contract: failures retain the exact same size field as their corresponding start event and sent form.
  it.each([
    ['TC-OBS-007-03: a failed 4:5 request', { resolution: '896x1120' }, { resolution: '896x1120' }],
    ['a failed plain portrait request', undefined, { aspectRatio: '9x16' }],
  ] as const)('%s logs the same size on the error event', async (_name, options, size) => {
    post.mockRejectedValue({ message: 'Provider unavailable', response: { status: 503 } });
    await expect(new IdeogramService().generateImage('a prompt', 'ideogram-3', 'portrait', 'size-log-failure', undefined, options))
      .rejects.toMatchObject({ status: 503 });
    expectSize('image:api:start', size);
    expectSize('image:api:error', size);
    expect(event('image:api:error')).toMatchObject({ generationId: 'size-log-failure', imageModel: 'ideogram-3', httpStatus: 503 });
    const form = formOf(post.mock.calls[0]);
    expect(form.get('resolution')).toBe(options?.resolution ?? null);
    expect(form.get('aspect_ratio')).toBe(options?.resolution ? null : '9x16');
  });

  // Contract: the legacy V2 endpoint ignores styleOptions.resolution, so both logs must describe its JSON aspect_ratio.
  it.each([false, true])('legacy V2 logs the actual aspect ratio when resolution was supplied (failed=%s)', async failed => {
    if (failed) post.mockRejectedValue({ message: 'Provider unavailable', response: { status: 503 } });
    const request = new IdeogramService().generateImage('a prompt', 'ideogram-2', 'portrait', 'size-log-v2', undefined, { resolution: '896x1120' });
    if (failed) await expect(request).rejects.toMatchObject({ status: 503 });
    else await expect(request).resolves.toBe('https://ideogram.example/x.png');
    expectSize('image:api:start', { aspectRatio: 'ASPECT_9_16' });
    if (failed) expectSize('image:api:error', { aspectRatio: 'ASPECT_9_16' });
    expect(post.mock.calls[0][1]).toEqual({
      image_request: { model: 'V_2', prompt: 'a prompt', aspect_ratio: 'ASPECT_9_16', magic_prompt_option: 'OFF' },
    });
  });

  // Contract: an empty resolution uses the same truthy selection as the existing provider form.
  it('an empty resolution logs and sends the ordinary portrait aspect ratio', async () => {
    await new IdeogramService().generateImage('a prompt', 'ideogram-3', 'portrait', 'size-log-empty', undefined, { resolution: '' });
    expectSize('image:api:start', { aspectRatio: '9x16' });
    expect(formOf(post.mock.calls[0]).get('aspect_ratio')).toBe('9x16');
    expect(formOf(post.mock.calls[0]).get('resolution')).toBeNull();
  });
});
