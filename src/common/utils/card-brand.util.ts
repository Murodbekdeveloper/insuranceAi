export function detectCardBrand(cardNumber: string): string {
  const d = cardNumber.replace(/\D/g, '');
  if (/^4/.test(d)) return 'VISA';
  if (/^5[1-5]/.test(d) || /^2[2-7]/.test(d)) return 'MASTERCARD';
  if (/^8600/.test(d)) return 'UZCARD';
  if (/^9860/.test(d)) return 'HUMO';
  return 'UNKNOWN';
}
