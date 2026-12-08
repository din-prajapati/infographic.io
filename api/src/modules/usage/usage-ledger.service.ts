import { Injectable, Logger } from '@nestjs/common';
import { prisma } from '../../database/prisma.client';

/**
 * US-PAY-117 (ADR-006) — the one writer of the usage ledger.
 *
 * Append-only and idempotent on (userId, source, idempotencyKey): a retried write leaves one row. Best effort: a failed
 * write is logged with ids only and never thrown, so metering can never break or delay the AI call it records.
 * Rows hold ids, amounts, costs and outcomes only — never prompt text, listing facts or element text.
 */
export type UsageSource = 'assistant' | 'local' | 'generation' | 'make-editable';
export type QualityTierId = 'standard' | 'hd' | 'ultra';

export interface UsageEntry {
  userId: string;
  organizationId?: string | null;
  designId?: string | null;
  propertyId?: string | null;
  source: UsageSource;
  surface?: string | null;
  actionId?: string | null;
  tier?: QualityTierId | null;
  provider?: string | null;
  model?: string | null;
  outcome: string;
  providerCalled: boolean;
  credits?: number;
  providerCostUsd?: number;
  inputTokens?: number | null;
  outputTokens?: number | null;
  latencyMs?: number | null;
  runId?: string | null;
  infographicId?: string | null;
  idempotencyKey: string;
}

@Injectable()
export class UsageLedgerService {
  private readonly logger = new Logger(UsageLedgerService.name);

  /** Writes one row; a duplicate key is skipped, not an error. Resolves true when a row exists afterwards. */
  async record(entry: UsageEntry): Promise<boolean> {
    try {
      await prisma.usageLedger.createMany({
        data: [{
          userId: entry.userId,
          organizationId: entry.organizationId ?? null,
          designId: entry.designId ?? null,
          propertyId: entry.propertyId ?? null,
          source: entry.source,
          surface: entry.surface ?? null,
          actionId: entry.actionId ?? null,
          tier: entry.tier ?? null,
          provider: entry.provider ?? null,
          model: entry.model ?? null,
          outcome: entry.outcome,
          providerCalled: entry.providerCalled,
          credits: entry.credits ?? 0,
          providerCostUsd: Number.isFinite(entry.providerCostUsd) ? Math.max(0, entry.providerCostUsd as number) : 0,
          inputTokens: entry.inputTokens ?? null,
          outputTokens: entry.outputTokens ?? null,
          latencyMs: entry.latencyMs ?? null,
          runId: entry.runId ?? null,
          infographicId: entry.infographicId ?? null,
          idempotencyKey: entry.idempotencyKey,
        }],
        skipDuplicates: true,
      });
      return true;
    } catch (err) {
      this.logger.warn(JSON.stringify({
        msg: 'usage_ledger_write_failed',
        userId: entry.userId,
        source: entry.source,
        error: (err as Error)?.name ?? 'Error',
      }));
      return false;
    }
  }
}
