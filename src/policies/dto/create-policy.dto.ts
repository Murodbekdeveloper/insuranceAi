import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, Min } from 'class-validator';

export class CreatePolicyDto {
  @ApiProperty({ enum: ['RESIDENT', 'NON_RESIDENT'] })
  @IsEnum(['RESIDENT', 'NON_RESIDENT'])
  residencyType: 'RESIDENT' | 'NON_RESIDENT';

  @ApiProperty({
    example: 12,
    required: false,
    description: 'Polis muddati (oy). Rezident: 6 yoki 12.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  durationMonths?: number;

  @ApiProperty({
    example: 15,
    required: false,
    description: 'Norezident qisqa muddatli polis kunlari (15-90).',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  durationDays?: number;
}
