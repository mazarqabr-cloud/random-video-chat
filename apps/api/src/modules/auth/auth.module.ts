import { Module } from '@nestjs/common';
import { PasswordService } from '../../common/password.service';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { GoogleService } from './google.service';

@Module({
  imports: [UsersModule],
  controllers: [AuthController],
  providers: [AuthService, GoogleService, PasswordService],
  exports: [AuthService],
})
export class AuthModule {}
