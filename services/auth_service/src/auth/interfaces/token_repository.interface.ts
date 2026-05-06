import { RefreshToken } from '../../users/entities/refresh_token.entity';

export interface ITokenRepository {
  
  findByHash(tokenHash: string): Promise<RefreshToken | null>;
  save(token: Partial<RefreshToken>): Promise<RefreshToken>;
  revoke(tokenHash: string): Promise<void>;
  revokeAllByUserId(userId: string): Promise<void>;
}