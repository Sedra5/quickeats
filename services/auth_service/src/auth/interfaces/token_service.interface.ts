import { User } from '../../users/entities/user.entity';
import { RefreshToken } from '../../users/entities/refresh_token.entity'; 

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface ITokenService {
  generateTokenPair(user: User): Promise<TokenPair>;
  verifyRefreshToken(token: string): Promise<RefreshToken | null>;
  revokeRefreshToken(token: string): Promise<void>;
   revokeAllUserTokens(userId: string): Promise<void>;
}