import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminGuard } from '../auth/guards/admin.guard';
import { TariffsService } from './tariffs.service';
import { UpdateTariffDto } from './dto/tariff.dto';

@ApiTags('tariffs')
@Controller('tariffs')
export class TariffsController {
  constructor(private readonly tariffsService: TariffsService) {}

  @Get()
  @ApiOperation({ summary: 'Joriy tariff koeffitsientlari' })
  findAll() {
    return this.tariffsService.findAll();
  }

  @Patch(':key')
  @UseGuards(JwtAuthGuard, AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Koeffitsientni yangilash (admin)' })
  update(@Param('key') key: string, @Body() dto: UpdateTariffDto) {
    return this.tariffsService.update(key, dto.value);
  }
}
