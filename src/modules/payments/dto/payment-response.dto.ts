import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TransactionStatus } from '../../transactions/transaction-status.enum';

export class PaymentResponseDto {
  @ApiProperty({
    description: 'Transaction id',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  transactionId: string;

  @ApiProperty({
    description: 'Transaction status',
    enum: TransactionStatus,
    example: TransactionStatus.CAPTURED,
  })
  status: TransactionStatus;

  @ApiProperty({ description: 'Amount in cents', example: 1299 })
  amount: number;

  @ApiProperty({ description: 'Currency', example: 'USD' })
  currency: string;

  @ApiPropertyOptional({
    description: 'Authorization code',
    example: 'AUTH_0123456789ABCDEF',
  })
  authorizationCode: string | null;

  @ApiPropertyOptional({
    description: 'Failure code',
    example: 'INSUFFICIENT_FUNDS',
  })
  failureCode: string | null;

  @ApiPropertyOptional({
    description: 'Failure reason',
    example: 'Insufficient funds',
  })
  failureReason: string | null;

  @ApiProperty({ description: 'Attempt count', example: 1 })
  attemptCount: number;

  @ApiProperty({
    description: 'Correlation id',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  correlationId: string;

  @ApiProperty({
    description: 'Creation timestamp',
    example: '2026-05-29T10:30:00.000Z',
  })
  createdAt: Date;
}
