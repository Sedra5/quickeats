import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { RegisterDto } from '../../../auth/dto/register.dto';
import { Role } from '../../../users/enum/role.enum';

const validPayload = {
  email:     'john.doe@quickeats.com',
  password:  'Test1234!',
  firstName: 'John',
  lastName:  'Doe',
  role:      Role.CLIENT,
};

async function validateDto(data: object) {
  const obj = plainToInstance(RegisterDto, data);
  return validate(obj);
}

describe('RegisterDto', () => {
  it(' doit accepter un payload valide complet', async () => {
    expect(await validateDto(validPayload)).toHaveLength(0);
  });

  it(' doit accepter sans phone (optionnel)', async () => {
    const { ...noPhone } = validPayload;
    expect(await validateDto(noPhone)).toHaveLength(0);
  });

  it(' doit normaliser l\'email en minuscules', async () => {
    const obj = plainToInstance(RegisterDto, { ...validPayload, email: 'JOHN@QUICKEATS.COM' });
    expect(obj.email).toBe('john@quickeats.com');
  });

  it(' doit trimmer les espaces du firstName/lastName', async () => {
    const obj = plainToInstance(RegisterDto, { ...validPayload, firstName: '  John  ', lastName: '  Doe  ' });
    expect(obj.firstName).toBe('John');
    expect(obj.lastName).toBe('Doe');
  });

  it(' doit refuser un email invalide', async () => {
    const errors = await validateDto({ ...validPayload, email: 'not-an-email' });
    expect(errors.some((e) => e.property === 'email')).toBe(true);
  });

  it(' doit refuser un email trop long (> 255 chars)', async () => {
    const errors = await validateDto({ ...validPayload, email: 'a'.repeat(250) + '@b.com' });
    expect(errors.some((e) => e.property === 'email')).toBe(true);
  });

  it(' doit refuser un mot de passe faible', async () => {
    const errors = await validateDto({ ...validPayload, password: 'weakpass' });
    expect(errors.some((e) => e.property === 'password')).toBe(true);
  });

  it(' doit refuser un firstName trop court (< 2 chars)', async () => {
    const errors = await validateDto({ ...validPayload, firstName: 'J' });
    expect(errors.some((e) => e.property === 'firstName')).toBe(true);
  });

  it(' doit refuser un firstName avec chiffres', async () => {
    const errors = await validateDto({ ...validPayload, firstName: 'John123' });
    expect(errors.some((e) => e.property === 'firstName')).toBe(true);
  });

  it('doit refuser un phone mal formaté', async () => {
    const errors = await validateDto({ ...validPayload, phone: '0341234567' });
    expect(errors.some((e) => e.property === 'phone')).toBe(true);
  });

  it(' doit refuser un rôle inconnu', async () => {
    const errors = await validateDto({ ...validPayload, role: 'SUPERADMIN' });
    expect(errors.some((e) => e.property === 'role')).toBe(true);
  });

  it(' doit refuser un payload vide', async () => {
    const errors = await validateDto({});
    expect(errors.length).toBeGreaterThan(3);
  });
});