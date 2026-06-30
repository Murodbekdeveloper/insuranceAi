import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { ApiResponse } from '../interfaces/api-response.interface';

/**
 * Barcha xatolarni { success: false, error: { code, message } } shaklida
 * normallashtiradi.
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_ERROR';
    let message = 'Serverda kutilmagan xatolik yuz berdi';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();

      if (typeof res === 'string') {
        message = res;
        code = this.codeFromStatus(status);
      } else if (typeof res === 'object' && res !== null) {
        const obj = res as Record<string, unknown>;
        code = (obj.code as string) ?? this.codeFromStatus(status);
        if (Array.isArray(obj.message)) {
          // class-validator xatolar massivi
          message = (obj.message as string[]).join('; ');
          code = 'VALIDATION_ERROR';
        } else {
          message = (obj.message as string) ?? message;
        }
      }
    } else if (exception instanceof Error) {
      this.logger.error(exception.message, exception.stack);
      if (process.env.NODE_ENV === 'production') {
        message = 'Serverda kutilmagan xatolik yuz berdi';
      } else {
        message = exception.message;
      }
    }

    if (status >= 500) {
      this.logger.error(`${code}: ${message}`);
    }

    const body: ApiResponse<never> = {
      success: false,
      error: { code, message },
    };

    response.status(status).json(body);
  }

  private codeFromStatus(status: number): string {
    const map: Record<number, string> = {
      400: 'BAD_REQUEST',
      401: 'UNAUTHORIZED',
      403: 'FORBIDDEN',
      404: 'NOT_FOUND',
      409: 'CONFLICT',
      429: 'TOO_MANY_REQUESTS',
    };
    return map[status] ?? 'ERROR';
  }
}
