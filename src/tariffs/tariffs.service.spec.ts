import { NotFoundException } from '@nestjs/common';
import { TariffsService } from './tariffs.service';
import { DEFAULT_TARIFFS } from './tariff-keys';

type AnyFn = jest.Mock;

function createPrismaMock() {
  return {
    tariffRate: {
      findMany: jest.fn() as AnyFn,
      findUnique: jest.fn() as AnyFn,
      update: jest.fn() as AnyFn,
    },
  };
}

describe('TariffsService', () => {
  let service: TariffsService;
  let prisma: ReturnType<typeof createPrismaMock>;

  beforeEach(() => {
    prisma = createPrismaMock();
    service = new TariffsService(prisma as any);
  });

  describe('getTariffMap', () => {
    it('returns default tariffs when DB is empty', async () => {
      prisma.tariffRate.findMany.mockResolvedValue([]);

      const map = await service.getTariffMap();
      for (const t of DEFAULT_TARIFFS) {
        expect(map[t.key]).toBe(t.value);
      }
    });

    it('overrides defaults with DB values', async () => {
      prisma.tariffRate.findMany.mockResolvedValue([
        { key: 'bazaviy-stavka-yengil-avto', value: 0.003 },
      ]);

      const map = await service.getTariffMap();
      expect(map['bazaviy-stavka-yengil-avto']).toBe(0.003);
    });
  });

  describe('findAll', () => {
    it('returns DB rows when available', async () => {
      const rows = [{ key: 'k1', value: 1.0 }];
      prisma.tariffRate.findMany.mockResolvedValue(rows);

      const result = await service.findAll();
      expect(result).toEqual(rows);
    });

    it('falls back to DEFAULT_TARIFFS when DB is empty', async () => {
      prisma.tariffRate.findMany.mockResolvedValue([]);

      const result = await service.findAll();
      expect(result).toEqual(DEFAULT_TARIFFS);
    });
  });

  describe('update', () => {
    it('updates an existing tariff', async () => {
      prisma.tariffRate.findUnique.mockResolvedValue({ key: 'k1', value: 1.0 });
      prisma.tariffRate.update.mockResolvedValue({ key: 'k1', value: 1.5 });

      const result = await service.update('k1', 1.5);
      expect(result.value).toBe(1.5);
    });

    it('throws NotFoundException for non-existing key', async () => {
      prisma.tariffRate.findUnique.mockResolvedValue(null);
      await expect(service.update('unknown', 1.0)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
