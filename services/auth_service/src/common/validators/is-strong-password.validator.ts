import {
  registerDecorator,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

@ValidatorConstraint({ name: 'isStrongPassword', async: false })
export class IsStrongPasswordConstraint implements ValidatorConstraintInterface {
  // Règles : ≥8 chars, 1 maj, 1 min, 1 chiffre, 1 spécial
  private readonly rules = [
    { regex: /.{8,}/, message: 'at least 8 characters' },
    { regex: /[A-Z]/, message: 'at least one uppercase letter' },
    { regex: /[a-z]/, message: 'at least one lowercase letter' },
    { regex: /[0-9]/, message: 'at least one number' },
    { regex: /[^A-Za-z0-9]/, message: 'at least one special character (!@#$%...)' },
  ];

  private failed: string[] = [];

  validate(value: string): boolean {
    if (typeof value !== 'string') return false;
    this.failed = this.rules.filter((r) => !r.regex.test(value)).map((r) => r.message);
    return this.failed.length === 0;
  }

  defaultMessage(): string {
    return `Password is too weak. It must contain: ${this.failed.join(', ')}.`;
  }
}

export function IsStrongPassword(options?: ValidationOptions) {
  return (object: object, propertyName: string) =>
    registerDecorator({
      target:  object.constructor,
      propertyName,
      options,
      constraints: [],
      validator: IsStrongPasswordConstraint,
    });
}