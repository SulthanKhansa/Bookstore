import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { STATUS_CODES } from 'node:http';

interface HttpExceptionBody {
  message?: string | string[];
  error?: string;
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;
    const body =
      exception instanceof HttpException ? exception.getResponse() : undefined;

    let message: string | string[];
    let error: string;

    if (typeof body === 'string') {
      message = body;
      error = STATUS_CODES[status] ?? 'Error';
    } else if (body && typeof body === 'object') {
      const details = body as HttpExceptionBody;
      message = details.message ?? 'Terjadi kesalahan pada server';
      error = details.error ?? STATUS_CODES[status] ?? 'Error';
    } else {
      message = 'Terjadi kesalahan pada server';
      error = STATUS_CODES[status] ?? 'Internal Server Error';
    }

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `${request.method} ${request.originalUrl} ${status}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    response.status(status).json({
      success: false,
      message,
      error,
      statusCode: status,
      path: request.originalUrl,
      timestamp: new Date().toISOString(),
    });
  }
}
