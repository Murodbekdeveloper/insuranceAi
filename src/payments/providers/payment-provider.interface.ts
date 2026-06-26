export interface PaymentResult {
  success: boolean;
  providerRef: string;
  message: string;
}

/**
 * To'lov provayderi — Adapter pattern. Keyinroq ClickPaymentProvider /
 * PaymeProvider shu interfeysni implement qiladi va faqat shu provider
 * almashtiriladi.
 */
export interface PaymentProvider {
  charge(cardId: string, amountTiyin: number): Promise<PaymentResult>;
  tokenizeCard(cardNumber: string): Promise<string>;
}

export const PAYMENT_PROVIDER = Symbol('PAYMENT_PROVIDER');
