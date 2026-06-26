import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class PayPolicyDto {
  @ApiProperty({ description: 'To\'lov uchun tanlangan karta id' })
  @IsString()
  cardId: string;
}
