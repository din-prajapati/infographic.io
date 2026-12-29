export type TemplateTransaction = 'sale' | 'rent';

/** Missing or malformed metadata stays neutral so legacy and damaged templates still fit both listing types. */
export function normalizeTemplateTransactions(value: unknown): TemplateTransaction[] | undefined {
  if (!Array.isArray(value) || value.length === 0) return undefined;
  const transactions = new Set<TemplateTransaction>();
  for (const item of value) {
    if (item !== 'sale' && item !== 'rent') return undefined;
    transactions.add(item);
  }
  return [...transactions];
}
