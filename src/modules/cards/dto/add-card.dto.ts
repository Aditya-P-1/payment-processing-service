import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDefined,
  IsInt,
  IsString,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';

export class AddCardDto {
  @ApiProperty({ description: 'Card number', example: '4111111111111111' })
  @IsDefined()
  @Matches(/^[\d\s-]{13,23}$/)
  cardNumber: string;

  @ApiProperty({ description: 'Cardholder name', example: 'Ada Lovelace' })
  @IsDefined()
  @IsString()
  @Length(1, 255)
  cardholderName: string;

  @ApiProperty({ description: 'Expiry month', example: 12 })
  @IsDefined()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  expiryMonth: number;

  @ApiProperty({ description: 'Expiry year', example: 2030 })
  @IsDefined()
  @Type(() => Number)
  @IsInt()
  @Min(2024)
  @Max(2100)
  expiryYear: number;

  @ApiProperty({ description: 'CVV/CVC, never stored', example: '123' })
  @IsDefined()
  @Matches(/^\d{3,4}$/)
  cvv: string;
}
