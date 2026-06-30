import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsString,
  Matches,
  Max,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { REGIONS } from '../../tariffs/tariff-keys';
import { stripAndUppercase } from '../../common/transforms/string.transforms';
import {
  UZ_PHONE_REGEX,
  UZ_PHONE_MESSAGE,
} from '../../common/constants/validation.constants';

const CURRENT_YEAR = new Date().getFullYear();

export class CreateVehicleDto {
  @ApiProperty({ enum: ['OGIR', 'YENGIL'] })
  @IsEnum(['OGIR', 'YENGIL'])
  vehicleWeightType: 'OGIR' | 'YENGIL';

  @ApiProperty({ enum: ['UZ', 'XORIJ'] })
  @IsEnum(['UZ', 'XORIJ'])
  plateCountryType: 'UZ' | 'XORIJ';

  @ApiProperty({ example: '01A123BB', description: 'UZ: 01A123BB; XORIJ: erkin' })
  @Transform(({ value }) => stripAndUppercase(value))
  @ValidateIf((o: CreateVehicleDto) => o.plateCountryType === 'UZ')
  @Matches(/^\d{2}[A-Z]\d{3}[A-Z]{2}$/, {
    message: "UZ davlat raqami formati noto'g'ri (01A123BB)",
  })
  @ValidateIf((o: CreateVehicleDto) => o.plateCountryType === 'XORIJ')
  @MinLength(4, { message: 'Xorij raqami kamida 4 belgi' })
  plateNumber: string;

  @ApiProperty({ example: 'AAF' })
  @Transform(({ value }) => stripAndUppercase(value))
  @Matches(/^[A-Z]{2,4}$/, { message: "Texpasport seriyasi noto'g'ri" })
  techSeries: string;

  @ApiProperty({ example: '1234567' })
  @Matches(/^\d{7}$/, { message: 'Texpasport raqami 7 ta raqam' })
  techNumber: string;

  @ApiProperty({ example: 'Chevrolet Cobalt' })
  @IsString()
  @MinLength(2)
  model: string;

  @ApiProperty({ example: 'yengil-avto' })
  @IsString()
  @MinLength(2)
  vehicleType: string;

  @ApiProperty({ example: '2020-05-12' })
  @IsDateString({}, { message: "Texpasport berilgan sana noto'g'ri" })
  issuedDate: string;

  @ApiProperty({ example: 2020 })
  @IsInt()
  @Min(1970, { message: 'Chiqarilgan yili 1970 dan kichik bo\'lmasin' })
  @Max(CURRENT_YEAR, { message: 'Chiqarilgan yili joriy yildan katta bo\'lmasin' })
  manufactureYear: number;

  @ApiProperty({ example: 'XTA210940L1234567' })
  @Transform(({ value }) => stripAndUppercase(value))
  @Matches(/^[A-HJ-NPR-Z0-9]{6,17}$/, { message: "Kuzov/VIN formati noto'g'ri" })
  vinNumber: string;

  @ApiProperty({ example: 'A15SMS1234567' })
  @Transform(({ value }) => stripAndUppercase(value))
  @IsString()
  @MinLength(4)
  engineNumber: string;

  @ApiProperty({ example: 'toshkent-shahri' })
  @IsIn(REGIONS, { message: 'Hudud noto\'g\'ri' })
  region: string;

  @ApiProperty({ example: '+998901234567' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.replace(/\s+/g, '') : value,
  )
  @Matches(UZ_PHONE_REGEX, { message: UZ_PHONE_MESSAGE })
  ownerPhone: string;
}
