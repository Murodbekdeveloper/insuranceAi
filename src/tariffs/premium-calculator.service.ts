import { Injectable } from '@nestjs/common';
import { TARIFF_KEYS, TASHKENT_REGION_IDS } from './tariff-keys';

export type DriverModeInput = 'LIMITED' | 'UNLIMITED';
export type WeightTypeInput = 'OGIR' | 'YENGIL';
export type ResidencyInput = 'RESIDENT' | 'NON_RESIDENT';

export interface PremiumInput {
  vehicleType: string; // "yengil-avto" | "yuk-avto" | "mototsikl" | ...
  region: string; // region id, masalan "toshkent-shahri"
  driverMode: DriverModeInput;
  residencyType: ResidencyInput;
  durationMonths: number; // 12 | 6 | (norezident uchun kun emas, oy)
  durationDays?: number; // norezident qisqa muddat uchun (15-90)
}

export interface PremiumLine {
  key: string;
  label: string;
  factor: number;
}

export interface PremiumBreakdown {
  insuredSum: number;
  basePremium: number; // so'mda (sug'urta summasi × bazaviy stavka)
  lines: PremiumLine[];
  total: number; // so'mda
  totalTiyin: number; // tiyin'da (audit/payment uchun)
}

type TariffMap = Record<string, number>;

/**
 * OSAGO narx hisoblash — SOF FUNKSIYALAR (side-effect'siz).
 * Barcha koeffitsientlar tashqaridan (TariffMap) keladi, hardcode emas.
 */
@Injectable()
export class PremiumCalculatorService {
  /** Transport turini bazaviy stavka kategoriyasiga moslaydi */
  resolveBaseRate(
    vehicleType: string,
    weightType: WeightTypeInput,
    tariffs: TariffMap,
  ): { key: string; value: number } {
    const t = (vehicleType ?? '').toLowerCase();

    if (t.includes('mototsikl') || t.includes('moped') || t.includes('traktor')) {
      return { key: TARIFF_KEYS.BASE_MOTO, value: tariffs[TARIFF_KEYS.BASE_MOTO] };
    }

    const isHeavy =
      weightType === 'OGIR' ||
      t.includes('yuk') ||
      t.includes('avtobus') ||
      t.includes('mikroavtobus');

    if (isHeavy) {
      return { key: TARIFF_KEYS.BASE_OGIR, value: tariffs[TARIFF_KEYS.BASE_OGIR] };
    }

    return { key: TARIFF_KEYS.BASE_YENGIL, value: tariffs[TARIFF_KEYS.BASE_YENGIL] };
  }

  resolveRegionFactor(region: string, tariffs: TariffMap): number {
    return TASHKENT_REGION_IDS.includes(region)
      ? tariffs[TARIFF_KEYS.REGION_TASHKENT]
      : tariffs[TARIFF_KEYS.REGION_DEFAULT];
  }

  resolveDriverFactor(mode: DriverModeInput, tariffs: TariffMap): number {
    return mode === 'UNLIMITED'
      ? tariffs[TARIFF_KEYS.DRIVER_UNLIMITED]
      : tariffs[TARIFF_KEYS.DRIVER_LIMITED];
  }

  /** Muddat koeffitsienti: 12 oy=1.0, 6 oy=0.7, qisqa kunlar=kun/365 (min 0.15) */
  resolveDurationFactor(
    durationMonths: number,
    durationDays: number | undefined,
    tariffs: TariffMap,
  ): number {
    if (durationDays && durationDays > 0 && durationDays < 365) {
      const proportional = durationDays / 365;
      const min = tariffs[TARIFF_KEYS.DURATION_SHORT_MIN];
      return Math.max(proportional, min);
    }
    if (durationMonths <= 6) {
      return tariffs[TARIFF_KEYS.DURATION_6];
    }
    return tariffs[TARIFF_KEYS.DURATION_12];
  }

  /** Asosiy hisob — to'liq breakdown bilan */
  calculate(
    input: PremiumInput,
    tariffs: TariffMap,
    weightType: WeightTypeInput,
  ): PremiumBreakdown {
    const insuredSum = tariffs[TARIFF_KEYS.INSURED_SUM];

    const baseRate = this.resolveBaseRate(input.vehicleType, weightType, tariffs);
    const regionFactor = this.resolveRegionFactor(input.region, tariffs);
    const driverFactor = this.resolveDriverFactor(input.driverMode, tariffs);
    const durationFactor = this.resolveDurationFactor(
      input.durationMonths,
      input.durationDays,
      tariffs,
    );
    const accidentFactor = tariffs[TARIFF_KEYS.ACCIDENT_DEFAULT];

    const basePremium = insuredSum * baseRate.value;

    const lines: PremiumLine[] = [
      { key: baseRate.key, label: 'Bazaviy stavka', factor: baseRate.value },
      { key: 'REGION', label: 'Hudud koeffitsienti', factor: regionFactor },
      { key: 'DRIVER', label: 'Haydovchilar koeffitsienti', factor: driverFactor },
      { key: 'DURATION', label: 'Muddat koeffitsienti', factor: durationFactor },
      { key: 'ACCIDENT', label: 'Avariya tarixi', factor: accidentFactor },
    ];

    let total =
      basePremium * regionFactor * driverFactor * durationFactor * accidentFactor;

    if (input.residencyType === 'NON_RESIDENT') {
      const nonResidentFactor = tariffs[TARIFF_KEYS.NONRESIDENT];
      lines.push({
        key: 'NONRESIDENT',
        label: 'Norezident koeffitsienti',
        factor: nonResidentFactor,
      });
      total *= nonResidentFactor;
    }

    total = Math.round(total);

    return {
      insuredSum,
      basePremium: Math.round(basePremium),
      lines,
      total,
      totalTiyin: total * 100,
    };
  }
}
