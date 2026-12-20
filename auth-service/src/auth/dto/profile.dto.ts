import { IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';

// The student fields that can be sent on register and changed on the profile page
export class ProfileFieldsDto {
  @IsOptional()
  @IsString()
  @MaxLength(30)
  studentId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  faculty?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  major?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(7)
  year?: number;

  @IsOptional()
  @IsString()
  @Matches(/^[+0-9 ()-]{0,20}$/, { message: 'phone may only contain digits, spaces and + ( ) -' })
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  bio?: string;
}
