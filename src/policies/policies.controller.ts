import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  CurrentUser,
  type AuthUser,
} from '../common/decorators/current-user.decorator';
import { PoliciesService } from './policies.service';
import { PaymentsService } from '../payments/payments.service';
import { PolicyDocumentsService } from '../policy-documents/policy-documents.service';
import { CreatePolicyDto } from './dto/create-policy.dto';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { CreateDriversDto } from './dto/create-drivers.dto';
import { PayPolicyDto } from './dto/pay-policy.dto';

@ApiTags('policies')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('policies')
export class PoliciesController {
  constructor(
    private readonly policies: PoliciesService,
    private readonly payments: PaymentsService,
    private readonly documents: PolicyDocumentsService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Yangi draft polis yaratish' })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreatePolicyDto) {
    return this.policies.create(user.userId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Foydalanuvchining barcha polislari' })
  findAll(@CurrentUser() user: AuthUser) {
    return this.policies.findAll(user.userId);
  }

  @Get(':id')
  @ApiOperation({ summary: "To'liq polis ma'lumoti" })
  findOne(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.policies.findOne(user.userId, id);
  }

  @Patch(':id/vehicle')
  @ApiOperation({ summary: "Step 4 — avtomobil ma'lumotlari" })
  updateVehicle(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: CreateVehicleDto,
  ) {
    return this.policies.updateVehicle(user.userId, id, dto);
  }

  @Patch(':id/drivers')
  @ApiOperation({ summary: 'Step 5 — haydovchilar' })
  updateDrivers(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: CreateDriversDto,
  ) {
    return this.policies.updateDrivers(user.userId, id, dto);
  }

  @Get(':id/premium')
  @ApiOperation({ summary: 'Step 6 — narx hisoblash (breakdown)' })
  premium(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.policies.calculatePremium(user.userId, id);
  }

  @Post(':id/confirm')
  @ApiOperation({ summary: "Step 6→7 — to'lovga tayyorlash" })
  confirm(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.policies.confirm(user.userId, id);
  }

  @Post(':id/pay')
  @ApiOperation({ summary: "Step 7 — to'lov" })
  pay(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: PayPolicyDto,
  ) {
    return this.payments.payForPolicy(user.userId, id, dto.cardId);
  }

  @Get(':id/pdf')
  @ApiOperation({ summary: 'Polis PDF yuklab olish' })
  async pdf(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { file, filename } = await this.documents.getPdfStream(
      user.userId,
      id,
    );
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
    });
    return file;
  }
}
