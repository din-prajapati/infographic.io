import { Global, Module } from '@nestjs/common';
import { UsageLedgerService } from './usage-ledger.service';
import { FairUseService } from './fair-use.service';
import { UsageCostsService } from './usage-costs.service';
import { UsageCostsController } from './usage-costs.controller';
import { CostAlertsService } from './cost-alerts.service';

/**
 * US-PAY-117 — usage metering. Global so every AI module can record a ledger row without re-importing.
 * US-PAY-121 — fair-use caps (one instance shared by the Assistant service and controller).
 * US-PAY-123 — cost aggregation endpoint + daily alert job.
 */
@Global()
@Module({
  controllers: [UsageCostsController],
  providers: [UsageLedgerService, FairUseService, UsageCostsService, CostAlertsService],
  exports: [UsageLedgerService, FairUseService],
})
export class UsageModule {}
