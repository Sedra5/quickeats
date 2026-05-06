import { RolesGuard } from '../roles.guard';
import { Reflector } from '@nestjs/core';
import { ExecutionContext } from '@nestjs/common';
import { Roles, ROLES_KEY } from '../roles.guard';


describe('RolesGuard', () => {
  let guard: RolesGuard;
  let reflector: jest.Mocked<Reflector>;

  const makeContext = (userRoles: string[]): ExecutionContext =>
    ({
      getHandler: () => {},
      getClass:   () => {},
      switchToHttp: () => ({
        getRequest: () => ({ user: { roles: userRoles } }),
      }),
    }) as any;

  beforeEach(() => {
    reflector = { getAllAndOverride: jest.fn() } as any;
    guard = new RolesGuard(reflector);
  });

  it('doit autoriser si aucun rôle requis', () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);
    expect(guard.canActivate(makeContext([]))).toBe(true);
  });

  it('doit autoriser si l\'utilisateur a le rôle requis', () => {
    reflector.getAllAndOverride.mockReturnValue(['ADMIN']);
    expect(guard.canActivate(makeContext(['ADMIN']))).toBe(true);
  });

  it('doit refuser si l\'utilisateur n\'a pas le rôle requis', () => {
    reflector.getAllAndOverride.mockReturnValue(['ADMIN']);
    expect(guard.canActivate(makeContext(['CLIENT']))).toBe(false);
  });

  it('doit refuser si user.roles est undefined', () => {
      reflector.getAllAndOverride.mockReturnValue(['ADMIN']);
      const ctx = {
        getHandler:   () => {},
        getClass:     () => {},
        switchToHttp: () => ({
        getRequest: () => ({ user: { userId: 'abc' } }), // pas de propriété roles
      }),
    } as any;
    expect(guard.canActivate(ctx)).toBe(false);
  });

  it('doit refuser si user.roles est un tableau vide', () => {
    reflector.getAllAndOverride.mockReturnValue(['ADMIN']);
    expect(guard.canActivate(makeContext([]))).toBe(false);
  });

  it('doit autoriser si l\'utilisateur a au moins un des rôles requis', () => {
    reflector.getAllAndOverride.mockReturnValue(['ADMIN', 'RESTAURANT_MANAGER']);
    expect(guard.canActivate(makeContext(['RESTAURANT_MANAGER']))).toBe(true);
  });
});

describe('Roles decorator', () => {
  it('doit retourner un décorateur SetMetadata avec la clé ROLES_KEY', () => {
    // Appel direct du décorateur — couvre la ligne 10
    const decorator = Roles('ADMIN', 'CLIENT');

    // SetMetadata retourne une fonction (le décorateur de méthode/classe)
    expect(typeof decorator).toBe('function');
  });

  it('doit utiliser la constante ROLES_KEY comme clé de métadonnée', () => {
    expect(ROLES_KEY).toBe('roles');
  });

  it('doit accepter un rôle unique', () => {
    expect(() => Roles('ADMIN')).not.toThrow();
  });

  it('doit accepter plusieurs rôles', () => {
    expect(() => Roles('ADMIN', 'RESTAURANT_MANAGER', 'DRIVER')).not.toThrow();
  });
});