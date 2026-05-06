
jest.setTimeout(30000);

import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';

import { AuthController } from '../src/auth/auth.controller';
import { HealthController } from '../src/health/health.controller';
import { JwtAuthGuard } from '../src/auth/guards/jwt_auth.guard';
import { INJECTION_TOKENS } from '../src/common/constants/injection_token';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import {
  EmailAlreadyExistsException,
  InvalidCredentialsException,
  AccountDisabledException,
  InvalidRefreshTokenException,
  MissingRefreshTokenException,
  UserNotFoundException,
  WrongCurrentPasswordException,
  SamePasswordException,
} from '../src/common/exceptions/auth.exceptions';
import { Role } from '../src/users/enum/role.enum';
import { UnauthorizedException } from '@nestjs/common';

// ── Utilisateur simulé pour les routes protégées ──────────────────────────────
const MOCK_JWT_USER = {
  userId: 'user-uuid-1',
  email:  'test@quickeats.com',
  roles:  [Role.CLIENT],
};

// ── Mock du AuthService ───────────────────────────────────────────────────────
const mockAuthService = {
  register:       jest.fn(),
  login:          jest.fn(),
  refresh:        jest.fn(),
  logout:         jest.fn(),
  getProfile:     jest.fn(),
  changePassword: jest.fn(),
};

// ── Mock du JwtAuthGuard ──────────────────────────────────────────────────────
// Simule le comportement réel : Bearer valid-token → authentifié, sinon 401.
const mockJwtGuard = {
  canActivate: (context: any): boolean => {
    const req = context.switchToHttp().getRequest();
    const auth: string | undefined = req.headers.authorization;

    if (!auth?.startsWith('Bearer ')) {
      throw new UnauthorizedException(); 
    }

    if (auth.split(' ')[1] === 'valid-token') {
      req.user = MOCK_JWT_USER;
      return true;
    }

    throw new UnauthorizedException(); 
  },
};


// ── Helpers ───────────────────────────────────────────────────────────────────
const validRegisterBody = {
  email:     'john.doe@quickeats.com',
  password:  'Test1234!',
  firstName: 'John',
  lastName:  'Doe',
  role:      Role.CLIENT,
};

// ── Suite principale ──────────────────────────────────────────────────────────
describe('Auth (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [AuthController, HealthController],
      providers: [
        { provide: INJECTION_TOKENS.AUTH_SERVICE, useValue: mockAuthService },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue(mockJwtGuard)
      .compile();

    app = moduleFixture.createNestApplication();

    // Même configuration que src/main.ts
    app.useGlobalFilters(
      new AllExceptionsFilter(),
      new HttpExceptionFilter(),
    );
    app.useGlobalPipes(new ValidationPipe({
      whitelist:            true,
      forbidNonWhitelisted: true,
      transform:            true,
      errorHttpStatusCode:  422,
    }));

    await app.init();
  }, 30000);

  afterAll(async () => {
    if (app) await app.close();
  });

  beforeEach(() => jest.clearAllMocks());

  // ── GET /health ─────────────────────────────────────────────────────────────
  describe('GET /health', () => {
    it('200 — doit retourner status ok', async () => {
      const res = await request(app.getHttpServer()).get('/health');

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        status:  'ok',
        service: 'auth_service',
      });
      expect(res.body.timestamp).toBeDefined();
    });
  });

  // ── POST /auth/register ─────────────────────────────────────────────────────
  describe('POST /auth/register', () => {
    it('201 — doit créer un utilisateur', async () => {
      mockAuthService.register.mockResolvedValue({
        message: 'User registered successfully',
        userId:  'user-uuid-1',
      });

      const res = await request(app.getHttpServer())
        .post('/auth/register')
        .send(validRegisterBody);

      expect(res.status).toBe(201);
      expect(res.body.userId).toBe('user-uuid-1');
      expect(mockAuthService.register).toHaveBeenCalledTimes(1);
    });

    it('409 — EMAIL_ALREADY_EXISTS', async () => {
      mockAuthService.register.mockRejectedValue(new EmailAlreadyExistsException());

      const res = await request(app.getHttpServer())
        .post('/auth/register')
        .send(validRegisterBody);

      expect(res.status).toBe(409);
      expect(res.body.error).toBe('EMAIL_ALREADY_EXISTS');
      expect(res.body.path).toBe('/auth/register');
      expect(res.body.timestamp).toBeDefined();
    });

    it('422 — email invalide', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/register')
        .send({ ...validRegisterBody, email: 'not-an-email' });

      expect(res.status).toBe(422);
      expect(res.body.message).toBeInstanceOf(Array);
      // Le service ne doit pas être appelé — la validation coupe avant
      expect(mockAuthService.register).not.toHaveBeenCalled();
    });

    it('422 — mot de passe trop faible', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/register')
        .send({ ...validRegisterBody, password: 'weakpassword' });

      expect(res.status).toBe(422);
      expect(mockAuthService.register).not.toHaveBeenCalled();
    });

    it('422 — firstName avec chiffres', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/register')
        .send({ ...validRegisterBody, firstName: 'John123' });

      expect(res.status).toBe(422);
    });

    it('422 — phone mal formaté (pas E.164)', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/register')
        .send({ ...validRegisterBody, phone: '0341234567' });

      expect(res.status).toBe(422);
    });

    it('422 — rôle inconnu', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/register')
        .send({ ...validRegisterBody, role: 'SUPERADMIN' });

      expect(res.status).toBe(422);
    });

    it('422 — champ inconnu rejeté (forbidNonWhitelisted)', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/register')
        .send({ ...validRegisterBody, isAdmin: true });

      expect(res.status).toBe(422);
    });

    it('422 — body vide', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/register')
        .send({});

      expect(res.status).toBe(422);
      expect(res.body.message).toBeInstanceOf(Array);
      expect(res.body.message.length).toBeGreaterThan(3);
    });
  });

  // ── POST /auth/login ────────────────────────────────────────────────────────
  describe('POST /auth/login', () => {
    const loginBody = { email: 'test@quickeats.com', password: 'Test1234!' };

    it('201 — doit retourner accessToken, refreshToken et les infos user', async () => {
      mockAuthService.login.mockResolvedValue({
        accessToken:  'access-jwt',
        refreshToken: 'refresh-raw',
        user: { id: 'uuid-1', email: loginBody.email, roles: [Role.CLIENT] },
      });

      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send(loginBody);

      expect(res.status).toBe(201);
      expect(res.body.accessToken).toBeDefined();
      expect(res.body.refreshToken).toBeDefined();
      expect(res.body.user).not.toHaveProperty('passwordHash');
    });

    it('401 — INVALID_CREDENTIALS si utilisateur inexistant', async () => {
      mockAuthService.login.mockRejectedValue(new InvalidCredentialsException());

      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send(loginBody);

      expect(res.status).toBe(401);
      expect(res.body.error).toBe('INVALID_CREDENTIALS');
    });

    it('403 — ACCOUNT_DISABLED si le compte est désactivé', async () => {
      mockAuthService.login.mockRejectedValue(new AccountDisabledException());

      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send(loginBody);

      expect(res.status).toBe(403);
      expect(res.body.error).toBe('ACCOUNT_DISABLED');
    });

    it('422 — body sans email', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ password: 'Test1234!' });

      expect(res.status).toBe(422);
      expect(mockAuthService.login).not.toHaveBeenCalled();
    });

    it('422 — password vide', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'test@quickeats.com', password: '' });

      expect(res.status).toBe(422);
    });
  });

  // ── POST /auth/refresh ──────────────────────────────────────────────────────
  describe('POST /auth/refresh', () => {
    it('201 — doit retourner une nouvelle paire de tokens', async () => {
      mockAuthService.refresh.mockResolvedValue({
        accessToken:  'new-access-jwt',
        refreshToken: 'new-refresh-raw',
      });

      const res = await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refreshToken: 'old-refresh-token' });

      expect(res.status).toBe(201);
      expect(res.body.accessToken).toBeDefined();
    });

    it('400 — MISSING_REFRESH_TOKEN si le champ est absent', async () => {
      mockAuthService.refresh.mockRejectedValue(new MissingRefreshTokenException());

      const res = await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('MISSING_REFRESH_TOKEN');
    });

    it('401 — INVALID_REFRESH_TOKEN si le token est invalide', async () => {
      mockAuthService.refresh.mockRejectedValue(new InvalidRefreshTokenException());

      const res = await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refreshToken: 'expired-or-revoked' });

      expect(res.status).toBe(401);
      expect(res.body.error).toBe('INVALID_REFRESH_TOKEN');
    });
  });

  // ── POST /auth/logout ───────────────────────────────────────────────────────
  describe('POST /auth/logout', () => {
    it('401 — doit refuser sans JWT', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/logout')
        .send({ refreshToken: 'some-token' });

      expect(res.status).toBe(401);
    });

    it('201 — doit déconnecter avec un JWT valide', async () => {
      mockAuthService.logout.mockResolvedValue({ message: 'Logged out successfully' });

      const res = await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Authorization', 'Bearer valid-token')
        .send({ refreshToken: 'some-token' });

      expect(res.status).toBe(201);
      expect(res.body.message).toContain('Logged out');
    });
  });

  // ── GET /auth/me ────────────────────────────────────────────────────────────
  describe('GET /auth/me', () => {
    it('401 — doit refuser sans JWT', async () => {
      const res = await request(app.getHttpServer()).get('/auth/me');
      expect(res.status).toBe(401);
    });

    it('401 — doit refuser un JWT invalide', async () => {
      const res = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', 'Bearer bad-token');

      expect(res.status).toBe(401);
    });

    it('200 — doit retourner le profil avec un JWT valide', async () => {
      mockAuthService.getProfile.mockResolvedValue({
        id:         MOCK_JWT_USER.userId,
        email:      MOCK_JWT_USER.email,
        firstName:  'John',
        lastName:   'Doe',
        roles:      [Role.CLIENT],
      });

      const res = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(200);
      expect(res.body.email).toBe(MOCK_JWT_USER.email);
      expect(res.body).not.toHaveProperty('passwordHash');
      expect(mockAuthService.getProfile).toHaveBeenCalledWith(MOCK_JWT_USER.userId);
    });

    it('404 — USER_NOT_FOUND si l\'utilisateur a été supprimé', async () => {
      mockAuthService.getProfile.mockRejectedValue(new UserNotFoundException());

      const res = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(404);
      expect(res.body.error).toBe('USER_NOT_FOUND');
    });
  });

  // ── PATCH /auth/change-password ─────────────────────────────────────────────
  describe('PATCH /auth/change-password', () => {
    const changePasswordBody = {
      currentPassword:    'Test1234!',
      newPassword:        'NewPass5678!',
      confirmNewPassword: 'NewPass5678!',
    };

    it('401 — doit refuser sans JWT', async () => {
      const res = await request(app.getHttpServer())
        .patch('/auth/change-password')
        .send(changePasswordBody);

      expect(res.status).toBe(401);
    });

    it('200 — doit changer le mot de passe avec un JWT valide', async () => {
      mockAuthService.changePassword.mockResolvedValue({
        message: 'Password changed successfully. Please log in again.',
      });

      const res = await request(app.getHttpServer())
        .patch('/auth/change-password')
        .set('Authorization', 'Bearer valid-token')
        .send(changePasswordBody);

      expect(res.status).toBe(200);
      expect(mockAuthService.changePassword).toHaveBeenCalledWith(
        MOCK_JWT_USER.userId,
        expect.objectContaining({ newPassword: 'NewPass5678!' }),
      );
    });

    it('401 — WRONG_CURRENT_PASSWORD', async () => {
      mockAuthService.changePassword.mockRejectedValue(new WrongCurrentPasswordException());

      const res = await request(app.getHttpServer())
        .patch('/auth/change-password')
        .set('Authorization', 'Bearer valid-token')
        .send(changePasswordBody);

      expect(res.status).toBe(401);
      expect(res.body.error).toBe('WRONG_CURRENT_PASSWORD');
    });

    it('400 — SAME_PASSWORD', async () => {
      mockAuthService.changePassword.mockRejectedValue(new SamePasswordException());

      const res = await request(app.getHttpServer())
        .patch('/auth/change-password')
        .set('Authorization', 'Bearer valid-token')
        .send(changePasswordBody);

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('SAME_PASSWORD');
    });

    it('422 — nouveau mot de passe trop faible', async () => {
      const res = await request(app.getHttpServer())
        .patch('/auth/change-password')
        .set('Authorization', 'Bearer valid-token')
        .send({ ...changePasswordBody, newPassword: 'weak', confirmNewPassword: 'weak' });

      expect(res.status).toBe(422);
      expect(mockAuthService.changePassword).not.toHaveBeenCalled();
    });

    it('422 — confirmNewPassword ne correspond pas', async () => {
      const res = await request(app.getHttpServer())
        .patch('/auth/change-password')
        .set('Authorization', 'Bearer valid-token')
        .send({ ...changePasswordBody, confirmNewPassword: 'DifferentPass9!' });

      expect(res.status).toBe(422);
    });

    it('422 — currentPassword absent', async () => {
      const res = await request(app.getHttpServer())
        .patch('/auth/change-password')
        .set('Authorization', 'Bearer valid-token')
        .send({ newPassword: 'NewPass5678!', confirmNewPassword: 'NewPass5678!' });

      expect(res.status).toBe(422);
    });
  });
});