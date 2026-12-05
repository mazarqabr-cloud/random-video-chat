import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query, Inject } from '@nestjs/common';
import type { ConversationSummary, MediaGrant } from '@rvc/contracts';
import { APP_CONFIG, AppConfig } from '../../config/env.validation';
import { CurrentUser, RequestUser } from '../../common/decorators';
import { CallsService } from './calls.service';

@Controller()
export class CallsController {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly calls: CallsService,
  ) {}

  @Post('calls/:id/grant')
  grant(@CurrentUser() user: RequestUser, @Param('id', new ParseUUIDPipe()) id: string): Promise<MediaGrant> {
    return this.calls.grant(id, user.id);
  }

  @Post('calls/:id/end')
  @HttpCode(204)
  end(@CurrentUser() user: RequestUser, @Param('id', new ParseUUIDPipe()) id: string): Promise<void> {
    return this.calls.end(id, user.id);
  }

  @Get('recordings/conversations')
  recent(@CurrentUser() user: RequestUser, @Query('limit') limit?: string): Promise<ConversationSummary[]> {
    const parsed = Number(limit);
    const max = this.config.recordingArchiveLimit;
    return this.calls.recent(user.id, Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, max) : max);
  }
}
