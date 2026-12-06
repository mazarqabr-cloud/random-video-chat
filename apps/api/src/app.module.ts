import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ScheduleModule } from '@nestjs/schedule';
import { AppConfigModule } from './config/config.module';
import { APP_CONFIG, AppConfig } from './config/env.validation';
import { DatabaseModule } from './database/database.module';
import { CsrfOriginMiddleware } from './common/middleware/csrf-origin.middleware';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { RateLimitGuard } from './common/rate-limit';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { LocationModule } from './modules/location/location.module';
import { MatchingModule } from './modules/matching/matching.module';
import { CallsModule } from './modules/calls/calls.module';
import { ReportingModule } from './modules/reporting/reporting.module';
import { AdminModule } from './modules/admin/admin.module';
import { AiGatewayModule } from './modules/ai-gateway/ai-gateway.module';
import { MaintenanceModule } from './modules/maintenance/maintenance.module';
import { HealthController } from './modules/health/health.controller';
import { I18nController } from './modules/i18n/i18n.controller';
import { ClientConfigController } from './modules/config/client-config.controller';

@Module({
  imports: [
    AppConfigModule,
    DatabaseModule,
    ScheduleModule.forRoot(),
    JwtModule.registerAsync({
      global: true,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => ({
        secret: config.jwtSecret,
        signOptions: { algorithm: 'HS256' },
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
    AiGatewayModule,
    UsersModule,
    AuthModule,
    LocationModule,
    CallsModule,
    MatchingModule,
    ReportingModule,
    AdminModule,
    MaintenanceModule,
  ],
  controllers: [HealthController, I18nController, ClientConfigController],
  providers: [
    { provide: APP_GUARD, useClass: RateLimitGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(CsrfOriginMiddleware).forRoutes('*');
  }
}
