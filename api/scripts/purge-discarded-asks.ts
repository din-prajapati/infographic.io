/**
 * Purge discarded Asks (ADR-005 retention, US-EDIT-061): deletes Asks discarded more than 30 days ago, with their
 * messages. The API also runs this daily; this is the same cleanup by hand. Dry run by default; pass --apply to delete.
 *
 * Run from repo root:  npm run assistant:purge-discarded-asks [-- --apply]
 * Run from api/:      npx tsx scripts/purge-discarded-asks.ts [--apply]
 */
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootEnv = path.resolve(__dirname, '../../.env');
if (fs.existsSync(rootEnv)) {
  for (const line of fs.readFileSync(rootEnv, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    if (key && !process.env[key]) process.env[key] = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
  }
}

async function main() {
  const apply = process.argv.includes('--apply');
  const { prisma } = await import('../src/database/prisma.client');
  const { purgeDiscardedAsks } = await import('../src/modules/assistant/assistant-retention');
  try {
    const report = await purgeDiscardedAsks(prisma, { apply });
    console.log(JSON.stringify({ msg: 'assistant_discarded_asks_purge', mode: apply ? 'apply' : 'dry-run', ...report }));
    if (!apply) console.log('Dry run: nothing was deleted. Re-run with --apply to delete.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(err => {
  console.error(JSON.stringify({ msg: 'assistant_discarded_asks_purge_failed', error: (err as Error)?.message ?? String(err) }));
  process.exit(1);
});
