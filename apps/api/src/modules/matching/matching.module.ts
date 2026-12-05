import { Module } from '@nestjs/common';
import { CallsModule } from '../calls/calls.module';
import { UsersModule } from '../users/users.module';
import { MatchingController } from './matching.controller';
import { MatchingService } from './matching.service';
import { MATCH_STORE, RedisMatchStore } from './match-store';

@Module({
  imports: [UsersModule, CallsModule],
  controllers: [MatchingController],
  providers: [MatchingService, { provide: MATCH_STORE, useClass: RedisMatchStore }],
  exports: [MatchingService],
})
export class MatchingModule {}
