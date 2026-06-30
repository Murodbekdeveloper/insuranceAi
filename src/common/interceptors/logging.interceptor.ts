import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Request } from 'express';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<Request>();
    const { method, originalUrl } = req;
    const now = Date.now();

    return next.handle().pipe(
      tap({
        next: () => {
          const res = context
            .switchToHttp()
            .getResponse<{ statusCode: number }>();
          this.logger.log(
            `${method} ${originalUrl} ${res.statusCode} - ${Date.now() - now}ms`,
          );
        },
        error: (err: Error) => {
          this.logger.warn(
            `${method} ${originalUrl} ERROR - ${Date.now() - now}ms: ${err.message}`,
          );
        },
      }),
    );
  }
}
