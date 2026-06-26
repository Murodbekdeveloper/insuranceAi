import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'jamshid@example.com' })
  @IsEmail({}, { message: "To'g'ri email kiriting" })
  email: string;

  @ApiProperty({ example: 'StrongPass123', minLength: 8 })
  @IsString()
  @MinLength(8, { message: 'Parol kamida 8 belgidan iborat bo\'lsin' })
  password: string;

  @ApiProperty({ example: 'Jamshid Akbarov', required: false })
  @IsOptional()
  @IsString()
  fullName?: string;
}
