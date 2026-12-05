import { Body, Controller, Get, Headers, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { IsOptional, IsString, IsUUID, Length } from 'class-validator';
import type { EvidenceUploadTicket, ReportSummary, ViolationCategory } from '@rvc/contracts';
import { CurrentUser, Public, RequestUser } from '../../common/decorators';
import { RateLimit } from '../../common/rate-limit';
import { ReportingService } from './reporting.service';

export class CreateReportDto {
  @IsUUID()
  conversationId!: string;

  @IsString()
  @Length(1, 48)
  categoryKey!: string;

  @IsOptional()
  @IsString()
  @Length(1, 2000)
  description?: string;
}

@Controller()
export class ReportingController {
  constructor(private readonly reporting: ReportingService) {}

  @Public()
  @Get('reports/categories')
  categories(): Promise<ViolationCategory[]> {
    return this.reporting.categories();
  }

  @RateLimit(10, 3600)
  @Post('reports')
  create(
    @CurrentUser() user: RequestUser,
    @Body() dto: CreateReportDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ): Promise<{ report: ReportSummary; upload: EvidenceUploadTicket }> {
    return this.reporting.create(user.id, dto, idempotencyKey ?? null);
  }

  @Post('reports/:id/evidence/complete')
  confirm(@CurrentUser() user: RequestUser, @Param('id', new ParseUUIDPipe()) id: string): Promise<ReportSummary> {
    return this.reporting.confirmEvidence(id, user.id);
  }

  @Get('reports/mine')
  mine(@CurrentUser() user: RequestUser): Promise<ReportSummary[]> {
    return this.reporting.listMine(user.id);
  }
}
