// firebase-admin (jwks-rsa) ESM modullarini jest yuklamasligi uchun mock
jest.mock('./firebase-admin', () => ({
  getFirebaseAuth: () => ({ verifyIdToken: jest.fn() }),
}));

import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { TokenRevokedException } from '../common/exceptions/app.exceptions';

type AnyFn = jest.Mock;

function createPrismaMock() {
  return {
    user: {
      findUnique: jest.fn() as AnyFn,
      findFirst: jest.fn() as AnyFn,
      create: jest.fn() as AnyFn,
      update: jest.fn() as AnyFn,
    },
    refreshToken: {
      create: jest.fn() as AnyFn,
      update: jest.fn() as AnyFn,
      updateMany: jest.fn() as AnyFn,
      findUnique: jest.fn() as AnyFn,
    },
  };
}

describe('AuthService', () => {
  let service: AuthService;
  let prisma: ReturnType<typeof createPrismaMock>;
  let jwt: JwtService;

  const config = {
    get: (key: string) => {
      const map: Record<string, unknown> = {
        'jwt.accessSecret': 'access-secret',
        'jwt.refreshSecret': 'refresh-secret',
        'jwt.accessTtl': '15m',
        'jwt.refreshTtl': '30d',
        'jwt.refreshTtlDays': 30,
      };
      return map[key];
    },
  } as unknown as ConfigService;

  beforeEach(() => {
    prisma = createPrismaMock();
    jwt = new JwtService({});
    service = new AuthService(
      prisma as unknown as PrismaService,
      jwt,
      config,
    );

    prisma.refreshToken.create.mockResolvedValue({ id: 'rt-1' });
    prisma.refreshToken.update.mockResolvedValue({});
    prisma.refreshToken.updateMany.mockResolvedValue({ count: 1 });
  });

  describe('register', () => {
    it('yangi foydalanuvchi yaratadi va token beradi', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue({
        id: 'u1',
        email: 'a@b.com',
        fullName: 'Test',
        phone: null,
        passwordHash: 'x',
      });

      const res = await service.register({
        email: 'a@b.com',
        password: 'password123',
      });

      expect(res.user.email).toBe('a@b.com');
      expect(res.accessToken).toBeDefined();
      expect(res.refreshToken).toBeDefined();
    });

    it('mavjud email uchun ConflictException', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'u1' });
      await expect(
        service.register({ email: 'a@b.com', password: 'password123' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('login', () => {
    it('to\'g\'ri parol bilan kirish', async () => {
      const hash = await bcrypt.hash('password123', 10);
      prisma.user.findUnique.mockResolvedValue({
        id: 'u1',
        email: 'a@b.com',
        fullName: null,
        phone: null,
        passwordHash: hash,
      });

      const res = await service.login({
        email: 'a@b.com',
        password: 'password123',
      });
      expect(res.accessToken).toBeDefined();
    });

    it('noto\'g\'ri parol uchun UnauthorizedException', async () => {
      const hash = await bcrypt.hash('correct-pass', 10);
      prisma.user.findUnique.mockResolvedValue({
        id: 'u1',
        email: 'a@b.com',
        passwordHash: hash,
      });

      await expect(
        service.login({ email: 'a@b.com', password: 'wrong-pass' }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('mavjud bo\'lmagan user uchun UnauthorizedException', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      await expect(
        service.login({ email: 'x@y.com', password: 'password123' }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });
  });

  describe('refresh (rotation)', () => {
    it('yaroqli token yangi juftlik beradi va eskisini bekor qiladi', async () => {
      // Avval haqiqiy refresh token yaratamiz
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue({
        id: 'u1',
        email: 'a@b.com',
        fullName: null,
        phone: null,
      });
      const reg = await service.register({
        email: 'a@b.com',
        password: 'password123',
      });

      const hash = await bcrypt.hash(reg.refreshToken, 10);
      prisma.refreshToken.findUnique.mockResolvedValue({
        id: 'rt-1',
        userId: 'u1',
        tokenHash: hash,
        revokedAt: null,
        expiresAt: new Date(Date.now() + 1000 * 60 * 60),
      });

      const res = await service.refresh(reg.refreshToken);
      expect(res.accessToken).toBeDefined();
      expect(prisma.refreshToken.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'rt-1' } }),
      );
    });

    it('bekor qilingan token replay uchun TokenRevokedException', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue({
        id: 'u1',
        email: 'a@b.com',
        fullName: null,
        phone: null,
      });
      const reg = await service.register({
        email: 'a@b.com',
        password: 'password123',
      });

      prisma.refreshToken.findUnique.mockResolvedValue({
        id: 'rt-1',
        userId: 'u1',
        tokenHash: 'whatever',
        revokedAt: new Date(),
        expiresAt: new Date(Date.now() + 1000),
      });

      await expect(service.refresh(reg.refreshToken)).rejects.toBeInstanceOf(
        TokenRevokedException,
      );
    });

    it('yaroqsiz token uchun xato', async () => {
      await expect(service.refresh('garbage.token.value')).rejects.toThrow();
    });
  });
});
