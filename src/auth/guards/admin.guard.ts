import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthUser } from '../../common/decorators/current-user.decorator';

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{ user: AuthUser }>();
    const user = request.user;

    const adminEmails = (this.config.get<string>('adminEmails') ?? '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);

    if (!adminEmails.length) {
      throw new ForbiddenException(
        'ADMIN_EMAILS sozlanmagan — admin funksiyalar o\'chirilgan',
      );
    }

    if (!adminEmails.includes(user.email.toLowerCase())) {
      throw new ForbiddenException('Admin huquqi talab qilinadi');
    }

    return true;
  }
}
