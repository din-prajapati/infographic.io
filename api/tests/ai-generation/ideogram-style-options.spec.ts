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
