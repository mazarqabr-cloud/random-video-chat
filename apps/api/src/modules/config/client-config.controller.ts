import { Controller, Get, Inject } from '@nestjs/common';
import type { ClientConfig } from '@rvc/contracts';
import { APP_CONFIG, AppConfig } from '../../config/env.validation';
import { Public } from '../../common/decorators';

/**
 * Server-authoritative settings the web client needs. Values come from the
 * validated AppConfig, never from a client-side constant (REC-002). Public and
 * free of user data, like the locale metadata in I18nController.
 */
@Controller('config')
export class ClientConfigController {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  @Public()
  @Get()
  clientConfig(): ClientConfig {
    return { recordingArchiveLimit: this.config.recordingArchiveLimit };
  }
}
