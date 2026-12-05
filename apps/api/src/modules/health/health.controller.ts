import { Controller, Get } from '@nestjs/common';
import { Public } from '../../common/decorators';
import { DatabaseService } from '../../database/database.service';

@Controller('health')
export class HealthController {
  constructor(private readonly db: DatabaseService) {}

  @Public()
  @Get()
  async check(): Promise<{ status: 'ok'; database: 'up' | 'down' }> {
    const database = await this.db.query('SELECT 1').then(() => 'up' as const).catch(() => 'down' as const);
    return { status: 'ok', database };
  }
}
