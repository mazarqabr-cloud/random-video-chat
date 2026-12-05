import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { IsIn, IsObject, IsOptional, IsString, Length } from 'class-validator';
import { CurrentUser, RequestUser, Roles } from '../../common/decorators';
import { DatabaseService } from '../../database/database.service';
import { ModerationService } from '../moderation/moderation.service';
import { AuditService } from './audit.service';
import { SettingsService } from './settings.service';

export class DecideReportDto {
  @IsIn(['confirm', 'reject'])
  action!: 'confirm' | 'reject';

  @IsOptional()
  @IsString()
  @Length(1, 255)
  reason?: string;
}

export class UpdateSettingDto {
  @IsObject()
  value!: Record<string, unknown>;
}

export class CategoryDto {
  @IsString()
  @Length(1, 48)
  key!: string;

  @IsIn([true, false])
  enabled!: boolean;
}

/** Every route requires the admin role; actions are audited. */
@Roles('admin')
@Controller('admin')
export class AdminController {
  constructor(
    private readonly db: DatabaseService,
    private readonly moderation: ModerationService,
    private readonly settings: SettingsService,
    private readonly audit: AuditService,
  ) {}

  @Get('reports')
  async reports(@Query('state') state?: string): Promise<unknown[]> {
    const { rows } = state
      ? await this.db.query('SELECT * FROM report WHERE state = $1 ORDER BY created_at LIMIT 100', [state])
      : await this.db.query('SELECT * FROM report ORDER BY created_at DESC LIMIT 100');
    return rows;
  }

  @Get('reports/:id')
  async report(@Param('id', new ParseUUIDPipe()) id: string): Promise<unknown> {
    const report = (await this.db.query('SELECT * FROM report WHERE id = $1', [id])).rows[0];
    const assessments = (await this.db.query('SELECT * FROM moderation_assessment WHERE report_id = $1 ORDER BY created_at', [id])).rows;
    return { report, assessments };
  }

  @Post('reports/:id/decide')
  async decide(
    @CurrentUser() admin: RequestUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: DecideReportDto,
  ): Promise<{ ok: true }> {
    if (dto.action === 'confirm') await this.moderation.confirmViolation(admin.id, id);
    else await this.moderation.rejectReport(admin.id, id, dto.reason ?? 'not specified');
    return { ok: true };
  }

  @Post('appeals/:id/decide')
  @HttpCode(204)
  async decideAppeal(
    @CurrentUser() admin: RequestUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: { outcome: 'upheld' | 'overturned' },
  ): Promise<void> {
    await this.moderation.decideAppeal(admin.id, id, dto.outcome === 'overturned' ? 'overturned' : 'upheld');
  }

  @Get('settings')
  settingsAll(): Promise<Record<string, unknown>> {
    return this.settings.all();
  }

  @Patch('settings/:key')
  @HttpCode(204)
  async updateSetting(
    @CurrentUser() admin: RequestUser,
    @Param('key') key: string,
    @Body() dto: UpdateSettingDto,
  ): Promise<void> {
    await this.settings.set(admin.id, key, dto.value);
  }

  @Post('categories')
  @HttpCode(204)
  async upsertCategory(@CurrentUser() admin: RequestUser, @Body() dto: CategoryDto): Promise<void> {
    await this.db.query(
      'INSERT INTO violation_category (key, enabled) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET enabled = EXCLUDED.enabled',
      [dto.key, dto.enabled],
    );
    await this.audit.record(admin.id, 'category.upserted', 'category', dto.key, { enabled: dto.enabled });
  }

  @Get('audit')
  auditLog(): Promise<unknown[]> {
    return this.audit.list();
  }
}
