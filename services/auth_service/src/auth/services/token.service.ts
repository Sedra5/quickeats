import { Injectable, Inject } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import * as fs from 'fs';
import { User } from '../../users/entities/user.entity';
import { RefreshToken } from '../../users/entities/refresh_token.entity';
import type { ITokenService, TokenPair } from '../interfaces/token_service.interface';
import type { ITokenRepository } from '../interfaces/token_repository.interface';
import { INJECTION_TOKENS } from '../../common/constants/injection_token';

@Injectable()
export class TokenService implements ITokenService {
  private readonly privateKey: string;

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    @Inject(INJECTION_TOKENS.TOKEN_REPOSITORY)
    private readonly tokenRepo: ITokenRepository,
  ) {
   
    const keyPath = this.configService.get<string>('JWT_PRIVATE_KEY_PATH')!;
    this.privateKey = fs.readFileSync(keyPath, 'utf8');
  }

  async generateTokenPair(user: User): Promise<TokenPair> {
    const roles = user.roles.map((r) => r.role);
    const payload = { sub: user.id, email: user.email, roles };

    const accessToken = this.jwtService.sign(payload, {
      privateKey: this.privateKey,
      algorithm: 'RS256',
      expiresIn: `${this.configService.get('JWT_ACCESS_EXPIRY', '900')}s`,
    });

    const refreshTokenValue = crypto.randomBytes(64).toString('hex');
    const tokenHash = this.hash(refreshTokenValue);
    const refreshExpiry = parseInt(this.configService.get('JWT_REFRESH_EXPIRY', '604800'));

    await this.tokenRepo.save({
      userId: user.id,
      tokenHash,
      expiresAt: new Date(Date.now() + refreshExpiry * 1000),
    });

    return { accessToken, refreshToken: refreshTokenValue };
  }

  async verifyRefreshToken(token: string): Promise<RefreshToken | null> {
    const tokenHash = this.hash(token);
    const stored = await this.tokenRepo.findByHash(tokenHash);

    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      return null;
    }
    return stored;
  }

  async revokeRefreshToken(token: string): Promise<void> {
    const tokenHash = this.hash(token);
    await this.tokenRepo.revoke(tokenHash);
  }

  async revokeAllUserTokens(userId: string): Promise<void> {
    await this.tokenRepo.revokeAllByUserId(userId);
  }

  private hash(value: string): string {
    return crypto.createHash('sha256').update(value).digest('hex');
  }
}