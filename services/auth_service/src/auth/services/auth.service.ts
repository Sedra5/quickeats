import {
  Injectable, Inject,
} from '@nestjs/common';
import type { IAuthService } from '../interfaces/auth_service.interface';
import type { IUserRepository } from '../../users/interfaces/user_repository.interface';
import type { IPasswordService } from '../interfaces/password_service.interface';
import type { ITokenService } from '../interfaces/token_service.interface';
import type { AuthResponse, TokenResponse } from '../interfaces/auth_service.interface';
import { RegisterDto } from '../dto/register.dto';
import { LoginDto } from '../dto/login.dto';
import { ChangePasswordDto } from '../dto/change_password.dto';
import { UserRole } from '../../users/entities/user_role.entity';
import { INJECTION_TOKENS } from '../../common/constants/injection_token';
import {
  EmailAlreadyExistsException,
  InvalidCredentialsException,
  AccountDisabledException,
  InvalidRefreshTokenException,
  MissingRefreshTokenException,
  UserNotFoundException,
  WrongCurrentPasswordException,
  SamePasswordException,
} from '../../common/exceptions/auth.exceptions';

@Injectable()
export class AuthService implements IAuthService {
  constructor(
    @Inject(INJECTION_TOKENS.USER_REPOSITORY)
    private readonly userRepo: IUserRepository,

    @Inject(INJECTION_TOKENS.PASSWORD_SERVICE)
    private readonly passwordService: IPasswordService,

    @Inject(INJECTION_TOKENS.TOKEN_SERVICE)
    private readonly tokenService: ITokenService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.userRepo.findByEmail(dto.email);
    if (existing) throw new EmailAlreadyExistsException();

    const passwordHash = await this.passwordService.hash(dto.password);

    const user = await this.userRepo.create({
      email: dto.email,
      passwordHash,
      firstName: dto.firstName,
      lastName:  dto.lastName,
      phone:     dto.phone,
      roles:     [{ role: dto.role } as UserRole],
    });

    return { message: 'User registered successfully', userId: user.id };
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    const user = await this.userRepo.findByEmail(dto.email);

    if (!user) throw new InvalidCredentialsException();
    if (!user.isActive) throw new AccountDisabledException();

    const isValid = await this.passwordService.compare(dto.password, user.passwordHash);
    if (!isValid) throw new InvalidCredentialsException();

    const { accessToken, refreshToken } = await this.tokenService.generateTokenPair(user);

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        roles: user.roles.map((r) => r.role),
      },
    };
  }

  async refresh(refreshToken: string): Promise<TokenResponse> {
    if (!refreshToken) throw new MissingRefreshTokenException();

    const stored = await this.tokenService.verifyRefreshToken(refreshToken);
    if (!stored) throw new InvalidRefreshTokenException();

    await this.tokenService.revokeRefreshToken(refreshToken);

    const { accessToken, refreshToken: newRefreshToken } =
      await this.tokenService.generateTokenPair(stored.user);

    return { accessToken, refreshToken: newRefreshToken };
  }

  async logout(refreshToken: string) {
    await this.tokenService.revokeRefreshToken(refreshToken);
    return { message: 'Logged out successfully' };
  }

  async getProfile(userId: string) {
    const user = await this.userRepo.findById(userId);
    if (!user) throw new UserNotFoundException();

    return {
      id:  user.id,
      email:   user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      phone:  user.phone,
      isActive: user.isActive,
      isVerified: user.isVerified,
      createdAt:  user.createdAt,
      roles: user.roles.map((r) => r.role),
    };
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.userRepo.findById(userId);
    if (!user) throw new UserNotFoundException();

    const isValid = await this.passwordService.compare(dto.currentPassword, user.passwordHash);
    if (!isValid) throw new WrongCurrentPasswordException();

    const isSame = await this.passwordService.compare(dto.newPassword, user.passwordHash);
    if (isSame) throw new SamePasswordException();

    const newHash = await this.passwordService.hash(dto.newPassword);
    await this.userRepo.updatePassword(userId, newHash);
    await this.tokenService.revokeAllUserTokens(userId);

    return { message: 'Password changed successfully. Please log in again.' };
  }
}