import { Global, Module } from '@nestjs/common';
import { UsageLedgerService } from './usage-ledger.service';
import { FairUseService } from './fair-use.service';

/** US-PAY-117 — usage metering. Global so every AI module can record a ledger row without re-importing. */
@Global()
@Module({ providers: [UsageLedgerService, FairUseService], exports: [UsageLedgerService, FairUseService] })
export class UsageModule {}
