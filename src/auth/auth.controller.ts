import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import {
  ApiOperation,
  ApiResponse as ApiResponseDoc,
  ApiTags,
} from '@nestjs/swagger';
import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { FirebaseLoginDto } from './dto/firebase-login.dto';
import { GoogleAuthGuard } from './guards/google-auth.guard';
import { TokenPair } from './interfaces/token-payload.interface';
import { TokenInvalidException } from '../common/exceptions/app.exceptions';

const REFRESH_COOKIE = 'refresh_token';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Post('register')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Ro\'yxatdan o\'tish' })
  @ApiResponseDoc({ status: 201, description: 'Foydalanuvchi yaratildi' })
  async register(
    @Body() dto: RegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.register(dto, req.headers['user-agent']);
    this.setRefreshCookie(res, result.refreshToken);
    return { user: result.user, accessToken: result.accessToken };
  }

  @Post('login')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Tizimga kirish' })
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(dto, req.headers['user-agent']);
    this.setRefreshCookie(res, result.refreshToken);
    return { user: result.user, accessToken: result.accessToken };
  }

  @Post('firebase')
  @ApiOperation({ summary: 'Firebase (Google) orqali kirish' })
  async firebase(
    @Body() dto: FirebaseLoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.loginWithFirebase(
      dto.idToken,
      req.headers['user-agent'],
    );
    this.setRefreshCookie(res, result.refreshToken);
    return { user: result.user, accessToken: result.accessToken };
  }

  @Post('refresh')
  @ApiOperation({ summary: 'Access token yangilash (refresh rotation)' })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Body() body: { refreshToken?: string },
  ) {
    const raw = this.extractRefresh(req, body);
    const tokens = await this.authService.refresh(raw, req.headers['user-agent']);
    this.setRefreshCookie(res, tokens.refreshToken);
    return { accessToken: tokens.accessToken };
  }

  @Post('logout')
  @ApiOperation({ summary: 'Tizimdan chiqish (refresh token bekor qilinadi)' })
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Body() body: { refreshToken?: string },
  ) {
    const raw = this.extractRefresh(req, body, false);
    await this.authService.logout(raw);
    res.clearCookie(REFRESH_COOKIE);
    return { loggedOut: true };
  }

  @Get('google')
  @UseGuards(GoogleAuthGuard)
  @ApiOperation({ summary: 'Google OAuth boshlash (redirect)' })
  googleAuth(): void {
    // Guard redirect qiladi
  }

  @Get('google/callback')
  @UseGuards(GoogleAuthGuard)
  @ApiOperation({ summary: 'Google OAuth callback' })
  async googleCallback(
    @Req() req: Request & { user: { googleId: string; email: string; fullName?: string } },
    @Res() res: Response,
  ) {
    const result = await this.authService.validateGoogleUser(req.user);
    this.setRefreshCookie(res, result.refreshToken);
    this.setAccessCookie(res, result.accessToken);
    const frontend = this.config.get<string>('frontendUrl');
    res.redirect(`${frontend}/auth/callback`);
  }

  // ---- Helpers ------------------------------------------------------------

  private extractRefresh(
    req: Request,
    body: { refreshToken?: string },
    required = true,
  ): string {
    const cookies = (req as Request & { cookies?: Record<string, string> })
      .cookies;
    const raw = cookies?.[REFRESH_COOKIE] ?? body?.refreshToken;
    if (!raw && required) {
      throw new TokenInvalidException();
    }
    return raw as string;
  }

  private setRefreshCookie(res: Response, token: string): void {
    const ttlDays = this.config.get<number>('jwt.refreshTtlDays') ?? 30;
    res.cookie(REFRESH_COOKIE, token, {
      httpOnly: true,
      secure: this.config.get<string>('nodeEnv') === 'production',
      sameSite: 'lax',
      maxAge: ttlDays * 24 * 60 * 60 * 1000,
      path: '/',
    });
  }

  private setAccessCookie(res: Response, token: string): void {
    res.cookie('access_token', token, {
      httpOnly: true,
      secure: this.config.get<string>('nodeEnv') === 'production',
      sameSite: 'lax',
      maxAge: 15 * 60 * 1000, // 15 min (access token TTL bilan bir xil)
      path: '/',
    });
  }
}

export type { TokenPair };
