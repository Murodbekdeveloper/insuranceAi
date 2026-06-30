import { DriversService } from './drivers.service';

type AnyFn = jest.Mock;

function createPrismaMock() {
  return {
    $transaction: jest.fn() as AnyFn,
    driver: {
      deleteMany: jest.fn().mockReturnValue('delete-op') as AnyFn,
      createMany: jest.fn().mockReturnValue('create-op') as AnyFn,
    },
  };
}

describe('DriversService', () => {
  let service: DriversService;
  let prisma: ReturnType<typeof createPrismaMock>;

  beforeEach(() => {
    prisma = createPrismaMock();
    service = new DriversService(prisma as any);
  });

  it('replaces drivers in a transaction', async () => {
    prisma.$transaction.mockResolvedValue(undefined);

    const drivers = [
      {
        fullName: 'Driver 1',
        passportSeries: 'AA',
        passportNumber: '1234567',
        birthDate: '1990-05-15',
      },
      {
        fullName: 'Driver 2',
        passportSeries: 'BB',
        passportNumber: '7654321',
        birthDate: '1985-03-20',
      },
    ];

    await service.replaceForPolicy('p1', drivers);

    expect(prisma.$transaction).toHaveBeenCalledWith([
      'delete-op',
      'create-op',
    ]);
    expect(prisma.driver.deleteMany).toHaveBeenCalledWith({
      where: { policyId: 'p1' },
    });
    expect(prisma.driver.createMany).toHaveBeenCalledWith({
      data: expect.arrayContaining([
        expect.objectContaining({
          policyId: 'p1',
          fullName: 'Driver 1',
          passportSeries: 'AA',
          passportNumber: '1234567',
        }),
      ]),
    });
  });

  it('handles empty drivers list', async () => {
    prisma.$transaction.mockResolvedValue(undefined);

    await service.replaceForPolicy('p1', []);

    expect(prisma.driver.createMany).toHaveBeenCalledWith({
      data: [],
    });
  });
});
