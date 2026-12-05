import { Body, Controller, Get, Put } from '@nestjs/common';
import { IsIn, IsOptional, IsString, Length, Matches } from 'class-validator';
import type { LocationValue } from '@rvc/contracts';
import { CurrentUser, RequestUser } from '../../common/decorators';
import { LocationService } from './location.service';

export class SetLocationDto {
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

  @IsIn(['device', 'manual'])
  source!: 'device' | 'manual';
}

@Controller('location')
export class LocationController {
  constructor(private readonly location: LocationService) {}

  @Get('me')
  get(@CurrentUser() user: RequestUser): Promise<LocationValue | null> {
    return this.location.get(user.id);
  }

  @Put('me')
  set(@CurrentUser() user: RequestUser, @Body() dto: SetLocationDto): Promise<LocationValue> {
    return this.location.set(user.id, dto);
  }
}
