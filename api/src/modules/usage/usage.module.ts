import { Global, Module } from '@nestjs/common';
import { UsageLedgerService } from './usage-ledger.service';
import { UsageCostsService } from './usage-costs.service';
import { UsageCostsController } from './usage-costs.controller';
import { CostAlertsService } from './cost-alerts.service';

/**
 * US-PAY-117 — usage metering. Global so every AI module can record a ledger row without re-importing.
 * US-PAY-123 — cost aggregation endpoint + daily alert job.
 */
@Global()
@Module({
  controllers: [UsageCostsController],
  providers: [UsageLedgerService, UsageCostsService, CostAlertsService],
  exports: [UsageLedgerService],
})
export class UsageModule {}
