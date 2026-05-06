import { Test, TestingModule } from '@nestjs/testing';
import { PasswordService } from '../password.service';

describe('PasswordService', () => {
  let service: PasswordService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [PasswordService],
    }).compile();

    service = module.get<PasswordService>(PasswordService);
  });

  describe('hash', () => {
    it('doit retourner un hash différent du mot de passe original', async () => {
      const hash = await service.hash('Test1234!');
      expect(hash).not.toBe('Test1234!');
    });

    it('doit produire un hash différent à chaque appel (salt aléatoire)', async () => {
      const hash1 = await service.hash('Test1234!');
      const hash2 = await service.hash('Test1234!');
      expect(hash1).not.toBe(hash2);
    });
  });

  describe('compare', () => {
    it('doit retourner true pour un mot de passe correct', async () => {
      const hash = await service.hash('Test1234!');
      const result = await service.compare('Test1234!', hash);
      expect(result).toBe(true);
    });

    it('doit retourner false pour un mot de passe incorrect', async () => {
      const hash = await service.hash('Test1234!');
      const result = await service.compare('WrongPass!', hash);
      expect(result).toBe(false);
    });

    it('doit retourner false si le hash est vide', async () => {
      const result = await service.compare('Test1234!', '');
      expect(result).toBe(false);
    });
  });
});