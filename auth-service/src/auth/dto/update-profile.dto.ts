import { IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { ProfileFieldsDto } from './profile.dto';

// PATCH /auth/me: every field is optional. Email and role cannot be changed here.
export class UpdateProfileDto extends ProfileFieldsDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name?: string;
}

// PATCH /auth/me/password
export class ChangePasswordDto {
  @IsString()
  @IsNotEmpty()
  currentPassword: string;

  @IsString()
  @MinLength(6)
  newPassword: string;
}
