import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { QueryFailedError } from 'typeorm';

const TRANSIENT_DB_ERROR_CODES = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'PROTOCOL_CONNECTION_LOST',
  'ER_LOCK_DEADLOCK',
  'ER_LOCK_WAIT_TIMEOUT',
  'SQLITE_BUSY',
]);

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const { statusCode, message, error } = this.resolveException(exception);

    if (statusCode >= 500) {
      this.logger.error(
        `[${request.method}] ${request.url} -> ${statusCode} ${error}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    response.status(statusCode).json({
      statusCode,
      error,
      message,
      path: request.url,
      timestamp: new Date().toISOString(),
    });
  }

  private resolveException(exception: unknown): {
    statusCode: number;
    message: string | string[];
    error: string;
  } {
    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const body = exception.getResponse();

      if (typeof body === 'string') {
        return { statusCode, message: body, error: exception.name };
      }

      const bodyObj = body as Record<string, unknown>;
      return {
        statusCode,
        message: (bodyObj.message as string | string[]) ?? exception.message,
        error: (bodyObj.error as string) ?? exception.name,
      };
    }

    if (this.isTimeoutError(exception)) {
      return {
        statusCode: HttpStatus.GATEWAY_TIMEOUT,
        error: 'Gateway Timeout',
        message: 'Tempo limite excedido ao processar a solicitação.',
      };
    }

    if (this.isDatabaseError(exception)) {
      return {
        statusCode: HttpStatus.SERVICE_UNAVAILABLE,
        error: 'Service Unavailable',
        message: 'Serviço temporariamente indisponível ao acessar a base de dados.',
      };
    }

    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      error: 'Internal Server Error',
      message: 'Erro interno inesperado ao processar a requisição.',
    };
  }

  private isTimeoutError(exception: unknown): boolean {
    if (!(exception instanceof Error)) {
      return false;
    }
    const code = (exception as Error & { code?: string }).code;
    return (
      exception.name === 'TimeoutError' ||
      code === 'ETIMEDOUT' ||
      code === 'ESOCKETTIMEDOUT'
    );
  }

  private isDatabaseError(exception: unknown): boolean {
    if (exception instanceof QueryFailedError) {
      return true;
    }
    if (!(exception instanceof Error)) {
      return false;
    }
    const code = (exception as Error & { code?: string }).code;
    return Boolean(code && TRANSIENT_DB_ERROR_CODES.has(code));
  }
}
