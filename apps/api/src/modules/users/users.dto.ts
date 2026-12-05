import { IsOptional, IsString, Length, Matches, MaxLength, ValidateIf } from 'class-validator';

export class UpdateProfileDto {
  @IsOptional()
  @Matches(/^[A-Za-z0-9_.-]{3,32}$/)
  username?: string;

  @IsOptional()
  @IsString()
  @Length(1, 64)
  displayName?: string;

  @ValidateIf((_o, v) => v !== null)
  @IsOptional()
  @IsString()
  @MaxLength(35)
  preferredLanguage?: string | null;
}
