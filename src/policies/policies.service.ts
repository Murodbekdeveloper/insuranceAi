import { Injectable, NotFoundException } from '@nestjs/common';
import { Policy, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { TariffsService } from '../tariffs/tariffs.service';
import {
  PremiumBreakdown,
  PremiumCalculatorService,
} from '../tariffs/premium-calculator.service';
import { VehicleVerificationService } from '../vehicles/vehicle-verification.service';
import { DriversService } from '../drivers/drivers.service';
import {
  InvalidPolicyStateException,
  VehicleVerificationFailedException,
  InsufficientDriversException,
} from '../common/exceptions/app.exceptions';
import { generatePolicyNumber } from '../common/utils/policy-number.util';
import { CreatePolicyDto } from './dto/create-policy.dto';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { CreateDriversDto } from './dto/create-drivers.dto';

@Injectable()
export class PoliciesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tariffs: TariffsService,
    private readonly calculator: PremiumCalculatorService,
    private readonly verification: VehicleVerificationService,
    private readonly drivers: DriversService,
  ) {}

  async create(userId: string, dto: CreatePolicyDto): Promise<Policy> {
    return this.prisma.policy.create({
      data: {
        userId,
        residencyType: dto.residencyType,
        durationMonths: dto.durationMonths ?? 12,
        durationDays: dto.durationDays ?? null,
        status: 'DRAFT',
      },
    });
  }

  async findAll(userId: string): Promise<Policy[]> {
    return this.prisma.policy.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: { drivers: true, payment: true },
    });
  }

  async findOne(userId: string, id: string) {
    const policy = await this.prisma.policy.findFirst({
      where: { id, userId },
      include: { drivers: true, payment: true },
    });
    if (!policy) {
      throw new NotFoundException('Polis topilmadi');
    }
    return policy;
  }

  /** Step 4 — avto ma'lumotlari + texpasport tekshiruvi */
  async updateVehicle(userId: string, id: string, dto: CreateVehicleDto) {
    await this.findOne(userId, id);

    const result = await this.verification.verify({
      plateNumber: dto.plateNumber,
      plateCountryType: dto.plateCountryType,
      techSeries: dto.techSeries,
      techNumber: dto.techNumber,
      vinNumber: dto.vinNumber,
    });

    if (!result.valid) {
      throw new VehicleVerificationFailedException(result.message);
    }

    return this.prisma.policy.update({
      where: { id },
      data: {
        vehicleWeightType: dto.vehicleWeightType,
        plateCountryType: dto.plateCountryType,
        plateNumber: dto.plateNumber,
        techSeries: dto.techSeries,
        techNumber: dto.techNumber,
        model: dto.model,
        vehicleType: dto.vehicleType,
        issuedDate: new Date(dto.issuedDate),
        manufactureYear: dto.manufactureYear,
        vinNumber: dto.vinNumber,
        engineNumber: dto.engineNumber,
        region: dto.region,
        ownerPhone: dto.ownerPhone,
        verifiedAt: new Date(),
      },
      include: { drivers: true },
    });
  }

  /** Step 5 — haydovchilar. Server-side qattiq tekshiruv (frontend'ga ishonmaydi) */
  async updateDrivers(userId: string, id: string, dto: CreateDriversDto) {
    await this.findOne(userId, id);

    if (dto.driverMode === 'LIMITED') {
      if (!dto.drivers || dto.drivers.length < 1 || dto.drivers.length > 5) {
        throw new InsufficientDriversException();
      }
      await this.drivers.replaceForPolicy(id, dto.drivers);
    } else {
      // UNLIMITED — haydovchilar ro'yxati bo'sh bo'lishi shart
      if (dto.drivers && dto.drivers.length > 0) {
        throw new InsufficientDriversException(
          'Cheklanmagan rejimda haydovchilar ro\'yxati bo\'sh bo\'lishi kerak',
        );
      }
      await this.drivers.replaceForPolicy(id, []);
    }

    return this.prisma.policy.update({
      where: { id },
      data: { driverMode: dto.driverMode },
      include: { drivers: true },
    });
  }

  /** Step 6 — narx hisoblash (breakdown bilan), natija bazaga ham yoziladi */
  async calculatePremium(userId: string, id: string): Promise<PremiumBreakdown> {
    const policy = await this.findOne(userId, id);
    this.assertVehicleAndDriversReady(policy);

    const breakdown = await this.computeBreakdown(policy);
    await this.saveBreakdown(id, breakdown);

    return breakdown;
  }

  /** Step 6 → 7 — to'lovga tayyorlash */
  async confirm(userId: string, id: string) {
    const policy = await this.findOne(userId, id);
    this.assertVehicleAndDriversReady(policy);

    if (policy.status !== 'DRAFT') {
      throw new InvalidPolicyStateException(
        'Faqat DRAFT holatidagi polis tasdiqlanishi mumkin',
      );
    }

    const breakdown = await this.computeBreakdown(policy);

    return this.prisma.policy.update({
      where: { id },
      data: {
        status: 'PENDING_PAYMENT',
        ...this.breakdownToData(breakdown),
      },
      include: { drivers: true },
    });
  }

  // ---- Helpers ------------------------------------------------------------

  private async computeBreakdown(
    policy: Policy & { drivers?: unknown[] },
  ): Promise<PremiumBreakdown> {
    const tariffMap = await this.tariffs.getTariffMap();
    return this.calculator.calculate(
      {
        vehicleType: policy.vehicleType ?? 'yengil-avto',
        region: policy.region ?? '',
        driverMode: policy.driverMode ?? 'LIMITED',
        residencyType: policy.residencyType,
        durationMonths: policy.durationMonths,
        durationDays: policy.durationDays ?? undefined,
      },
      tariffMap,
      policy.vehicleWeightType ?? 'YENGIL',
    );
  }

  private assertVehicleAndDriversReady(policy: Policy): void {
    if (!policy.verifiedAt || !policy.plateNumber) {
      throw new InvalidPolicyStateException(
        'Avtomobil ma\'lumotlari to\'ldirilmagan',
      );
    }
    if (!policy.driverMode) {
      throw new InvalidPolicyStateException('Haydovchilar tanlanmagan');
    }
  }

  generatePolicyNumber(): string {
    return generatePolicyNumber();
  }

  private breakdownToData(breakdown: PremiumBreakdown) {
    return {
      basePremium: breakdown.basePremium,
      finalPremium: breakdown.total,
      appliedCoefficients: breakdown as unknown as Prisma.InputJsonValue,
    };
  }

  private async saveBreakdown(
    id: string,
    breakdown: PremiumBreakdown,
  ): Promise<void> {
    await this.prisma.policy.update({
      where: { id },
      data: this.breakdownToData(breakdown),
    });
  }
}
