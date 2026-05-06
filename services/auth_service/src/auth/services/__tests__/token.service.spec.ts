import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import { TokenService } from '../token.service';
import { INJECTION_TOKENS } from '../../../common/constants/injection_token';

// ── Mock fs pour éviter la lecture d'un vrai fichier .pem ──────────────────────
jest.mock('fs');

describe('TokenService', () => {
  let service: TokenService;
  let jwtService: jest.Mocked<Pick<JwtService, 'sign'>>;
  let tokenRepo: any;

  const mockUser = {
    id:    'user-uuid-1',
    email: 'test@quickeats.com',
    roles: [{ role: 'CLIENT' }],
  };

  const mockStoredToken = {
    id:        'token-uuid-1',
    userId:    'user-uuid-1',
    tokenHash: 'abc123hash',
    revokedAt: null,
    expiresAt: new Date(Date.now() + 60 * 60 * 1000), // +1h
    user:      mockUser,
  };

  beforeEach(async () => {
    // Simule la lecture du fichier PEM
    (fs.readFileSync as jest.Mock).mockReturnValue('-----BEGIN RSA PRIVATE KEY-----\nfake\n-----END RSA PRIVATE KEY-----');

    jwtService  = { sign: jest.fn().mockReturnValue('signed-access-token') };
    tokenRepo   = {
      save:              jest.fn().mockResolvedValue(mockStoredToken),
      findByHash:        jest.fn().mockResolvedValue(mockStoredToken),
      revoke:            jest.fn().mockResolvedValue(undefined),
      revokeAllByUserId: jest.fn().mockResolvedValue(undefined),
    };

    const configMap: Record<string, string> = {
      JWT_PRIVATE_KEY_PATH: './keys/private.pem',
      JWT_ACCESS_EXPIRY:    '900',
      JWT_REFRESH_EXPIRY:   '604800',
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TokenService,
        { provide: JwtService,    useValue: jwtService },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, def?: string) => configMap[key] ?? def),
          },
        },
        { provide: INJECTION_TOKENS.TOKEN_REPOSITORY, useValue: tokenRepo },
      ],
    }).compile();

    service = module.get<TokenService>(TokenService);
  });

  // ── generateTokenPair ───────────────────────────────────────────────────────
  describe('generateTokenPair', () => {
    it('doit retourner un accessToken signé et un refreshToken aléatoire', async () => {
      const result = await service.generateTokenPair(mockUser as any);

      expect(result.accessToken).toBe('signed-access-token');
      expect(typeof result.refreshToken).toBe('string');
      expect(result.refreshToken.length).toBeGreaterThan(32);
    });

    it('doit inclure sub, email et roles dans le payload JWT', async () => {
      await service.generateTokenPair(mockUser as any);

      expect(jwtService.sign).toHaveBeenCalledWith(
        { sub: mockUser.id, email: mockUser.email, roles: ['CLIENT'] },
        expect.objectContaining({ algorithm: 'RS256' }),
      );
    });

    it('doit sauvegarder le hash du refresh token en BDD (jamais le token brut)', async () => {
      await service.generateTokenPair(mockUser as any);

      expect(tokenRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          userId:    mockUser.id,
          tokenHash: expect.any(String),
          expiresAt: expect.any(Date),
        }),
      );
      // Le tokenHash sauvegardé ne doit PAS être le token brut
      const savedArg = tokenRepo.save.mock.calls[0][0];
      expect(savedArg.tokenHash).not.toBe(savedArg.refreshToken);
    });

    it('doit générer un refreshToken différent à chaque appel (entropie)', async () => {
      const r1 = await service.generateTokenPair(mockUser as any);
      const r2 = await service.generateTokenPair(mockUser as any);
      expect(r1.refreshToken).not.toBe(r2.refreshToken);
    });
  });

  // ── verifyRefreshToken ──────────────────────────────────────────────────────
  describe('verifyRefreshToken', () => {
    it('doit retourner le token stocké si valide', async () => {
      const result = await service.verifyRefreshToken('valid-raw-token');

      expect(tokenRepo.findByHash).toHaveBeenCalledWith(expect.any(String));
      expect(result).toBe(mockStoredToken);
    });

    it('doit retourner null si le token n\'existe pas en BDD', async () => {
      tokenRepo.findByHash.mockResolvedValue(null);
      expect(await service.verifyRefreshToken('unknown')).toBeNull();
    });

    it('doit retourner null si le token est révoqué (revokedAt non null)', async () => {
      tokenRepo.findByHash.mockResolvedValue({ ...mockStoredToken, revokedAt: new Date() });
      expect(await service.verifyRefreshToken('revoked')).toBeNull();
    });

    it('doit retourner null si le token est expiré', async () => {
      tokenRepo.findByHash.mockResolvedValue({
        ...mockStoredToken,
        expiresAt: new Date(Date.now() - 1000), // passé
      });
      expect(await service.verifyRefreshToken('expired')).toBeNull();
    });

    it('doit hasher le token brut avant de l\'envoyer au repo', async () => {
      await service.verifyRefreshToken('my-raw-token');

      const calledHash = tokenRepo.findByHash.mock.calls[0][0];
      // Le hash doit être une chaîne hex SHA-256 (64 chars), pas le token brut
      expect(calledHash).toMatch(/^[a-f0-9]{64}$/);
      expect(calledHash).not.toBe('my-raw-token');
    });
  });

  // ── revokeRefreshToken ──────────────────────────────────────────────────────
  describe('revokeRefreshToken', () => {
    it('doit appeler repo.revoke avec le hash SHA-256 du token', async () => {
      await service.revokeRefreshToken('some-raw-token');

      const calledHash = tokenRepo.revoke.mock.calls[0][0];
      expect(calledHash).toMatch(/^[a-f0-9]{64}$/);
    });

    it('ne doit PAS exposer le token brut au repo', async () => {
      await service.revokeRefreshToken('secret-token');
      expect(tokenRepo.revoke).not.toHaveBeenCalledWith('secret-token');
    });
  });

  it('doit utiliser l\'expiry par défaut (900s) si JWT_ACCESS_EXPIRY absent de la config', async () => {
  // Reconstruire le service SANS JWT_ACCESS_EXPIRY dans la config
  const configWithoutExpiry: Record<string, string> = {
    JWT_PRIVATE_KEY_PATH: './keys/private.pem',
    // JWT_ACCESS_EXPIRY intentionnellement absent
    JWT_REFRESH_EXPIRY: '604800',
  };

  const module = await Test.createTestingModule({
    providers: [
      TokenService,
      { provide: JwtService, useValue: jwtService },
      {
        provide: ConfigService,
        useValue: {
          // Simule ConfigService.get(key, defaultValue) :
          // retourne undefined si la clé est absente → le service utilise le default '900'
          get: jest.fn((key: string, def?: string) => configWithoutExpiry[key] ?? def),
        },
      },
      { provide: INJECTION_TOKENS.TOKEN_REPOSITORY, useValue: tokenRepo },
    ],
  }).compile();

  const serviceWithDefaults = module.get<TokenService>(TokenService);
  const result = await serviceWithDefaults.generateTokenPair(mockUser as any);

  // Le service ne doit pas planter et doit retourner les tokens normalement
  expect(result.accessToken).toBeDefined();
  expect(result.refreshToken).toBeDefined();

  // La signature doit avoir utilisé '900s' comme expiresIn (valeur par défaut)
  expect(jwtService.sign).toHaveBeenCalledWith(
    expect.any(Object),
    expect.objectContaining({ expiresIn: '900s' }),
  );
});

  // ── revokeAllUserTokens ─────────────────────────────────────────────────────
  describe('revokeAllUserTokens', () => {
    it('doit déléguer à repo.revokeAllByUserId avec le userId', async () => {
      await service.revokeAllUserTokens('user-uuid-1');
      expect(tokenRepo.revokeAllByUserId).toHaveBeenCalledWith('user-uuid-1');
    });
  });
});