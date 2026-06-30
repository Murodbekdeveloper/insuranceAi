import {
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import {
  TokenInvalidException,
  TokenRevokedException,
} from '../common/exceptions/app.exceptions';
import {
  RefreshTokenPayload,
  TokenPair,
} from './interfaces/token-payload.interface';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { getFirebaseAuth } from './firebase-admin';

export interface PublicUser {
  id: string;
  email: string;
  fullName: string | null;
  phone: string | null;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  // ---- Public flows -------------------------------------------------------

  async register(
    dto: RegisterDto,
    deviceInfo?: string,
  ): Promise<{ user: PublicUser } & TokenPair> {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });
    if (existing) {
      throw new ConflictException('Bu email allaqachon ro\'yxatdan o\'tgan');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.prisma.user.create({
      data: {
        email: dto.email.toLowerCase(),
        passwordHash,
        fullName: dto.fullName,
      },
    });

    const tokens = await this.issueTokens(user.id, user.email, deviceInfo);
    return { user: this.toPublic(user), ...tokens };
  }

  async login(
    dto: LoginDto,
    deviceInfo?: string,
  ): Promise<{ user: PublicUser } & TokenPair> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });
    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Email yoki parol noto\'g\'ri');
    }
    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Email yoki parol noto\'g\'ri');
    }

    const tokens = await this.issueTokens(user.id, user.email, deviceInfo);
    return { user: this.toPublic(user), ...tokens };
  }

  /** Firebase ID token orqali kirish (Google) */
  async loginWithFirebase(
    idToken: string,
    deviceInfo?: string,
  ): Promise<{ user: PublicUser } & TokenPair> {
    let decoded: { uid: string; email?: string; name?: string };
    try {
      decoded = await getFirebaseAuth().verifyIdToken(idToken);
    } catch {
      throw new UnauthorizedException('Firebase token yaroqsiz');
    }
    if (!decoded.email) {
      throw new UnauthorizedException("Firebase profilida email topilmadi");
    }
    return this.validateGoogleUser(
      { googleId: decoded.uid, email: decoded.email, fullName: decoded.name },
      deviceInfo,
    );
  }

  async validateGoogleUser(
    profile: {
      googleId: string;
      email: string;
      fullName?: string;
    },
    deviceInfo?: string,
  ): Promise<{ user: PublicUser } & TokenPair> {
    let user = await this.prisma.user.findFirst({
      where: { OR: [{ googleId: profile.googleId }, { email: profile.email }] },
    });

    if (!user) {
      user = await this.prisma.user.create({
        data: {
          email: profile.email.toLowerCase(),
          googleId: profile.googleId,
          fullName: profile.fullName,
        },
      });
    } else if (!user.googleId) {
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: { googleId: profile.googleId },
      });
    }

    const tokens = await this.issueTokens(
      user.id,
      user.email,
      deviceInfo ?? 'google',
    );
    return { user: this.toPublic(user), ...tokens };
  }

  /**
   * Refresh token rotation: eski tokenni tekshiradi, bekor qiladi va yangi
   * juftlik chiqaradi. Bekor qilingan/yaroqsiz token replay'da 401 qaytadi.
   */
  async refresh(rawToken: string, deviceInfo?: string): Promise<TokenPair> {
    let payload: RefreshTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<RefreshTokenPayload>(rawToken, {
        secret: this.config.get<string>('jwt.refreshSecret'),
      });
    } catch {
      throw new TokenInvalidException();
    }

    const stored = await this.prisma.refreshToken.findUnique({
      where: { id: payload.jti },
    });

    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      // Replay yoki bekor qilingan token: barcha sessiyalarni bekor qil (xavfsizlik)
      if (stored?.userId) {
        await this.revokeAllForUser(stored.userId);
      }
      throw new TokenRevokedException();
    }

    const matches = await bcrypt.compare(rawToken, stored.tokenHash);
    if (!matches) {
      await this.revokeAllForUser(stored.userId);
      throw new TokenRevokedException();
    }

    // Rotation: eski tokenni bekor qil, yangi juftlik chiqar
    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    return this.issueTokens(payload.sub, payload.email, deviceInfo);
  }

  async logout(rawToken: string | undefined): Promise<void> {
    if (!rawToken) return;
    try {
      const payload = await this.jwt.verifyAsync<RefreshTokenPayload>(rawToken, {
        secret: this.config.get<string>('jwt.refreshSecret'),
      });
      await this.prisma.refreshToken.updateMany({
        where: { id: payload.jti, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    } catch (err) {
      // Yaroqsiz token — logout muvaffaqiyatli hisoblanadi, lekin log qilinadi
      this.logger.debug(
        `Logout: token verify/revoke xatosi (e'tiborga olinmaydi): ${(err as Error).message}`,
      );
    }
  }

  // ---- Helpers ------------------------------------------------------------

  private async issueTokens(
    userId: string,
    email: string,
    deviceInfo?: string,
  ): Promise<TokenPair> {
    const refreshTtlDays = this.config.get<number>('jwt.refreshTtlDays') ?? 30;
    const expiresAt = new Date(
      Date.now() + refreshTtlDays * 24 * 60 * 60 * 1000,
    );

    // Avval yozuv yaratamiz — uning id'si refresh token'da jti bo'ladi
    const record = await this.prisma.refreshToken.create({
      data: { userId, tokenHash: 'pending', expiresAt, deviceInfo },
    });

    const accessToken = await this.jwt.signAsync(
      { sub: userId, email },
      {
        secret: this.config.get<string>('jwt.accessSecret'),
        expiresIn: (this.config.get<string>('jwt.accessTtl') ?? '15m') as never,
      },
    );

    const refreshToken = await this.jwt.signAsync(
      { sub: userId, email, jti: record.id },
      {
        secret: this.config.get<string>('jwt.refreshSecret'),
        expiresIn: (this.config.get<string>('jwt.refreshTtl') ?? '30d') as never,
      },
    );

    const tokenHash = await bcrypt.hash(refreshToken, 10);
    await this.prisma.refreshToken.update({
      where: { id: record.id },
      data: { tokenHash },
    });

    return { accessToken, refreshToken };
  }

  private async revokeAllForUser(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private toPublic(user: {
    id: string;
    email: string;
    fullName: string | null;
    phone: string | null;
  }): PublicUser {
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
    };
  }
}
