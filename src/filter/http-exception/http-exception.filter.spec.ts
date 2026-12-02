import {
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { HttpExceptionFilter } from './http-exception.filter.js';

describe('HttpExceptionFilter', () => {
  beforeEach(() => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const createHost = () => {
    const response = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    };
    const request = { method: 'GET', originalUrl: '/books/999' };
    const host = {
      switchToHttp: () => ({
        getResponse: () => response,
        getRequest: () => request,
      }),
    } as unknown as ArgumentsHost;

    return { host, response };
  };

  it('should format HttpException responses consistently', () => {
    const { host, response } = createHost();

    new HttpExceptionFilter().catch(
      new HttpException('Book #999 not found', HttpStatus.NOT_FOUND),
      host,
    );

    expect(response.status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        message: 'Book #999 not found',
        statusCode: HttpStatus.NOT_FOUND,
        path: '/books/999',
      }),
    );
  });

  it('should hide details of unknown errors', () => {
    const { host, response } = createHost();

    new HttpExceptionFilter().catch(new Error('database down'), host);

    expect(response.status).toHaveBeenCalledWith(
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        message: 'Terjadi kesalahan pada server',
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      }),
    );
  });
});
