import {
  registerDecorator,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

export function isValidLuhn(value: string): boolean {
  const digits = (value ?? '').replace(/\D/g, '');
  if (digits.length < 13) return false;
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = parseInt(digits[i], 10);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

@ValidatorConstraint({ name: 'isLuhn', async: false })
export class IsLuhnConstraint implements ValidatorConstraintInterface {
  validate(value: string): boolean {
    return isValidLuhn(value);
  }
  defaultMessage(): string {
    return "Karta raqami noto'g'ri (Luhn tekshiruvidan o'tmadi)";
  }
}

export function IsLuhn(options?: ValidationOptions) {
  return function (object: object, propertyName: string): void {
    registerDecorator({
      target: object.constructor,
      propertyName,
      options,
      constraints: [],
      validator: IsLuhnConstraint,
    });
  };
}
