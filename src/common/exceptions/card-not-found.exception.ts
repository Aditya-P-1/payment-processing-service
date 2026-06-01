import { HttpStatus } from '@nestjs/common';
import { ErrorCode } from '../constants/error-codes';
import { BaseException } from './base.exception';

export class CardNotFoundException extends BaseException {
  constructor() {
    super(ErrorCode.CARD_NOT_FOUND, 'Card not found', HttpStatus.NOT_FOUND);
  }
}

export class CardTokenNotFoundException extends BaseException {
  constructor() {
    super(
      ErrorCode.CARD_TOKEN_NOT_FOUND,
      'Card token not found',
      HttpStatus.NOT_FOUND,
    );
  }
}

export class CardTokenNotOwnedException extends BaseException {
  constructor() {
    super(
      ErrorCode.CARD_TOKEN_NOT_OWNED,
      'Card token does not belong to user',
      HttpStatus.FORBIDDEN,
    );
  }
}

export class CardExpiredException extends BaseException {
  constructor() {
    super(
      ErrorCode.CARD_EXPIRED,
      'Card is expired',
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
  }
}

export class InvalidCardNumberException extends BaseException {
  constructor() {
    super(
      ErrorCode.INVALID_CARD_NUMBER,
      'Card number is invalid',
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
  }
}

export class InvalidEncryptedDataException extends BaseException {
  constructor() {
    super(
      ErrorCode.INVALID_ENCRYPTED_DATA,
      'Encrypted card data is invalid',
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
  }
}
