import { StreamableFile } from '@nestjs/common';
import { of, lastValueFrom } from 'rxjs';
import { ResponseInterceptor } from './response.interceptor';

describe('ResponseInterceptor', () => {
  let interceptor: ResponseInterceptor<unknown>;

  beforeEach(() => {
    interceptor = new ResponseInterceptor();
  });

  const mockContext = {} as any;
  const mockHandler = (data: unknown) => ({
    handle: () => of(data),
  });

  it('wraps plain data in { success: true, data }', async () => {
    const result = await lastValueFrom(
      interceptor.intercept(mockContext, mockHandler({ foo: 1 }) as any),
    );
    expect(result).toEqual({ success: true, data: { foo: 1 } });
  });

  it('wraps null data', async () => {
    const result = await lastValueFrom(
      interceptor.intercept(mockContext, mockHandler(null) as any),
    );
    expect(result).toEqual({ success: true, data: null });
  });

  it('wraps array data', async () => {
    const result = await lastValueFrom(
      interceptor.intercept(mockContext, mockHandler([1, 2]) as any),
    );
    expect(result).toEqual({ success: true, data: [1, 2] });
  });

  it('does not wrap StreamableFile', async () => {
    const stream = new StreamableFile(Buffer.from('pdf'));
    const result = await lastValueFrom(
      interceptor.intercept(mockContext, mockHandler(stream) as any),
    );
    expect(result).toBeInstanceOf(StreamableFile);
  });
});
