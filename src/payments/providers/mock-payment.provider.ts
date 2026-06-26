import { Injectable, Logger } from '@nestjs/common';
import {
  PaymentProvider,
  PaymentResult,
} from './payment-provider.interface';

/**
 * Mock to'lov provayderi — 2s kechikish, ~95% muvaffaqiyat ehtimoli
 * (frontend xato holatini ham test qila olishi uchun).
 */
@Injectable()
export class MockPaymentProvider implements PaymentProvider {
  private readonly logger = new Logger(MockPaymentProvider.name);

  async charge(cardId: string, amountTiyin: number): Promise<PaymentResult> {
    await new Promise((r) => setTimeout(r, 2000));

    const success = Math.random() > 0.05;
    const providerRef = `mock_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;

    this.logger.log(
      `Charge ${amountTiyin} tiyin, card=${cardId} -> ${success ? 'SUCCESS' : 'DECLINED'}`,
    );

    return {
      success,
      providerRef,
      message: success ? "To'lov muvaffaqiyatli" : 'Karta tomonidan rad etildi',
    };
  }

  async tokenizeCard(cardNumber: string): Promise<string> {
    await new Promise((r) => setTimeout(r, 300));
    const last4 = cardNumber.replace(/\D/g, '').slice(-4);
    return `tok_${last4}_${Date.now()}`;
  }
}
