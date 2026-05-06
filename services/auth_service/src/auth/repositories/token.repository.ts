import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { RefreshToken } from '../../users/entities/refresh_token.entity';
import { ITokenRepository } from '../interfaces/token_repository.interface';

@Injectable()
export class TokenRepository implements ITokenRepository {
  constructor(
    @InjectRepository(RefreshToken)
    private readonly repo: Repository<RefreshToken>,
  ) {}

  findByHash(tokenHash: string): Promise<RefreshToken | null> {
    return this.repo.findOne({ where: { tokenHash }, relations: ['user'] });
  }

  async save(data: Partial<RefreshToken>): Promise<RefreshToken> {
    const token = this.repo.create(data);
    return this.repo.save(token);
  }

  async revoke(tokenHash: string): Promise<void> {
    await this.repo.update({ tokenHash }, { revokedAt: new Date() });
  }

  async revokeAllByUserId(userId: string): Promise<void> {
    await this.repo.update(
      { userId, revokedAt: IsNull() }, 
      { revokedAt: new Date() },
    );
  }
}