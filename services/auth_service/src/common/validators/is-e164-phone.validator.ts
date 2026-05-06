import {
  registerDecorator,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

@ValidatorConstraint({ name: 'isE164Phone', async: false })
export class IsE164PhoneConstraint implements ValidatorConstraintInterface {
  // E.164 : commence par +, suivi de 7 à 15 chiffres
  private readonly E164_REGEX = /^\+[1-9]\d{6,14}$/;

  validate(value: string): boolean {
    if (!value) return true; // champ optionnel — géré par @IsOptional()
    return this.E164_REGEX.test(value);
  }

  defaultMessage(): string {
    return 'Phone number must be in E.164 format (e.g. +261341234567).';
  }
}

export function IsE164Phone(options?: ValidationOptions) {
  return (object: object, propertyName: string) =>
    registerDecorator({
      target: object.constructor,
      propertyName,
      options,
      constraints: [],
      validator: IsE164PhoneConstraint,
    });
}