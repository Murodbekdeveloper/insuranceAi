import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DriverDto } from '../policies/dto/create-drivers.dto';

@Injectable()
export class DriversService {
  constructor(private readonly prisma: PrismaService) {}

  /** Polisning eski haydovchilarini almashtirib, yangilarini saqlaydi */
  async replaceForPolicy(policyId: string, drivers: DriverDto[]): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.driver.deleteMany({ where: { policyId } }),
      this.prisma.driver.createMany({
        data: drivers.map((d) => ({
          policyId,
          fullName: d.fullName,
          passportSeries: d.passportSeries,
          passportNumber: d.passportNumber,
          birthDate: new Date(d.birthDate),
        })),
      }),
    ]);
  }
}
