import {
  BadRequestException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { HttpExceptionFilter } from './http-exception.filter';
import { AppException } from '../exceptions/app.exceptions';

function createMockHost(mockJson: jest.Mock) {
  const response = {
    status: jest.fn().mockReturnThis(),
    json: mockJson,
  };
  return {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => ({ url: '/test' }),
    }),
  } as any;
}

describe('HttpExceptionFilter', () => {
  let filter: HttpExceptionFilter;
  let mockJson: jest.Mock;

  beforeEach(() => {
    filter = new HttpExceptionFilter();
    mockJson = jest.fn();
  });

  it('formats HttpException with string response', () => {
    const host = createMockHost(mockJson);
    const exception = new HttpException('Not found', HttpStatus.NOT_FOUND);

    filter.catch(exception, host);

    const response = host.switchToHttp().getResponse();
    expect(response.status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
    expect(mockJson).toHaveBeenCalledWith({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Not found' },
    });
  });

  it('formats HttpException with object response', () => {
    const host = createMockHost(mockJson);
    const exception = new HttpException(
      { code: 'CUSTOM_CODE', message: 'custom msg' },
      HttpStatus.BAD_REQUEST,
    );

    filter.catch(exception, host);

    expect(mockJson).toHaveBeenCalledWith({
      success: false,
      error: { code: 'CUSTOM_CODE', message: 'custom msg' },
    });
  });

  it('formats class-validator array messages as VALIDATION_ERROR', () => {
    const host = createMockHost(mockJson);
    const exception = new BadRequestException({
      message: ['field1 is required', 'field2 must be a string'],
    });

    filter.catch(exception, host);

    expect(mockJson).toHaveBeenCalledWith({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'field1 is required; field2 must be a string',
      },
    });
  });

  it('formats AppException preserving its code', () => {
    const host = createMockHost(mockJson);
    const exception = new AppException(
      'TOKEN_EXPIRED',
      'Token muddati tugagan',
      HttpStatus.UNAUTHORIZED,
    );

    filter.catch(exception, host);

    const response = host.switchToHttp().getResponse();
    expect(response.status).toHaveBeenCalledWith(HttpStatus.UNAUTHORIZED);
    expect(mockJson).toHaveBeenCalledWith({
      success: false,
      error: { code: 'TOKEN_EXPIRED', message: 'Token muddati tugagan' },
    });
  });

  it('formats non-HttpException errors as 500', () => {
    const host = createMockHost(mockJson);
    const exception = new Error('Something broke');

    filter.catch(exception, host);

    const response = host.switchToHttp().getResponse();
    expect(response.status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(mockJson).toHaveBeenCalledWith({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Something broke' },
    });
  });

  it('handles unknown exception types', () => {
    const host = createMockHost(mockJson);

    filter.catch('string error' as any, host);

    const response = host.switchToHttp().getResponse();
    expect(response.status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(mockJson).toHaveBeenCalledWith({
      success: false,
      error: expect.objectContaining({ code: 'INTERNAL_ERROR' }),
    });
  });

  it('maps known status codes to proper error codes', () => {
    const cases = [
      { status: 400, code: 'BAD_REQUEST' },
      { status: 401, code: 'UNAUTHORIZED' },
      { status: 403, code: 'FORBIDDEN' },
      { status: 409, code: 'CONFLICT' },
      { status: 429, code: 'TOO_MANY_REQUESTS' },
    ];

    for (const { status, code } of cases) {
      mockJson.mockClear();
      filter.catch(new HttpException('msg', status), createMockHost(mockJson));
      expect(mockJson).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({ code }),
        }),
      );
    }
  });

  it('uses generic ERROR for unmapped status codes', () => {
    filter.catch(
      new HttpException('msg', HttpStatus.I_AM_A_TEAPOT),
      createMockHost(mockJson),
    );

    expect(mockJson).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({ code: 'ERROR' }),
      }),
    );
  });
});
