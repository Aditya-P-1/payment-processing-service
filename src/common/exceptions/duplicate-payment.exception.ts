import { HttpStatus } from '@nestjs/common';
import { ErrorCode } from '../constants/error-codes';
import { BaseException } from './base.exception';

export class DuplicatePaymentException extends BaseException {
  constructor() {
    super(
      ErrorCode.DUPLICATE_PAYMENT,
      'Duplicate payment',
      HttpStatus.CONFLICT,
    );
  }
}

export class DuplicateRequestInProgressException extends BaseException {
  constructor() {
    super(
      ErrorCode.DUPLICATE_REQUEST_IN_PROGRESS,
      'Duplicate request in progress',
      HttpStatus.CONFLICT,
    );
  }
}

export class InvalidIdempotencyKeyException extends BaseException {
  constructor() {
    super(
      ErrorCode.INVALID_IDEMPOTENCY_KEY,
      'Idempotency-Key must be a UUID v4',
      HttpStatus.BAD_REQUEST,
    );
  }
}

export class DuplicateIdempotencyKeyException extends BaseException {
  constructor() {
    super(
      ErrorCode.DUPLICATE_IDEMPOTENCY_KEY,
      'Idempotency key already used',
      HttpStatus.CONFLICT,
    );
  }
}

export class InternalPaymentException extends BaseException {
  constructor() {
    super(
      ErrorCode.INTERNAL_PAYMENT_ERROR,
      'Payment processing failed',
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
  }
}
