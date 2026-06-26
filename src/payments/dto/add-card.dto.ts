import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsString, Matches, Max, Min, MinLength } from 'class-validator';
import { IsLuhn } from '../../common/validators/is-luhn.validator';

export class AddCardDto {
  @ApiProperty({ example: 'JAMSHID AKBAROV' })
  @IsString()
  @MinLength(3)
  holderName: string;

  @ApiProperty({ example: '8600123412341234' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.replace(/\s+/g, '') : value,
  )
  @IsLuhn()
  cardNumber: string;

  @ApiProperty({ example: 9 })
  @IsInt()
  @Min(1)
  @Max(12)
  expMonth: number;

  @ApiProperty({ example: 27, description: '2 xonali yil (YY)' })
  @IsInt()
  @Min(24)
  @Max(99)
  expYear: number;

  @ApiProperty({ example: '123' })
  @Matches(/^\d{3,4}$/, { message: 'CVV 3-4 raqamdan iborat' })
  cvv: string;
}
