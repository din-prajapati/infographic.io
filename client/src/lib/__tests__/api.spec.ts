/**
 * api.ts — US-AI-050 T3
 *
 * TC-AI-050-02: client request timeout constant ≥ 90 000ms (AC4).
 *
 * The server-side LAYERIZE_TIMEOUT_MS is 90 000ms (US-AI-031b).
 * The client must never time out before the server, or the user sees a false
 * failure ("network error") while the server is still legitimately working.
 *
 * This test is the authoritative registry for that invariant: if someone
 * accidentally lowers COMPOSE_REQUEST_TIMEOUT_MS below 90s in a future
 * refactor, this test fails immediately.
 */
import { afterAll, beforeEach, describe, it, expect, vi } from 'vitest';

const { request } = vi.hoisted(() => {
  // Pin URL configuration so developer-specific VITE settings cannot change
  // these exact request contracts. The HTTP boundary is mocked, not the API.
  vi.stubEnv('VITE_API_BASE', '/api/v1');
  vi.stubEnv('VITE_API_URL', '');
  return { request: vi.fn() };
});
vi.mock('../queryClient', () => ({ apiRequest: request }));

import { canvasTemplatesApi, COMPOSE_REQUEST_TIMEOUT_MS } from '../api';

afterAll(() => { vi.unstubAllEnvs(); });

describe('COMPOSE_REQUEST_TIMEOUT_MS (AC4 — US-AI-050)', () => {
  /** Server's LAYERIZE_TIMEOUT_MS — the floor for the client timeout. */
  const SERVER_LAYERIZE_TIMEOUT_MS = 90_000;

  it('is at least as large as the server LAYERIZE_TIMEOUT_MS (90 000ms)', () => {
    // If this fails, the client will abort getComposedDesign while the server
    // is still working, surfacing a false failure to the user.
    expect(COMPOSE_REQUEST_TIMEOUT_MS).toBeGreaterThanOrEqual(SERVER_LAYERIZE_TIMEOUT_MS);
  });

  it('is a positive number', () => {
    expect(COMPOSE_REQUEST_TIMEOUT_MS).toBeGreaterThan(0);
  });

  it('is a finite number (not Infinity)', () => {
    // Infinity would prevent AbortSignal.timeout from ever firing.
    expect(Number.isFinite(COMPOSE_REQUEST_TIMEOUT_MS)).toBe(true);
  });

  it('is ≤ 5 minutes (reasonable upper bound)', () => {
    // A timeout over 5 minutes would leave the user without any error signal
    // for an indefinite period.
    expect(COMPOSE_REQUEST_TIMEOUT_MS).toBeLessThanOrEqual(5 * 60 * 1000);
  });
});

describe('US-TPL-004 canvasTemplatesApi.getAdminCurated URL contract', () => {
  beforeEach(() => { request.mockReset(); });

  it('D5 IN requests exactly visibility=admin_curated&market=IN and returns the response unchanged', async () => {
    const response = [{
      id: 'story-template', name: 'Premium Listing — Story', market: 'IN',
      thumbnail: '/template-assets/in/luxury-portrait-alt.jpg',
    }];
    request.mockResolvedValue(response);

    await expect(canvasTemplatesApi.getAdminCurated('IN')).resolves.toEqual(response);

    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith('/api/v1/canvas-templates?visibility=admin_curated&market=IN');
  });

  it('AC3 no argument requests today\'s URL exactly, without a market parameter', async () => {
    request.mockResolvedValue([]);

    await expect(canvasTemplatesApi.getAdminCurated()).resolves.toEqual([]);

    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith('/api/v1/canvas-templates?visibility=admin_curated');
  });

  it.each([undefined, null])('D5 market %s requests today\'s URL exactly', async (market) => {
    request.mockResolvedValue([]);

    await expect(canvasTemplatesApi.getAdminCurated(market)).resolves.toEqual([]);

    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith('/api/v1/canvas-templates?visibility=admin_curated');
  });
});

describe('US-TPL-004 D12 canvasTemplatesApi.getOne market transport', () => {
  const id = 'cmwfas257000dgpocxe3avn7h';
  const response = {
    id, name: 'Premium Listing — Story', type: 'template',
    thumbnail: '/template-assets/in/luxury-portrait-alt.jpg', market: 'IN',
    version: 7, sourceTemplateId: 'original-source', sourceTemplateVersion: 4,
    canvasData: { elements: [
      { id: 'ps-hero', type: 'image', src: '/template-assets/in/luxury-portrait-alt.jpg' },
    ] },
  };

  beforeEach(() => { request.mockReset(); });

  it('D12b/e IN appends exactly ?market=IN and returns the fetched template/provenance unchanged', async () => {
    request.mockResolvedValue(response);

    const result = await canvasTemplatesApi.getOne(id, 'IN');

    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith('/api/v1/canvas-templates/cmwfas257000dgpocxe3avn7h?market=IN');
    expect(result).toStrictEqual(response);
    expect(result).toMatchObject({ version: 7, sourceTemplateId: 'original-source', sourceTemplateVersion: 4 });
  });

  it('D12b omitted market keeps the original getOne URL and response exactly', async () => {
    const noMarketResponse = { ...response };
    delete (noMarketResponse as { market?: string }).market;
    request.mockResolvedValue(noMarketResponse);

    const result = await canvasTemplatesApi.getOne(id);

    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith('/api/v1/canvas-templates/cmwfas257000dgpocxe3avn7h');
    expect(result).toStrictEqual(noMarketResponse);
  });

  it.each([undefined, null])('D12b market %s adds no query suffix and preserves response version fields', async (market) => {
    const noMarketResponse = { ...response };
    delete (noMarketResponse as { market?: string }).market;
    request.mockResolvedValue(noMarketResponse);

    const result = await canvasTemplatesApi.getOne(id, market);

    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith('/api/v1/canvas-templates/cmwfas257000dgpocxe3avn7h');
    expect(result).toStrictEqual(noMarketResponse);
  });
});
