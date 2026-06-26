import { ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  Matches,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

const upper = (v: unknown) =>
  typeof v === 'string' ? v.replace(/\s+/g, '').toUpperCase() : v;

export class DriverDto {
  @ApiProperty({ example: "Akbarov Jamshid Botir o'g'li" })
  @MinLength(5, { message: "F.I.Sh to'liq kiritilsin" })
  fullName: string;

  @ApiProperty({ example: 'AA' })
  @Transform(({ value }) => upper(value))
  @Matches(/^[A-Z]{2}$/, { message: 'Pasport seriyasi 2 ta lotin harfi' })
  passportSeries: string;

  @ApiProperty({ example: '1234567' })
  @Matches(/^\d{7}$/, { message: 'Pasport raqami 7 ta raqam' })
  passportNumber: string;

  @ApiProperty({ example: '1990-01-15' })
  @IsDateString({}, { message: "Tug'ilgan sana noto'g'ri" })
  birthDate: string;
}

export class CreateDriversDto {
  @ApiProperty({ enum: ['LIMITED', 'UNLIMITED'] })
  @IsEnum(['LIMITED', 'UNLIMITED'])
  driverMode: 'LIMITED' | 'UNLIMITED';

  @ApiProperty({ type: [DriverDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DriverDto)
  // LIMITED bo'lsa 1-5 nafar talab qilinadi
  @ValidateIf((o: CreateDriversDto) => o.driverMode === 'LIMITED')
  @ArrayMinSize(1, { message: 'Kamida 1 nafar haydovchi kiriting' })
  @ArrayMaxSize(5, { message: 'Maksimal 5 nafar haydovchi' })
  drivers: DriverDto[];
}
