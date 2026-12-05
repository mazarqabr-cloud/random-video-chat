import { Body, Controller, Delete, Get, HttpCode, Post } from '@nestjs/common';
import { IsOptional, IsString, Length, Matches } from 'class-validator';
import type { MatchStatus } from '@rvc/contracts';
import { CurrentUser, RequestUser } from '../../common/decorators';
import { MatchingService } from './matching.service';

export class JoinQueueDto {
  @Matches(/^[A-Za-z]{2}$/)
  countryCode!: string;

  @IsOptional()
  @IsString()
  @Length(1, 16)
  regionCode?: string | null;

  @IsOptional()
  @IsString()
  @Length(1, 96)
  cityName?: string | null;
}

@Controller('matchmaking')
export class MatchingController {
  constructor(private readonly matching: MatchingService) {}

  @Post('queue')
  join(@CurrentUser() user: RequestUser, @Body() dto: JoinQueueDto): Promise<MatchStatus> {
    return this.matching.join(user.id, dto);
  }

  @Delete('queue')
  @HttpCode(204)
  leave(@CurrentUser() user: RequestUser): Promise<void> {
    return this.matching.leave(user.id);
  }

  @Post('heartbeat')
  @HttpCode(204)
  heartbeat(@CurrentUser() user: RequestUser): Promise<void> {
    return this.matching.heartbeat(user.id);
  }

  @Get('status')
  status(@CurrentUser() user: RequestUser): Promise<MatchStatus> {
    return this.matching.status(user.id);
  }
}
