import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { IsOptional } from 'class-validator';
import { IsE164Phone } from '../is-e164-phone.validator';

class TestDto {
  @IsOptional()
  @IsE164Phone()
  phone?: string;
}

async function validatePhone(phone: any) {
  const obj = plainToInstance(TestDto, { phone });
  return validate(obj);
}

describe('IsE164PhoneConstraint', () => {
  it(' doit accepter un numéro E.164 malgache', async () => {
    expect(await validatePhone('+261341234567')).toHaveLength(0);
  });

  it('doit accepter d\'autres formats E.164 internationaux', async () => {
    expect(await validatePhone('+33612345678')).toHaveLength(0);
    expect(await validatePhone('+12125551234')).toHaveLength(0);
  });

  it(' doit accepter undefined (champ optionnel)', async () => {
    expect(await validatePhone(undefined)).toHaveLength(0);
  });

  it(' doit refuser un numéro sans +', async () => {
    const errors = await validatePhone('261341234567');
    expect(errors[0].constraints?.isE164Phone).toContain('E.164');
  });

  it(' doit refuser un numéro trop court', async () => {
    const errors = await validatePhone('+123');
    expect(errors.length).toBeGreaterThan(0);
  });

  it(' doit refuser un numéro avec lettres', async () => {
    const errors = await validatePhone('+261ABC12345');
    expect(errors.length).toBeGreaterThan(0);
  });

  it(' doit accepter une chaîne vide (branche falsy explicite)', async () => {
    expect(await validatePhone('')).toHaveLength(0);
  });

  it(' doit refuser un numéro avec espaces', async () => {
    const errors = await validatePhone('+261 34 123 45 67');
    expect(errors.length).toBeGreaterThan(0);
  });
});