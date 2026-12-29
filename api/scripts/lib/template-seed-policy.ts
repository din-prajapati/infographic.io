import { normalizeTemplateTransactions } from '../../../shared/templateTransactions';

/** The default must be safe even when the root .env points at a hosted database. */
export function assertSeedTarget(databaseUrl: string | undefined, allowRemote = false): void {
  let target: URL;
  try {
    target = new URL(databaseUrl ?? '');
  } catch {
    throw new Error('A valid PostgreSQL DATABASE_URL is required for the template seed.');
  }
  if (!['postgresql:', 'postgres:'].includes(target.protocol)) {
    throw new Error('The template seed requires a PostgreSQL DATABASE_URL.');
  }
  const hostOverride = [...target.searchParams.keys()].some(key => ['host', 'hostaddr'].includes(key.toLowerCase()));
  if (!allowRemote && (!['localhost', '127.0.0.1'].includes(target.hostname) || hostOverride)) {
    throw new Error('Refusing a remote template seed: use localhost/127.0.0.1, or the owner must pass --allow-remote.');
  }
}

/** Invalid restrictions mean both transactions, with a diagnostic containing the template id only. */
export function seedTemplateTransactions(template: { id: string; transactions?: unknown }) {
  const transactions = normalizeTemplateTransactions(template.transactions);
  if (template.transactions != null && transactions === undefined) {
    console.warn(`template:transactions:invalid templateId=${template.id}`);
  }
  return transactions;
}
