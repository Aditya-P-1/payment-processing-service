import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, Matches, MinLength } from 'class-validator';

export class RegisterDto {
  @ApiProperty({
    description: 'Unique email address',
    example: 'dev@example.com',
  })
  @IsEmail()
  email: string;

  @ApiProperty({
    description: 'Password with uppercase, number, and special character',
    example: 'Str0ng!Pass',
  })
  @MinLength(8)
  @Matches(/^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/)
  password: string;
}
