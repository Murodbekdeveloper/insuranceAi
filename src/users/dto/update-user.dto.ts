import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, Matches, MinLength } from 'class-validator';
import {
  UZ_PHONE_REGEX,
  UZ_PHONE_MESSAGE,
} from '../../common/constants/validation.constants';

export class UpdateUserDto {
  @ApiProperty({ required: false, example: 'Jamshid Akbarov' })
  @IsOptional()
  @IsString()
  @MinLength(3)
  fullName?: string;

  @ApiProperty({ required: false, example: '+998901234567' })
  @IsOptional()
  @Matches(UZ_PHONE_REGEX, { message: UZ_PHONE_MESSAGE })
  phone?: string;
}
