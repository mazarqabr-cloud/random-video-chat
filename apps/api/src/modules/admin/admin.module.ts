import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module';
import { ModerationService } from '../moderation/moderation.service';
import { AdminController } from './admin.controller';
import { AuditService } from './audit.service';
import { SettingsService } from './settings.service';

@Module({
  imports: [UsersModule],
  controllers: [AdminController],
  providers: [ModerationService, SettingsService, AuditService],
  exports: [SettingsService, AuditService],
})
export class AdminModule {}
