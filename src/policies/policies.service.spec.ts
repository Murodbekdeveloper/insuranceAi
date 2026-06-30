import { NotFoundException } from '@nestjs/common';
import { PoliciesService } from './policies.service';
import {
  InvalidPolicyStateException,
  VehicleVerificationFailedException,
  InsufficientDriversException,
} from '../common/exceptions/app.exceptions';

type AnyFn = jest.Mock;

function createPrismaMock() {
  return {
    policy: {
      create: jest.fn() as AnyFn,
      findMany: jest.fn() as AnyFn,
      findFirst: jest.fn() as AnyFn,
      update: jest.fn() as AnyFn,
    },
  };
}

function createTariffsMock() {
  return {
    getTariffMap: jest.fn().mockResolvedValue({
      'bazaviy-stavka-yengil-avto': 0.002,
      'hudud-toshkent': 1.2,
      'hudud-andijon': 1.0,
      'haydovchi-cheklangan': 1.0,
      'haydovchi-cheklanmagan': 2.0,
      'muddat-12': 1.0,
      'muddat-6': 0.7,
      'norezident': 2.0,
      'avariya-tarixi': 1.0,
    }) as AnyFn,
  };
}

function createCalculatorMock() {
  return {
    calculate: jest.fn().mockReturnValue({
      insuredSum: 80_000_000,
      basePremium: 160_000,
      total: 192_000,
      totalTiyin: 19_200_000,
      lines: [],
    }) as AnyFn,
  };
}

function createVerificationMock() {
  return {
    verify: jest.fn().mockResolvedValue({
      valid: true,
      ownerMatch: true,
      message: 'OK',
    }) as AnyFn,
  };
}

function createDriversMock() {
  return {
    replaceForPolicy: jest.fn().mockResolvedValue(undefined) as AnyFn,
  };
}

describe('PoliciesService', () => {
  let service: PoliciesService;
  let prisma: ReturnType<typeof createPrismaMock>;
  let tariffs: ReturnType<typeof createTariffsMock>;
  let calculator: ReturnType<typeof createCalculatorMock>;
  let verification: ReturnType<typeof createVerificationMock>;
  let drivers: ReturnType<typeof createDriversMock>;

  beforeEach(() => {
    prisma = createPrismaMock();
    tariffs = createTariffsMock();
    calculator = createCalculatorMock();
    verification = createVerificationMock();
    drivers = createDriversMock();
    service = new PoliciesService(
      prisma as any,
      tariffs as any,
      calculator as any,
      verification as any,
      drivers as any,
    );
  });

  describe('create', () => {
    it('creates a DRAFT policy', async () => {
      prisma.policy.create.mockResolvedValue({
        id: 'p1',
        status: 'DRAFT',
        residencyType: 'RESIDENT',
      });

      const result = await service.create('u1', {
        residencyType: 'RESIDENT',
      } as any);

      expect(result.status).toBe('DRAFT');
      expect(prisma.policy.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: 'u1',
            status: 'DRAFT',
            residencyType: 'RESIDENT',
          }),
        }),
      );
    });
  });

  describe('findAll', () => {
    it('returns all policies for a user', async () => {
      const policies = [{ id: 'p1' }, { id: 'p2' }];
      prisma.policy.findMany.mockResolvedValue(policies);

      const result = await service.findAll('u1');
      expect(result).toHaveLength(2);
    });
  });

  describe('findOne', () => {
    it('returns the policy if found', async () => {
      const policy = { id: 'p1', userId: 'u1' };
      prisma.policy.findFirst.mockResolvedValue(policy);

      const result = await service.findOne('u1', 'p1');
      expect(result.id).toBe('p1');
    });

    it('throws NotFoundException if not found', async () => {
      prisma.policy.findFirst.mockResolvedValue(null);
      await expect(service.findOne('u1', 'p99')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('updateVehicle', () => {
    const vehicleDto = {
      plateNumber: '01A123BC',
      plateCountryType: 'UZ' as const,
      techSeries: 'AB',
      techNumber: '1234567',
      vinNumber: 'WBA1234567890ABCD',
      vehicleWeightType: 'YENGIL' as const,
      model: 'Chevrolet Spark',
      vehicleType: 'yengil-avto',
      issuedDate: '2023-01-15',
      manufactureYear: 2020,
      engineNumber: 'ENG123',
      region: 'toshkent',
      ownerPhone: '+998901234567',
    };

    it('verifies vehicle and updates policy on success', async () => {
      prisma.policy.findFirst.mockResolvedValue({ id: 'p1', userId: 'u1' });
      prisma.policy.update.mockResolvedValue({ id: 'p1', ...vehicleDto });

      await service.updateVehicle('u1', 'p1', vehicleDto);

      expect(verification.verify).toHaveBeenCalled();
      expect(prisma.policy.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'p1' },
        }),
      );
    });

    it('throws VehicleVerificationFailedException on invalid vehicle', async () => {
      prisma.policy.findFirst.mockResolvedValue({ id: 'p1', userId: 'u1' });
      verification.verify.mockResolvedValue({
        valid: false,
        ownerMatch: false,
        message: 'Invalid',
      });

      await expect(
        service.updateVehicle('u1', 'p1', vehicleDto),
      ).rejects.toBeInstanceOf(VehicleVerificationFailedException);
    });
  });

  describe('updateDrivers', () => {
    beforeEach(() => {
      prisma.policy.findFirst.mockResolvedValue({ id: 'p1', userId: 'u1' });
      prisma.policy.update.mockResolvedValue({ id: 'p1', driverMode: 'LIMITED' });
    });

    it('saves drivers in LIMITED mode', async () => {
      await service.updateDrivers('u1', 'p1', {
        driverMode: 'LIMITED',
        drivers: [
          {
            fullName: 'Driver 1',
            passportSeries: 'AA',
            passportNumber: '1234567',
            birthDate: '1990-01-01',
          },
        ],
      } as any);

      expect(drivers.replaceForPolicy).toHaveBeenCalledWith('p1', expect.any(Array));
    });

    it('throws InsufficientDriversException if LIMITED with 0 drivers', async () => {
      await expect(
        service.updateDrivers('u1', 'p1', {
          driverMode: 'LIMITED',
          drivers: [],
        } as any),
      ).rejects.toBeInstanceOf(InsufficientDriversException);
    });

    it('throws InsufficientDriversException if LIMITED with > 5 drivers', async () => {
      const sixDrivers = Array.from({ length: 6 }, (_, i) => ({
        fullName: `D${i}`,
        passportSeries: 'AA',
        passportNumber: `${i}`,
        birthDate: '1990-01-01',
      }));

      await expect(
        service.updateDrivers('u1', 'p1', {
          driverMode: 'LIMITED',
          drivers: sixDrivers,
        } as any),
      ).rejects.toBeInstanceOf(InsufficientDriversException);
    });

    it('clears drivers in UNLIMITED mode', async () => {
      await service.updateDrivers('u1', 'p1', {
        driverMode: 'UNLIMITED',
      } as any);

      expect(drivers.replaceForPolicy).toHaveBeenCalledWith('p1', []);
    });

    it('throws if UNLIMITED mode has drivers', async () => {
      await expect(
        service.updateDrivers('u1', 'p1', {
          driverMode: 'UNLIMITED',
          drivers: [
            {
              fullName: 'D',
              passportSeries: 'AA',
              passportNumber: '1',
              birthDate: '1990-01-01',
            },
          ],
        } as any),
      ).rejects.toBeInstanceOf(InsufficientDriversException);
    });
  });

  describe('calculatePremium', () => {
    it('calculates and saves breakdown', async () => {
      prisma.policy.findFirst.mockResolvedValue({
        id: 'p1',
        userId: 'u1',
        verifiedAt: new Date(),
        plateNumber: '01A123BC',
        driverMode: 'LIMITED',
        vehicleType: 'yengil-avto',
        region: 'toshkent',
        residencyType: 'RESIDENT',
        durationMonths: 12,
      });
      prisma.policy.update.mockResolvedValue({});

      const result = await service.calculatePremium('u1', 'p1');

      expect(result.total).toBe(192_000);
      expect(calculator.calculate).toHaveBeenCalled();
      expect(prisma.policy.update).toHaveBeenCalled();
    });

    it('throws InvalidPolicyStateException if vehicle not ready', async () => {
      prisma.policy.findFirst.mockResolvedValue({
        id: 'p1',
        userId: 'u1',
        verifiedAt: null,
        plateNumber: null,
        driverMode: 'LIMITED',
      });

      await expect(
        service.calculatePremium('u1', 'p1'),
      ).rejects.toBeInstanceOf(InvalidPolicyStateException);
    });

    it('throws InvalidPolicyStateException if driverMode not set', async () => {
      prisma.policy.findFirst.mockResolvedValue({
        id: 'p1',
        userId: 'u1',
        verifiedAt: new Date(),
        plateNumber: '01A123BC',
        driverMode: null,
      });

      await expect(
        service.calculatePremium('u1', 'p1'),
      ).rejects.toBeInstanceOf(InvalidPolicyStateException);
    });
  });

  describe('confirm', () => {
    it('moves DRAFT policy to PENDING_PAYMENT', async () => {
      prisma.policy.findFirst.mockResolvedValue({
        id: 'p1',
        userId: 'u1',
        status: 'DRAFT',
        verifiedAt: new Date(),
        plateNumber: '01A123BC',
        driverMode: 'LIMITED',
        vehicleType: 'yengil-avto',
        region: 'toshkent',
        residencyType: 'RESIDENT',
        durationMonths: 12,
      });
      prisma.policy.update.mockResolvedValue({
        id: 'p1',
        status: 'PENDING_PAYMENT',
      });

      const result = await service.confirm('u1', 'p1');
      expect(result.status).toBe('PENDING_PAYMENT');
    });

    it('throws InvalidPolicyStateException if not DRAFT', async () => {
      prisma.policy.findFirst.mockResolvedValue({
        id: 'p1',
        userId: 'u1',
        status: 'PAID',
        verifiedAt: new Date(),
        plateNumber: '01A123BC',
        driverMode: 'LIMITED',
      });

      await expect(service.confirm('u1', 'p1')).rejects.toBeInstanceOf(
        InvalidPolicyStateException,
      );
    });
  });

  describe('generatePolicyNumber', () => {
    it('returns a string matching OSG-YYYY-NNNNNN format', () => {
      const num = service.generatePolicyNumber();
      expect(num).toMatch(/^OSG-\d{4}-\d{6}$/);
    });
  });
});
