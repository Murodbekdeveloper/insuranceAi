export function stripAndUppercase(value: unknown): unknown {
  return typeof value === 'string'
    ? value.replace(/\s+/g, '').toUpperCase()
    : value;
}
