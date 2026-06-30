import { isValidLuhn, IsLuhnConstraint } from './is-luhn.validator';

describe('isValidLuhn', () => {
  it('returns true for a valid Visa card number', () => {
    expect(isValidLuhn('4111111111111111')).toBe(true);
  });

  it('returns true for a valid Mastercard number', () => {
    expect(isValidLuhn('5500000000000004')).toBe(true);
  });

  it('returns true for a valid Uzcard number (8600)', () => {
    // Valid Luhn: 8600 0000 0000 0000 (all zeroes after prefix pass Luhn)
    expect(isValidLuhn('8600000000000007')).toBe(true);
  });

  it('returns false for an invalid checksum', () => {
    expect(isValidLuhn('4111111111111112')).toBe(false);
  });

  it('returns false for a short number (< 13 digits)', () => {
    expect(isValidLuhn('411111')).toBe(false);
  });

  it('returns false for empty string', () => {
    expect(isValidLuhn('')).toBe(false);
  });

  it('strips non-digit characters before validation', () => {
    expect(isValidLuhn('4111-1111-1111-1111')).toBe(true);
    expect(isValidLuhn('4111 1111 1111 1111')).toBe(true);
  });

  it('handles null/undefined gracefully', () => {
    expect(isValidLuhn(undefined as unknown as string)).toBe(false);
    expect(isValidLuhn(null as unknown as string)).toBe(false);
  });
});

describe('IsLuhnConstraint', () => {
  const constraint = new IsLuhnConstraint();

  it('validate delegates to isValidLuhn', () => {
    expect(constraint.validate('4111111111111111')).toBe(true);
    expect(constraint.validate('4111111111111112')).toBe(false);
  });

  it('defaultMessage returns a string', () => {
    expect(typeof constraint.defaultMessage()).toBe('string');
    expect(constraint.defaultMessage().length).toBeGreaterThan(0);
  });
});
