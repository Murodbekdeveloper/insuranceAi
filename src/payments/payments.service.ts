import {
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PolicyDocumentsService } from '../policy-documents/policy-documents.service';
import {
  InvalidPolicyStateException,
  PaymentDeclinedException,
} from '../common/exceptions/app.exceptions';
import {
  PAYMENT_PROVIDER,
  PaymentProvider,
} from './providers/payment-provider.interface';
import { AddCardDto } from './dto/add-card.dto';

function detectBrand(cardNumber: string): string {
  const d = cardNumber.replace(/\D/g, '');
  if (/^4/.test(d)) return 'VISA';
  if (/^5[1-5]/.test(d) || /^2[2-7]/.test(d)) return 'MASTERCARD';
  if (/^8600/.test(d)) return 'UZCARD';
  if (/^9860/.test(d)) return 'HUMO';
  return 'UNKNOWN';
}

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly docs: PolicyDocumentsService,
    @Inject(PAYMENT_PROVIDER) private readonly provider: PaymentProvider,
  ) {}

  async listCards(userId: string) {
    return this.prisma.savedCard.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        brand: true,
        last4: true,
        holderName: true,
        expMonth: true,
        expYear: true,
        createdAt: true,
      },
    });
  }

  async addCard(userId: string, dto: AddCardDto) {
    const tokenRef = await this.provider.tokenizeCard(dto.cardNumber);
    const last4 = dto.cardNumber.replace(/\D/g, '').slice(-4);

    return this.prisma.savedCard.create({
      data: {
        userId,
        brand: detectBrand(dto.cardNumber),
        last4,
        holderName: dto.holderName.toUpperCase(),
        expMonth: dto.expMonth,
        expYear: dto.expYear,
        tokenRef,
      },
      select: {
        id: true,
        brand: true,
        last4: true,
        holderName: true,
        expMonth: true,
        expYear: true,
        createdAt: true,
      },
    });
  }

  async removeCard(userId: string, cardId: string) {
    const card = await this.prisma.savedCard.findFirst({
      where: { id: cardId, userId },
    });
    if (!card) throw new NotFoundException('Karta topilmadi');
    await this.prisma.savedCard.delete({ where: { id: cardId } });
    return { removed: true };
  }

  /** Step 7 — to'lov. Muvaffaqiyatda policy PAID -> PDF queue -> CONFIRMED */
  async payForPolicy(userId: string, policyId: string, cardId: string) {
    const policy = await this.prisma.policy.findFirst({
      where: { id: policyId, userId },
    });
    if (!policy) throw new NotFoundException('Polis topilmadi');
    if (policy.status !== 'PENDING_PAYMENT') {
      throw new InvalidPolicyStateException(
        "Polis to'lovga tayyor emas (avval tasdiqlang)",
      );
    }

    const card = await this.prisma.savedCard.findFirst({
      where: { id: cardId, userId },
    });
    if (!card) throw new NotFoundException('Karta topilmadi');

    const amountTiyin = (policy.finalPremium ?? 0) * 100;

    const payment = await this.prisma.payment.upsert({
      where: { policyId },
      create: { policyId, cardId, amountTiyin, status: 'PENDING' },
      update: { cardId, amountTiyin, status: 'PENDING', providerRef: null },
    });

    const result = await this.provider.charge(card.tokenRef, amountTiyin);

    if (!result.success) {
      await this.prisma.payment.update({
        where: { id: payment.id },
        data: { status: 'FAILED', providerRef: result.providerRef },
      });
      throw new PaymentDeclinedException(result.message);
    }

    await this.prisma.payment.update({
      where: { id: payment.id },
      data: { status: 'SUCCESS', providerRef: result.providerRef },
    });

    const policyNumber = this.generatePolicyNumber();
    const updated = await this.prisma.policy.update({
      where: { id: policyId },
      data: { status: 'PAID', paidAt: new Date(), policyNumber },
      include: { drivers: true },
    });

    // PDF generatsiya queue'ga (Redis bo'lmasa sinxron fallback)
    await this.docs.enqueueGeneration(policyId);

    return updated;
  }

  private generatePolicyNumber(): string {
    const n = Math.floor(100000 + Math.random() * 900000);
    return `OSG-${new Date().getFullYear()}-${n}`;
  }
}
