import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString } from 'class-validator';

export class LoginDto {
  @ApiProperty({
    description: 'Registered email address',
    example: 'dev@example.com',
  })
  @IsEmail()
  email: string;

  @ApiProperty({ description: 'Account password', example: 'Str0ng!Pass' })
  @IsString()
  password: string;
}
