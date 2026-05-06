import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './entities/user.entity';
import { UserRole } from './entities/user_role.entity';
import { RefreshToken } from './entities/refresh_token.entity';
import { UserRepository } from './repositories/user.repository';

import { INJECTION_TOKENS } from '../common/constants/injection_token';

@Module({
  imports: [TypeOrmModule.forFeature([User, UserRole, RefreshToken])],
  providers: [
    // DIP : on expose l'interface, pas la classe concrète
    {
      provide: INJECTION_TOKENS.USER_REPOSITORY,
      useClass: UserRepository,
    },
  ],
  exports: [INJECTION_TOKENS.USER_REPOSITORY, TypeOrmModule],
})
export class UsersModule {}