import { Module } from '@nestjs/common';
import { AdminModule } from '../admin/admin.module';
import { AuthModule } from '../auth/auth.module';
import { MatchingModule } from '../matching/matching.module';
import { UsersModule } from '../users/users.module';
import { MaintenanceService } from './maintenance.service';

@Module({ imports: [AuthModule, UsersModule, MatchingModule, AdminModule], providers: [MaintenanceService] })
export class MaintenanceModule {}
