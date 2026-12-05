import { Module } from '@nestjs/common';
import { CallsModule } from '../calls/calls.module';
import { EvidenceService } from '../evidence/evidence.service';
import { ReportingController } from './reporting.controller';
import { ReportingService } from './reporting.service';

@Module({
  imports: [CallsModule],
  controllers: [ReportingController],
  providers: [ReportingService, EvidenceService],
  exports: [ReportingService],
})
export class ReportingModule {}
