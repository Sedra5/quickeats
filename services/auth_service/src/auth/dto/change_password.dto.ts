import { IsString, IsNotEmpty, MinLength, MaxLength } from 'class-validator';
import { IsStrongPassword, Match } from '../../common/validators';

export class ChangePasswordDto {
  
  @IsString()
  @IsNotEmpty({ message: 'Current password is required.' })
  @MaxLength(64)
  currentPassword: string;

 
  @IsString()
  @MinLength(8,  { message: 'New password must be at least 8 characters.' })
  @MaxLength(64, { message: 'New password must not exceed 64 characters.' })
  @IsStrongPassword()       
  newPassword: string;

  
  @IsString()
  @IsNotEmpty({ message: 'Please confirm your new password.' })
  @Match('newPassword', { message: 'Passwords do not match.' }) 
  confirmNewPassword: string;
}