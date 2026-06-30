import { NotFoundException } from '@nestjs/common';
import { PaymentsService } from './payments.service';
import {
  InvalidPolicyStateException,
  PaymentDeclinedException,
} from '../common/exceptions/app.exceptions';

// Re-implement detectBrand to test it indirectly via addCard
// Also test it directly by importing the module
jest.mock('../policy-documents/policy-documents.service');

type AnyFn = jest.Mock;

function createPrismaMock() {
  return {
    savedCard: {
      findMany: jest.fn() as AnyFn,
      findFirst: jest.fn() as AnyFn,
      create: jest.fn() as AnyFn,
      delete: jest.fn() as AnyFn,
    },
    policy: {
      findFirst: jest.fn() as AnyFn,
      update: jest.fn() as AnyFn,
    },
    payment: {
      upsert: jest.fn() as AnyFn,
      update: jest.fn() as AnyFn,
    },
  };
}

function createProviderMock() {
  return {
    charge: jest.fn() as AnyFn,
    tokenizeCard: jest.fn() as AnyFn,
  };
}

function createDocsMock() {
  return {
    enqueueGeneration: jest.fn().mockResolvedValue(undefined) as AnyFn,
  };
}

describe('PaymentsService', () => {
  let service: PaymentsService;
  let prisma: ReturnType<typeof createPrismaMock>;
  let provider: ReturnType<typeof createProviderMock>;
  let docs: ReturnType<typeof createDocsMock>;

  beforeEach(() => {
    prisma = createPrismaMock();
    provider = createProviderMock();
    docs = createDocsMock();
    service = new PaymentsService(
      prisma as any,
      docs as any,
      provider,
    );
  });

  describe('listCards', () => {
    it('delegates to prisma.savedCard.findMany', async () => {
      const cards = [{ id: 'c1', brand: 'VISA', last4: '1111' }];
      prisma.savedCard.findMany.mockResolvedValue(cards);

      const result = await service.listCards('user-1');
      expect(result).toEqual(cards);
      expect(prisma.savedCard.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { userId: 'user-1' } }),
      );
    });
  });

  describe('addCard', () => {
    it('tokenizes card and saves with detected brand', async () => {
      provider.tokenizeCard.mockResolvedValue('tok_1111_123');
      prisma.savedCard.create.mockResolvedValue({
        id: 'c1',
        brand: 'VISA',
        last4: '1111',
      });

      await service.addCard('user-1', {
        cardNumber: '4111111111111111',
        holderName: 'John Doe',
        expMonth: 12,
        expYear: 2027,
        cvv: '123',
      });

      expect(provider.tokenizeCard).toHaveBeenCalledWith('4111111111111111');
      expect(prisma.savedCard.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            brand: 'VISA',
            last4: '1111',
            holderName: 'JOHN DOE',
          }),
        }),
      );
    });

    it('detects MASTERCARD brand', async () => {
      provider.tokenizeCard.mockResolvedValue('tok_0004_123');
      prisma.savedCard.create.mockResolvedValue({ id: 'c2' });

      await service.addCard('user-1', {
        cardNumber: '5500000000000004',
        holderName: 'Test',
        expMonth: 1,
        expYear: 2028,
        cvv: '456',
      });

      expect(prisma.savedCard.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ brand: 'MASTERCARD' }),
        }),
      );
    });

    it('detects UZCARD brand', async () => {
      provider.tokenizeCard.mockResolvedValue('tok_6478_123');
      prisma.savedCard.create.mockResolvedValue({ id: 'c3' });

      await service.addCard('user-1', {
        cardNumber: '8600495834216478',
        holderName: 'Test',
        expMonth: 6,
        expYear: 2026,
        cvv: '789',
      });

      expect(prisma.savedCard.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ brand: 'UZCARD' }),
        }),
      );
    });

    it('detects HUMO brand', async () => {
      provider.tokenizeCard.mockResolvedValue('tok_0001_123');
      prisma.savedCard.create.mockResolvedValue({ id: 'c4' });

      await service.addCard('user-1', {
        cardNumber: '9860123456780001',
        holderName: 'Test',
        expMonth: 3,
        expYear: 2027,
        cvv: '321',
      });

      expect(prisma.savedCard.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ brand: 'HUMO' }),
        }),
      );
    });

    it('returns UNKNOWN for unrecognized card prefix', async () => {
      provider.tokenizeCard.mockResolvedValue('tok_0001_123');
      prisma.savedCard.create.mockResolvedValue({ id: 'c5' });

      await service.addCard('user-1', {
        cardNumber: '1234567890123456',
        holderName: 'Test',
        expMonth: 1,
        expYear: 2030,
        cvv: '654',
      });

      expect(prisma.savedCard.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ brand: 'UNKNOWN' }),
        }),
      );
    });
  });

  describe('removeCard', () => {
    it('deletes card if found and owned by user', async () => {
      prisma.savedCard.findFirst.mockResolvedValue({ id: 'c1', userId: 'u1' });
      prisma.savedCard.delete.mockResolvedValue({});

      const result = await service.removeCard('u1', 'c1');
      expect(result).toEqual({ removed: true });
    });

    it('throws NotFoundException if card not found', async () => {
      prisma.savedCard.findFirst.mockResolvedValue(null);
      await expect(service.removeCard('u1', 'c99')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('payForPolicy', () => {
    const mockPolicy = {
      id: 'p1',
      userId: 'u1',
      status: 'PENDING_PAYMENT',
      finalPremium: 192000,
    };
    const mockCard = { id: 'c1', userId: 'u1', tokenRef: 'tok_xxx' };
    const mockPayment = { id: 'pay1' };

    beforeEach(() => {
      prisma.policy.findFirst.mockResolvedValue(mockPolicy);
      prisma.savedCard.findFirst.mockResolvedValue(mockCard);
      prisma.payment.upsert.mockResolvedValue(mockPayment);
    });

    it('charges provider and updates policy to PAID on success', async () => {
      provider.charge.mockResolvedValue({
        success: true,
        providerRef: 'ref-1',
        message: 'ok',
      });
      prisma.payment.update.mockResolvedValue({});
      prisma.policy.update.mockResolvedValue({
        ...mockPolicy,
        status: 'PAID',
      });

      const result = await service.payForPolicy('u1', 'p1', 'c1');

      expect(provider.charge).toHaveBeenCalledWith('tok_xxx', 19200000);
      expect(prisma.policy.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'PAID' }),
        }),
      );
      expect(docs.enqueueGeneration).toHaveBeenCalledWith('p1');
      expect(result.status).toBe('PAID');
    });

    it('throws PaymentDeclinedException when provider declines', async () => {
      provider.charge.mockResolvedValue({
        success: false,
        providerRef: 'ref-2',
        message: 'declined',
      });
      prisma.payment.update.mockResolvedValue({});

      await expect(
        service.payForPolicy('u1', 'p1', 'c1'),
      ).rejects.toBeInstanceOf(PaymentDeclinedException);
    });

    it('throws NotFoundException if policy not found', async () => {
      prisma.policy.findFirst.mockResolvedValue(null);
      await expect(
        service.payForPolicy('u1', 'p99', 'c1'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('throws InvalidPolicyStateException if not PENDING_PAYMENT', async () => {
      prisma.policy.findFirst.mockResolvedValue({
        ...mockPolicy,
        status: 'DRAFT',
      });
      await expect(
        service.payForPolicy('u1', 'p1', 'c1'),
      ).rejects.toBeInstanceOf(InvalidPolicyStateException);
    });

    it('throws NotFoundException if card not found', async () => {
      prisma.savedCard.findFirst.mockResolvedValue(null);
      await expect(
        service.payForPolicy('u1', 'p1', 'c99'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
