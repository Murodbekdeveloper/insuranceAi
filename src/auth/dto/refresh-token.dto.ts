import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class RefreshTokenDto {
  @ApiProperty({
    required: false,
    description:
      'Refresh token. Odatda httpOnly cookie orqali keladi, lekin body orqali ham yuborish mumkin.',
  })
  @IsOptional()
  @IsString()
  refreshToken?: string;
}
