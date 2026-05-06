import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { IsStrongPassword } from '../is-strong-password.validator';

class TestDto {
  @IsStrongPassword()
  password: string;
}

async function validatePassword(password: string) {
  const obj = plainToInstance(TestDto, { password });
  return validate(obj);
}

describe('IsStrongPasswordConstraint', () => {
  it(' doit accepter un mot de passe fort', async () => {
    const errors = await validatePassword('Test1234!');
    expect(errors).toHaveLength(0);
  });

  it(' doit accepter des caractères spéciaux variés', async () => {
    expect(await validatePassword('Pass1234@')).toHaveLength(0);
    expect(await validatePassword('Pass1234#')).toHaveLength(0);
    expect(await validatePassword('Pass1234$')).toHaveLength(0);
  });

  it(' doit refuser un mdp sans majuscule', async () => {
    const errors = await validatePassword('test1234!');
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].constraints?.isStrongPassword).toContain('uppercase');
  });

  it(' doit refuser un mdp sans minuscule', async () => {
    const errors = await validatePassword('TEST1234!');
    expect(errors[0].constraints?.isStrongPassword).toContain('lowercase');
  });

  it(' doit refuser un mdp sans chiffre', async () => {
    const errors = await validatePassword('TestPass!');
    expect(errors[0].constraints?.isStrongPassword).toContain('number');
  });

  it(' doit refuser un mdp sans caractère spécial', async () => {
    const errors = await validatePassword('Test1234');
    expect(errors[0].constraints?.isStrongPassword).toContain('special');
  });

  it(' doit refuser un mdp trop court (< 8 chars)', async () => {
    const errors = await validatePassword('Te1!');
    expect(errors[0].constraints?.isStrongPassword).toContain('8 characters');
  });

  it(' doit refuser une valeur non-string', async () => {
    const errors = await validatePassword(null as any);
    expect(errors.length).toBeGreaterThan(0);
  });
});