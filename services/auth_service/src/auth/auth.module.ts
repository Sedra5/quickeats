import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth.controller';
import { AuthService } from './services/auth.service';
import { TokenService } from './services/token.service';
import { PasswordService } from './services/password.service';
import { TokenRepository } from './repositories/token.repository';
import { JwtStrategy } from './strategies/jwt.strategy';
import { UsersModule } from '../users/user.module';
import { INJECTION_TOKENS } from '../common/constants/injection_token';

@Module({
  imports: [
    UsersModule,        
    PassportModule,
    JwtModule.register({}),
  ],
  controllers: [AuthController],
  providers: [
    // Repositories
    { provide: INJECTION_TOKENS.TOKEN_REPOSITORY, useClass: TokenRepository },

    // Services métier
    { provide: INJECTION_TOKENS.PASSWORD_SERVICE, useClass: PasswordService },
    { provide: INJECTION_TOKENS.TOKEN_SERVICE, useClass: TokenService },
    { provide: INJECTION_TOKENS.AUTH_SERVICE, useClass: AuthService },

    // Stratégies Passport
    JwtStrategy

  ],
  exports: [INJECTION_TOKENS.AUTH_SERVICE],
})
export class AuthModule {}