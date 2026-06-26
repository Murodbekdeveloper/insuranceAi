import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import {
  TokenExpiredException,
  TokenInvalidException,
} from '../../common/exceptions/app.exceptions';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  handleRequest<TUser>(
    err: Error | null,
    user: TUser,
    info: { name?: string } | undefined,
  ): TUser {
    if (err || !user) {
      if (info?.name === 'TokenExpiredError') {
        throw new TokenExpiredException();
      }
      throw new TokenInvalidException();
    }
    return user;
  }
}
