import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

export interface PremiumTemplate { id: string; name: string; canvasData: Record<string, unknown>; [key: string]: unknown }

/** The real curated templates. The API package is CommonJS TypeScript, which Playwright does not load from here, so it is bundled first. */
const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../api/scripts/data/premium-templates.data.ts');
const { text } = buildSync({ entryPoints: [file], bundle: true, write: false, format: 'cjs', platform: 'node', logLevel: 'error' }).outputFiles[0];
const loaded = { exports: {} as { PREMIUM_CANVAS_TEMPLATES: PremiumTemplate[] } };
new Function('module', 'exports', 'require', text)(loaded, loaded.exports, createRequire(import.meta.url));
export const PREMIUM_CANVAS_TEMPLATES = loaded.exports.PREMIUM_CANVAS_TEMPLATES;
