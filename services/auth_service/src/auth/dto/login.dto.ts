import { IsEmail, IsString, IsNotEmpty, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';

export class LoginDto {

  @IsEmail({}, { message: 'Please provide a valid email address.' })
  @MaxLength(255)
  @Transform(({ value }) => value?.toLowerCase().trim())
  email: string;


  @IsString()
  @IsNotEmpty({ message: 'Password is required.' })
  @MaxLength(64, { message: 'Password must not exceed 64 characters.' })
  password: string;
}