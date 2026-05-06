import {
  IsEmail, IsString, IsEnum, IsOptional,
  MinLength, MaxLength, Matches, Length,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { Role } from '../../users/enum/role.enum';
import { IsStrongPassword, IsE164Phone } from '../../common/validators';

export class RegisterDto {

  @IsEmail({}, { message: 'Please provide a valid email address.' })
  @MaxLength(255, { message: 'Email must not exceed 255 characters.' })
  @Transform(({ value }) => value?.toLowerCase().trim()) 
  email: string;

  @IsString()
  @MinLength(8,  { message: 'Password must be at least 8 characters.' })
  @MaxLength(64, { message: 'Password must not exceed 64 characters.' })
  @IsStrongPassword() 
  password: string;

  
  @IsString()
  @Length(2, 100, { message: 'First name must be between 2 and 100 characters.' })
  @Matches(/^[\p{L}\s\-']+$/u, {
    message: 'First name must contain only letters, spaces, hyphens or apostrophes.',
  })
  @Transform(({ value }) => value?.trim())
  firstName: string;

  @IsString()
  @Length(2, 100, { message: 'Last name must be between 2 and 100 characters.' })
  @Matches(/^[\p{L}\s\-']+$/u, {
    message: 'Last name must contain only letters, spaces, hyphens or apostrophes.',
  })
  @Transform(({ value }) => value?.trim())
  lastName: string;


  @IsOptional()
  @IsString()
  @IsE164Phone() 
  phone?: string;

 
  @IsEnum(Role, {
    message: `Role must be one of: ${Object.values(Role).join(', ')}.`,
  })
  role: Role;
}