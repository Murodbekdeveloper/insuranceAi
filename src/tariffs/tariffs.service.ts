import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DEFAULT_TARIFFS } from './tariff-keys';

@Injectable()
export class TariffsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Barcha koeffitsientlarni { key: value } map ko'rinishida qaytaradi */
  async getTariffMap(): Promise<Record<string, number>> {
    const rows = await this.prisma.tariffRate.findMany();
    const map: Record<string, number> = {};

    // Bazada bo'lmasa, default qiymatlar fallback bo'ladi (calculator hech qachon undefined olmaydi)
    for (const t of DEFAULT_TARIFFS) {
      map[t.key] = t.value;
    }
    for (const row of rows) {
      map[row.key] = row.value;
    }
    return map;
  }

  async findAll() {
    const rows = await this.prisma.tariffRate.findMany({
      orderBy: { key: 'asc' },
    });
    return rows.length ? rows : DEFAULT_TARIFFS;
  }

  async update(key: string, value: number) {
    const existing = await this.prisma.tariffRate.findUnique({ where: { key } });
    if (!existing) {
      throw new NotFoundException(`Tariff koeffitsienti topilmadi: ${key}`);
    }
    return this.prisma.tariffRate.update({
      where: { key },
      data: { value },
    });
  }
}
