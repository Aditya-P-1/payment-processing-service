import { HttpException, HttpStatus } from '@nestjs/common';
import { ErrorCode } from '../constants/error-codes';

export interface ErrorDetail {
  field?: string;
  message: string;
}

export class BaseException extends HttpException {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    status = HttpStatus.BAD_REQUEST,
    public readonly details?: ErrorDetail[],
  ) {
    super({ code, message, details }, status);
  }
}
