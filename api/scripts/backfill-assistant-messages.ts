/**
 * Backfill Assistant messages (ADR-005, US-EDIT-055): converts legacy Assistant conversations, saved as one `thread`
 * blob, into AssistantMessage rows. Dry run by default; pass --apply to write. Safe to run more than once.
 *
 * Run from repo root:  npm run backfill:assistant-messages [-- --apply]
 * Run from api/:      npx tsx scripts/backfill-assistant-messages.ts [--apply]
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
  const { backfillAssistantMessages } = await import('../src/modules/assistant/assistant-backfill');
  try {
    const report = await backfillAssistantMessages(prisma, { apply });
    console.log(JSON.stringify({ msg: 'assistant_messages_backfill', mode: apply ? 'apply' : 'dry-run', ...report, invalid: report.invalid.length, invalidIds: report.invalid }));
    if (!apply) console.log('Dry run: nothing was written. Re-run with --apply to convert.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(err => {
  console.error(JSON.stringify({ msg: 'assistant_messages_backfill_failed', error: (err as Error)?.message ?? String(err) }));
  process.exit(1);
});
