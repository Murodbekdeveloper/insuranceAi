/**
 * TariffRate jadvalidagi koeffitsient kalitlari. Bularning barchasi bazada
 * saqlanadi va admin tomonidan tahrirlanadi — hech qachon hardcode qilinmaydi.
 * Bu yerda faqat kalit nomlari va boshlang'ich (seed) qiymatlari turadi.
 */
export const TARIFF_KEYS = {
  INSURED_SUM: 'INSURED_SUM',

  // Bazaviy stavka koeffitsientlari (sug'urta summasiga nisbatan)
  BASE_YENGIL: 'BASE_YENGIL',
  BASE_OGIR: 'BASE_OGIR',
  BASE_MOTO: 'BASE_MOTO',

  // Hudud koeffitsienti
  REGION_TASHKENT: 'REGION_TASHKENT',
  REGION_DEFAULT: 'REGION_DEFAULT',

  // Haydovchilar koeffitsienti
  DRIVER_LIMITED: 'DRIVER_LIMITED',
  DRIVER_UNLIMITED: 'DRIVER_UNLIMITED',

  // Norezident / xorijiy raqam koeffitsienti
  NONRESIDENT: 'NONRESIDENT',

  // Muddat koeffitsientlari
  DURATION_12: 'DURATION_12',
  DURATION_6: 'DURATION_6',
  DURATION_SHORT_MIN: 'DURATION_SHORT_MIN',

  // Avariya tarixi (MVP'da 1.0, kelajakda foydalanuvchi tarixiga ulanadi)
  ACCIDENT_DEFAULT: 'ACCIDENT_DEFAULT',
} as const;

export type TariffKey = (typeof TARIFF_KEYS)[keyof typeof TARIFF_KEYS];

export interface SeedTariff {
  key: TariffKey;
  value: number;
  description: string;
}

/** 2026-yil boshidagi taxminiy qiymatlar (ochiq manbalardan) */
export const DEFAULT_TARIFFS: SeedTariff[] = [
  { key: TARIFF_KEYS.INSURED_SUM, value: 80_000_000, description: "Sug'urta summasi (so'm)" },
  { key: TARIFF_KEYS.BASE_YENGIL, value: 0.002, description: 'Yengil avtomobil bazaviy stavka' },
  { key: TARIFF_KEYS.BASE_OGIR, value: 0.0035, description: 'Yuk/avtobus/mikroavtobus bazaviy stavka' },
  { key: TARIFF_KEYS.BASE_MOTO, value: 0.0008, description: 'Mototsikl/traktor bazaviy stavka' },
  { key: TARIFF_KEYS.REGION_TASHKENT, value: 1.2, description: 'Toshkent shahri/viloyati koeffitsienti' },
  { key: TARIFF_KEYS.REGION_DEFAULT, value: 1.0, description: "Boshqa viloyatlar koeffitsienti" },
  { key: TARIFF_KEYS.DRIVER_LIMITED, value: 1.0, description: 'Cheklangan haydovchilar koeffitsienti' },
  { key: TARIFF_KEYS.DRIVER_UNLIMITED, value: 2.0, description: 'Cheklanmagan (VIP) koeffitsienti' },
  { key: TARIFF_KEYS.NONRESIDENT, value: 2.0, description: 'Norezident/xorijiy raqam koeffitsienti' },
  { key: TARIFF_KEYS.DURATION_12, value: 1.0, description: '12 oylik muddat koeffitsienti' },
  { key: TARIFF_KEYS.DURATION_6, value: 0.7, description: '6 oylik muddat koeffitsienti' },
  { key: TARIFF_KEYS.DURATION_SHORT_MIN, value: 0.15, description: 'Qisqa muddatli minimal koeffitsient' },
  { key: TARIFF_KEYS.ACCIDENT_DEFAULT, value: 1.0, description: 'Avariya tarixi (standart)' },
];

/** Viloyatlar — Toshkent koeffitsienti qaysi region id'larga tegishli */
export const TASHKENT_REGION_IDS = ['toshkent-shahri', 'toshkent'];

export const REGIONS = [
  'toshkent-shahri',
  'toshkent',
  'andijon',
  'buxoro',
  'fargona',
  'jizzax',
  'namangan',
  'navoiy',
  'qashqadaryo',
  'samarqand',
  'sirdaryo',
  'surxondaryo',
  'xorazm',
  'qoraqalpogiston',
];
