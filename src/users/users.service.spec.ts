import { NotFoundException } from '@nestjs/common';
import { UsersService } from './users.service';

type AnyFn = jest.Mock;

function createPrismaMock() {
  return {
    user: {
      findUnique: jest.fn() as AnyFn,
      update: jest.fn() as AnyFn,
    },
  };
}

describe('UsersService', () => {
  let service: UsersService;
  let prisma: ReturnType<typeof createPrismaMock>;

  beforeEach(() => {
    prisma = createPrismaMock();
    service = new UsersService(prisma as any);
  });

  describe('findById', () => {
    it('returns user when found', async () => {
      const user = {
        id: 'u1',
        email: 'a@b.com',
        fullName: 'Test',
        phone: '+998901234567',
        residencyType: 'RESIDENT',
        createdAt: new Date(),
      };
      prisma.user.findUnique.mockResolvedValue(user);

      const result = await service.findById('u1');
      expect(result.email).toBe('a@b.com');
    });

    it('throws NotFoundException when user not found', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      await expect(service.findById('u99')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('updates and returns user data', async () => {
      const updated = {
        id: 'u1',
        email: 'a@b.com',
        fullName: 'New Name',
        phone: '+998901234567',
        residencyType: 'RESIDENT',
      };
      prisma.user.update.mockResolvedValue(updated);

      const result = await service.update('u1', { fullName: 'New Name' });
      expect(result.fullName).toBe('New Name');
      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'u1' },
          data: { fullName: 'New Name' },
        }),
      );
    });
  });
});
