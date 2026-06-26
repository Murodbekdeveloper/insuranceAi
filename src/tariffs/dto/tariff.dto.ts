import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, Min } from 'class-validator';

export class UpdateTariffDto {
  @ApiProperty({ example: 1.25, description: 'Yangi koeffitsient qiymati' })
  @IsNumber()
  @Min(0)
  value: number;
}
