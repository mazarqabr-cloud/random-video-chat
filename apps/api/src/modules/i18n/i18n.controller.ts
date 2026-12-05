import { Controller, Get } from '@nestjs/common';
import { DEFAULT_LOCALE, RTL_LOCALES, SUPPORTED_LOCALES, TRANSLATED_LOCALES } from '@rvc/contracts';
import { Public } from '../../common/decorators';

/** Locale metadata only. Message catalogues ship with the web app. */
@Controller('i18n')
export class I18nController {
  @Public()
  @Get('locales')
  locales() {
    return {
      default: DEFAULT_LOCALE,
      supported: SUPPORTED_LOCALES,
      translated: TRANSLATED_LOCALES,
      rtl: RTL_LOCALES,
    };
  }
}
