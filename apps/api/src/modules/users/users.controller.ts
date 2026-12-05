import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import type { PublicUser, SelfUser } from '@rvc/contracts';
import { CurrentUser, RequestUser } from '../../common/decorators';
import { UpdateProfileDto } from './users.dto';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me')
  async me(@CurrentUser() user: RequestUser): Promise<SelfUser> {
    const row = await this.users.findById(user.id);
    return this.users.toSelf(row!);
  }

  @Patch('me')
  async update(@CurrentUser() user: RequestUser, @Body() dto: UpdateProfileDto): Promise<SelfUser> {
    const row = await this.users.updateProfile(user.id, dto);
    return this.users.toSelf(row);
  }

  @Delete('me')
  @HttpCode(204)
  async requestDeletion(@CurrentUser() user: RequestUser): Promise<void> {
    await this.users.requestDeletion(user.id);
  }

  @Post('me/deletion/cancel')
  @HttpCode(204)
  async cancel(@CurrentUser() user: RequestUser): Promise<void> {
    await this.users.cancelDeletion(user.id);
  }

  @Get(':id')
  getPublic(@Param('id', new ParseUUIDPipe()) id: string): Promise<PublicUser> {
    return this.users.getPublic(id);
  }
}
