import { IsString, Length, Matches } from 'class-validator';

export class RegisterDto {
  @Matches(/^[A-Za-z0-9_.-]{3,32}$/)
  username!: string;

  @IsString()
  @Length(10, 128)
  password!: string;
}

export class LoginDto {
  @IsString()
  @Length(1, 64)
  username!: string;

  @IsString()
  @Length(1, 128)
  password!: string;
}
