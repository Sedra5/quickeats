import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { IsString } from 'class-validator';
import { Match } from '../match.validator';

class TestDto {
  @IsString()
  newPassword: string;

  @IsString()
  @Match('newPassword')
  confirmNewPassword: string;
}

async function validateMatch(data: object) {
  const obj = plainToInstance(TestDto, data);
  return validate(obj);
}

describe('MatchConstraint', () => {
  it(' doit accepter deux champs identiques', async () => {
    const errors = await validateMatch({
      newPassword:        'Test1234!',
      confirmNewPassword: 'Test1234!',
    });
    expect(errors).toHaveLength(0);
  });

  it(' doit refuser si les champs sont différents', async () => {
    const errors = await validateMatch({
      newPassword:        'Test1234!',
      confirmNewPassword: 'Different!',
    });
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].constraints?.match).toContain('confirmNewPassword');
  });

  it(' doit refuser si confirmNewPassword est vide', async () => {
    const errors = await validateMatch({
      newPassword:        'Test1234!',
      confirmNewPassword: '',
    });
    expect(errors.length).toBeGreaterThan(0);
  });
});