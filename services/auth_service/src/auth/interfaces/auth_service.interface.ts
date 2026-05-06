import { RegisterDto } from '../dto/register.dto';
import { LoginDto } from '../dto/login.dto';
import { ChangePasswordDto } from '../dto/change_password.dto';

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    roles: string[];
  };
}

export interface TokenResponse {
  accessToken: string;
  refreshToken: string;
}

export interface IAuthService {
  register(dto: RegisterDto): Promise<{ message: string; userId: string }>;
  login(dto: LoginDto): Promise<AuthResponse>;
  refresh(refreshToken: string): Promise<TokenResponse>;
  logout(refreshToken: string): Promise<{ message: string }>;
  changePassword(userId: string, dto: ChangePasswordDto): Promise<{ message: string }>;
  getProfile(userId: string): Promise<unknown>;
}
