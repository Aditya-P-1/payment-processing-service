import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import type { Response } from 'express';
import { EntityNotFoundError, QueryFailedError } from 'typeorm';
import { ErrorCode } from '../constants/error-codes';
import { RequestContext } from '../context/request-context';
import { BaseException, ErrorDetail } from '../exceptions';

interface ErrorEnvelope {
  success: false;
  error: {
    code: string;
    message: string;
    correlationId: string;
    details?: ErrorDetail[];
    stack?: string;
  };
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const status = this.getStatus(exception);
    if (exception instanceof ThrottlerException)
      response.setHeader('Retry-After', '60');
    const body = this.toEnvelope(exception, status);
    if (status >= HttpStatus.INTERNAL_SERVER_ERROR)
      this.logger.error(body.error.message, this.stackOf(exception));
    else this.logger.warn(body.error);
    response.status(status).json(body);
  }

  private getStatus(exception: unknown): number {
    if (exception instanceof ThrottlerException)
      return HttpStatus.TOO_MANY_REQUESTS;
    if (exception instanceof BaseException) return exception.getStatus();
    if (exception instanceof EntityNotFoundError) return HttpStatus.NOT_FOUND;
    if (exception instanceof QueryFailedError)
      return HttpStatus.INTERNAL_SERVER_ERROR;
    if (exception instanceof HttpException) return exception.getStatus();
    return HttpStatus.INTERNAL_SERVER_ERROR;
  }

  private toEnvelope(exception: unknown, status: number): ErrorEnvelope {
    const code = this.getCode(exception, status);
    const message = this.getMessage(exception, status);
    const details = this.getDetails(exception);
    const stack =
      process.env.NODE_ENV !== 'production' && status >= 500
        ? this.stackOf(exception)
        : undefined;
    return {
      success: false,
      error: {
        code,
        message,
        correlationId: RequestContext.getCorrelationId(),
        details,
        stack,
      },
    };
  }

  private getCode(exception: unknown, status: number): string {
    if (exception instanceof BaseException) return exception.code;
    if (exception instanceof EntityNotFoundError)
      return ErrorCode.RESOURCE_NOT_FOUND;
    if (exception instanceof ThrottlerException) return ErrorCode.RATE_LIMITED;
    if (
      status === HttpStatus.BAD_REQUEST ||
      status === HttpStatus.UNPROCESSABLE_ENTITY
    )
      return ErrorCode.VALIDATION_ERROR;
    if (status === HttpStatus.NOT_FOUND) return ErrorCode.RESOURCE_NOT_FOUND;
    return status >= 500 ? ErrorCode.INTERNAL_ERROR : ErrorCode.INTERNAL_ERROR;
  }

  private getMessage(exception: unknown, status: number): string {
    if (status >= 500 && process.env.NODE_ENV === 'production')
      return 'An unexpected error occurred';
    if (exception instanceof QueryFailedError)
      return status >= 500 ? 'An unexpected error occurred' : exception.message;
    if (exception instanceof HttpException) {
      const response = exception.getResponse();
      if (
        typeof response === 'object' &&
        response !== null &&
        'message' in response
      ) {
        const message = (response as { message: unknown }).message;
        return Array.isArray(message) ? 'Validation failed' : String(message);
      }
      return exception.message;
    }
    return exception instanceof Error
      ? exception.message
      : 'An unexpected error occurred';
  }

  private getDetails(exception: unknown): ErrorDetail[] | undefined {
    if (exception instanceof BaseException) return exception.details;
    if (exception instanceof HttpException) {
      const response = exception.getResponse();
      if (
        typeof response === 'object' &&
        response !== null &&
        'message' in response
      ) {
        const message = (response as { message: unknown }).message;
        if (Array.isArray(message)) {
          return message.map((item) => ({ message: String(item) }));
        }
      }
    }
    return undefined;
  }

  private stackOf(exception: unknown): string | undefined {
    return exception instanceof Error ? exception.stack : undefined;
  }
}
