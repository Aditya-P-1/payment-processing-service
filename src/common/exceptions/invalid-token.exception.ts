import { HttpStatus } from '@nestjs/common';
import { ErrorCode } from '../constants/error-codes';
import { BaseException } from './base.exception';

export class InvalidTokenException extends BaseException {
  constructor() {
    super(
      ErrorCode.INVALID_TOKEN,
      'Invalid or expired token',
      HttpStatus.UNAUTHORIZED,
    );
  }
}

export class InvalidCredentialsException extends BaseException {
  constructor() {
    super(
      ErrorCode.INVALID_CREDENTIALS,
      'Invalid email or password',
      HttpStatus.UNAUTHORIZED,
    );
  }
}

export class EmailAlreadyExistsException extends BaseException {
  constructor() {
    super(
      ErrorCode.EMAIL_ALREADY_EXISTS,
      'Email already exists',
      HttpStatus.CONFLICT,
    );
  }
}
