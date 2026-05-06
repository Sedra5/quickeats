import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from '../auth.service';
import { INJECTION_TOKENS } from '../../../common/constants/injection_token';
import {
  EmailAlreadyExistsException,
  InvalidCredentialsException,
  AccountDisabledException,
  InvalidRefreshTokenException,
  MissingRefreshTokenException,
  UserNotFoundException,
  WrongCurrentPasswordException,
  SamePasswordException,
} from '../../../common/exceptions/auth.exceptions';
import { Role } from '../../../users/enum/role.enum';

// ── Factories de mocks ────────────────────────────────────────────────────────

const mockUser = {
  id: 'user-uuid-1',
  email: 'test@quickeats.com',
  passwordHash: 'hashed_password',
  firstName: 'John',
  lastName: 'Doe',
  phone:   null,
  isActive:   true,
  isVerified: false,
  createdAt:  new Date('2024-01-01'),
  roles: [{ role: Role.CLIENT }],
  refreshTokens: [],
};

const mockRefreshToken = {
  id:         'token-uuid-1',
  userId:     'user-uuid-1',
  tokenHash:  'hashed_token',
  expiresAt:  new Date(Date.now() + 60 * 60 * 1000),
  revokedAt:  null,
  user:       mockUser,
};

const makeUserRepo = (overrides = {}) => ({
  findByEmail:    jest.fn(),
  findById:       jest.fn(),
  create:         jest.fn(),
  updatePassword: jest.fn(),
  ...overrides,
});

const makePasswordService = (overrides = {}) => ({
  hash:    jest.fn().mockResolvedValue('hashed_password'),
  compare: jest.fn().mockResolvedValue(true),
  ...overrides,
});

const makeTokenService = (overrides = {}) => ({
  generateTokenPair:    jest.fn().mockResolvedValue({ accessToken: 'access-jwt', refreshToken: 'refresh-raw' }),
  verifyRefreshToken:   jest.fn().mockResolvedValue(mockRefreshToken),
  revokeRefreshToken:   jest.fn().mockResolvedValue(undefined),
  revokeAllUserTokens:  jest.fn().mockResolvedValue(undefined),
  ...overrides,
});

// ── Helper de module ──────────────────────────────────────────────────────────

async function buildModule(userRepo: any, passwordService: any, tokenService: any) {
  const module: TestingModule = await Test.createTestingModule({
    providers: [
      AuthService,
      { provide: INJECTION_TOKENS.USER_REPOSITORY,  useValue: userRepo },
      { provide: INJECTION_TOKENS.PASSWORD_SERVICE, useValue: passwordService },
      { provide: INJECTION_TOKENS.TOKEN_SERVICE,    useValue: tokenService },
    ],
  }).compile();

  return module.get<AuthService>(AuthService);
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('AuthService', () => {

  // ── register ───────────────────────────────────────────────────────────────
  describe('register', () => {
    const dto = {
      email: 'test@quickeats.com', password: 'Test1234!',
      firstName: 'John', lastName: 'Doe', role: Role.CLIENT,
    };

    it('doit créer un utilisateur et retourner son id', async () => {
      const userRepo = makeUserRepo({
        findByEmail: jest.fn().mockResolvedValue(null),
        create:      jest.fn().mockResolvedValue(mockUser),
      });
      const service = await buildModule(userRepo, makePasswordService(), makeTokenService());

      const result = await service.register(dto);

      expect(userRepo.findByEmail).toHaveBeenCalledWith(dto.email);
      expect(result).toEqual({ message: 'User registered successfully', userId: mockUser.id });
    });

    it('doit lever EmailAlreadyExistsException si l\'email existe', async () => {
      const userRepo = makeUserRepo({ findByEmail: jest.fn().mockResolvedValue(mockUser) });
      const service  = await buildModule(userRepo, makePasswordService(), makeTokenService());

      await expect(service.register(dto)).rejects.toThrow(EmailAlreadyExistsException);
    });

    it('doit hacher le mot de passe avant de créer l\'utilisateur', async () => {
      const passwordService = makePasswordService({ hash: jest.fn().mockResolvedValue('hashed_pw') });
      const userRepo = makeUserRepo({
        findByEmail: jest.fn().mockResolvedValue(null),
        create:      jest.fn().mockResolvedValue(mockUser),
      });
      const service = await buildModule(userRepo, passwordService, makeTokenService());

      await service.register(dto);

      expect(passwordService.hash).toHaveBeenCalledWith('Test1234!');
      expect(userRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ passwordHash: 'hashed_pw' }),
      );
    });
  });

  // ── login ──────────────────────────────────────────────────────────────────
  describe('login', () => {
    const dto = { email: 'test@quickeats.com', password: 'Test1234!' };

    it('doit retourner accessToken, refreshToken et les infos user', async () => {
      const userRepo = makeUserRepo({ findByEmail: jest.fn().mockResolvedValue(mockUser) });
      const service  = await buildModule(userRepo, makePasswordService(), makeTokenService());

      const result = await service.login(dto) as any;

      expect(result.accessToken).toBe('access-jwt');
      expect(result.refreshToken).toBe('refresh-raw');
      expect(result.user.email).toBe(mockUser.email);
      expect(result.user).not.toHaveProperty('passwordHash');
    });

    it('doit lever InvalidCredentialsException si l\'utilisateur n\'existe pas', async () => {
      const userRepo = makeUserRepo({ findByEmail: jest.fn().mockResolvedValue(null) });
      const service  = await buildModule(userRepo, makePasswordService(), makeTokenService());

      await expect(service.login(dto)).rejects.toThrow(InvalidCredentialsException);
    });

    it('doit lever AccountDisabledException si le compte est désactivé', async () => {
      const userRepo = makeUserRepo({
        findByEmail: jest.fn().mockResolvedValue({ ...mockUser, isActive: false }),
      });
      const service = await buildModule(userRepo, makePasswordService(), makeTokenService());

      await expect(service.login(dto)).rejects.toThrow(AccountDisabledException);
    });

    it('doit lever InvalidCredentialsException si le mot de passe est incorrect', async () => {
      const userRepo = makeUserRepo({ findByEmail: jest.fn().mockResolvedValue(mockUser) });
      const passwordService = makePasswordService({ compare: jest.fn().mockResolvedValue(false) });
      const service = await buildModule(userRepo, passwordService, makeTokenService());

      await expect(service.login(dto)).rejects.toThrow(InvalidCredentialsException);
    });

    it('ne doit pas distinguer "utilisateur inexistant" et "mauvais mdp" (protection timing)', async () => {
      // Les deux doivent lever la même exception
      const repoMiss = makeUserRepo({ findByEmail: jest.fn().mockResolvedValue(null) });
      const repoBadPw = makeUserRepo({ findByEmail: jest.fn().mockResolvedValue(mockUser) });
      const badPwSvc  = makePasswordService({ compare: jest.fn().mockResolvedValue(false) });

      const s1 = await buildModule(repoMiss,  makePasswordService(), makeTokenService());
      const s2 = await buildModule(repoBadPw, badPwSvc,             makeTokenService());

      await expect(s1.login(dto)).rejects.toThrow(InvalidCredentialsException);
      await expect(s2.login(dto)).rejects.toThrow(InvalidCredentialsException);
    });
  });

  // ── refresh ────────────────────────────────────────────────────────────────
  describe('refresh', () => {
    it('doit révoquer l\'ancien token et retourner une nouvelle paire', async () => {
      const tokenService = makeTokenService();
      const service = await buildModule(makeUserRepo(), makePasswordService(), tokenService);

      const result = await service.refresh('old-refresh-token') as any;

      expect(tokenService.verifyRefreshToken).toHaveBeenCalledWith('old-refresh-token');
      expect(tokenService.revokeRefreshToken).toHaveBeenCalledWith('old-refresh-token');
      expect(result.accessToken).toBe('access-jwt');
      expect(result.refreshToken).toBe('refresh-raw');
    });

    it('doit lever MissingRefreshTokenException si le token est vide', async () => {
      const service = await buildModule(makeUserRepo(), makePasswordService(), makeTokenService());
      await expect(service.refresh('')).rejects.toThrow(MissingRefreshTokenException);
    });

    it('doit lever InvalidRefreshTokenException si le token est invalide/expiré', async () => {
      const tokenService = makeTokenService({ verifyRefreshToken: jest.fn().mockResolvedValue(null) });
      const service = await buildModule(makeUserRepo(), makePasswordService(), tokenService);

      await expect(service.refresh('bad-token')).rejects.toThrow(InvalidRefreshTokenException);
    });

    it('ne doit PAS révoquer si le token est invalide', async () => {
      const tokenService = makeTokenService({ verifyRefreshToken: jest.fn().mockResolvedValue(null) });
      const service = await buildModule(makeUserRepo(), makePasswordService(), tokenService);

      await service.refresh('bad-token').catch(() => {});

      expect(tokenService.revokeRefreshToken).not.toHaveBeenCalled();
    });
  });

  // ── logout ─────────────────────────────────────────────────────────────────
  describe('logout', () => {
    it('doit révoquer le refresh token et retourner un message', async () => {
      const tokenService = makeTokenService();
      const service = await buildModule(makeUserRepo(), makePasswordService(), tokenService);

      const result = await service.logout('refresh-token');

      expect(tokenService.revokeRefreshToken).toHaveBeenCalledWith('refresh-token');
      expect(result).toEqual({ message: 'Logged out successfully' });
    });
  });

  // ── getProfile ─────────────────────────────────────────────────────────────
  describe('getProfile', () => {
    it('doit retourner le profil sans passwordHash ni refreshTokens', async () => {
      const userRepo = makeUserRepo({ findById: jest.fn().mockResolvedValue(mockUser) });
      const service  = await buildModule(userRepo, makePasswordService(), makeTokenService());

      const result = await service.getProfile('user-uuid-1') as any;

      expect(result.email).toBe(mockUser.email);
      expect(result).not.toHaveProperty('passwordHash');
      expect(result).not.toHaveProperty('refreshTokens');
      expect(result.roles).toEqual([Role.CLIENT]);
    });

    it('doit lever UserNotFoundException si l\'utilisateur n\'existe pas', async () => {
      const userRepo = makeUserRepo({ findById: jest.fn().mockResolvedValue(null) });
      const service  = await buildModule(userRepo, makePasswordService(), makeTokenService());

      await expect(service.getProfile('unknown-id')).rejects.toThrow(UserNotFoundException);
    });
  });

  // ── changePassword ─────────────────────────────────────────────────────────
  describe('changePassword', () => {
    const dto = { currentPassword: 'Test1234!', newPassword: 'NewPass5678!' };

    it('doit changer le mot de passe et révoquer tous les tokens', async () => {
      const userRepo = makeUserRepo({ findById: jest.fn().mockResolvedValue(mockUser) });
      const passwordService = makePasswordService({
        compare: jest.fn()
          .mockResolvedValueOnce(true)   // currentPassword valide
          .mockResolvedValueOnce(false), // newPassword différent
      });
      const tokenService = makeTokenService();
      const service = await buildModule(userRepo, passwordService, tokenService);

      const result = await service.changePassword('user-uuid-1', dto);

      expect(userRepo.updatePassword).toHaveBeenCalledWith('user-uuid-1', 'hashed_password');
      expect(tokenService.revokeAllUserTokens).toHaveBeenCalledWith('user-uuid-1');
      expect(result.message).toContain('Password changed');
    });

    it('doit lever UserNotFoundException si l\'utilisateur n\'existe pas', async () => {
      const userRepo = makeUserRepo({ findById: jest.fn().mockResolvedValue(null) });
      const service  = await buildModule(userRepo, makePasswordService(), makeTokenService());

      await expect(service.changePassword('bad-id', dto)).rejects.toThrow(UserNotFoundException);
    });

    it('doit lever WrongCurrentPasswordException si l\'ancien mdp est incorrect', async () => {
      const userRepo = makeUserRepo({ findById: jest.fn().mockResolvedValue(mockUser) });
      const passwordService = makePasswordService({ compare: jest.fn().mockResolvedValue(false) });
      const service = await buildModule(userRepo, passwordService, makeTokenService());

      await expect(service.changePassword('user-uuid-1', dto)).rejects.toThrow(WrongCurrentPasswordException);
    });

    it('doit lever SamePasswordException si le nouveau mdp est identique', async () => {
      const userRepo = makeUserRepo({ findById: jest.fn().mockResolvedValue(mockUser) });
      const passwordService = makePasswordService({
        compare: jest.fn().mockResolvedValue(true), // les deux comparaisons retournent true
      });
      const service = await buildModule(userRepo, passwordService, makeTokenService());

      await expect(service.changePassword('user-uuid-1', dto)).rejects.toThrow(SamePasswordException);
    });

    it('ne doit PAS mettre à jour le mdp si la validation échoue', async () => {
      const userRepo = makeUserRepo({ findById: jest.fn().mockResolvedValue(mockUser) });
      const passwordService = makePasswordService({ compare: jest.fn().mockResolvedValue(false) });
      const service = await buildModule(userRepo, passwordService, makeTokenService());

      await service.changePassword('user-uuid-1', dto).catch(() => {});

      expect(userRepo.updatePassword).not.toHaveBeenCalled();
    });
  });
});