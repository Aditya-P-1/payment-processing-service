import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

export class CreatePaymentDto {
  @ApiProperty({ description: 'Card token', example: 'a'.repeat(64) })
  @IsString()
  @Length(64, 64)
  cardToken: string;

  @ApiProperty({ description: 'Amount in cents', example: 1299 })
  @IsInt()
  @Min(1)
  amount: number;

  @ApiProperty({
    description: 'ISO 4217 uppercase currency code',
    example: 'USD',
  })
  @Matches(/^[A-Z]{3}$/)
  currency: string;

  @ApiPropertyOptional({
    description: 'Payment description',
    example: 'Order #1001',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}
