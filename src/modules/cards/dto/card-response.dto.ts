import { ApiProperty } from '@nestjs/swagger';

export class CardResponseDto {
  @ApiProperty({
    description: 'Card id',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  cardId: string;

  @ApiProperty({
    description: 'Tokenized card reference',
    example: 'a'.repeat(64),
  })
  token?: string;

  @ApiProperty({ description: 'Masked PAN', example: '**** **** **** 1111' })
  maskedPan: string;

  @ApiProperty({ description: 'Detected card type', example: 'visa' })
  cardType: string;

  @ApiProperty({ description: 'Expiry month', example: 12 })
  expiryMonth: number;

  @ApiProperty({ description: 'Expiry year', example: 2030 })
  expiryYear: number;

  @ApiProperty({
    description: 'Creation timestamp',
    example: '2026-05-29T10:30:00.000Z',
  })
  createdAt: Date;
}
