import { HttpStatus } from '@nestjs/common';
import { ErrorCode } from '../constants/error-codes';
import { BaseException } from './base.exception';

export class InvalidStateTransitionException extends BaseException {
  constructor(from: string, to: string, transactionId: string) {
    super(
      ErrorCode.INVALID_STATE_TRANSITION,
      `Invalid transaction state transition from ${from} to ${to}`,
      HttpStatus.UNPROCESSABLE_ENTITY,
      [
        { field: 'from', message: from },
        { field: 'to', message: to },
        { field: 'transactionId', message: transactionId },
      ],
    );
  }
}
