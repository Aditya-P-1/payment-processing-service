import { HttpStatus } from '@nestjs/common';
import { ErrorCode } from '../constants/error-codes';
import { BaseException } from './base.exception';

export class DuplicateCardException extends BaseException {
  constructor() {
    super(ErrorCode.DUPLICATE_CARD, 'Duplicate card', HttpStatus.CONFLICT);
  }
}
