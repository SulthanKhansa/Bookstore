import { CallHandler, ExecutionContext } from '@nestjs/common';
import { firstValueFrom, of } from 'rxjs';
import { TransformResponseInterceptor } from './transform-response.interceptor.js';

describe('TransformResponseInterceptor', () => {
  const createContext = (method: string, statusCode: number) =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({ method }),
        getResponse: () => ({ statusCode }),
      }),
    }) as unknown as ExecutionContext;

  const handle = (value: unknown): CallHandler => ({
    handle: () => of(value),
  });

  it('should be defined', () => {
    expect(new TransformResponseInterceptor()).toBeDefined();
  });

  it('should wrap the response with a standard shape', async () => {
    const interceptor = new TransformResponseInterceptor();

    const result = await firstValueFrom(
      interceptor.intercept(createContext('GET', 200), handle({ id: 1 })),
    );

    expect(result).toEqual(
      expect.objectContaining({
        success: true,
        message: 'Data berhasil diambil',
        statusCode: 200,
        data: { id: 1 },
      }),
    );
  });

  it('should use a message that matches the HTTP method', async () => {
    const interceptor = new TransformResponseInterceptor();

    const result = await firstValueFrom(
      interceptor.intercept(createContext('POST', 201), handle({ id: 1 })),
    );

    expect(result.message).toBe('Data berhasil dibuat');
    expect(result.statusCode).toBe(201);
  });

  it('should return null when the handler returns nothing', async () => {
    const interceptor = new TransformResponseInterceptor();

    const result = await firstValueFrom(
      interceptor.intercept(createContext('DELETE', 204), handle(undefined)),
    );

    expect(result.data).toBeNull();
    expect(result.message).toBe('Data berhasil dihapus');
  });
});
