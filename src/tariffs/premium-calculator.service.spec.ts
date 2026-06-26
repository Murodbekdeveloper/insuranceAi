import {
  PremiumCalculatorService,
  PremiumInput,
  WeightTypeInput,
} from './premium-calculator.service';
import { DEFAULT_TARIFFS } from './tariff-keys';

describe('PremiumCalculatorService', () => {
  let service: PremiumCalculatorService;
  const tariffs: Record<string, number> = {};

  beforeAll(() => {
    for (const t of DEFAULT_TARIFFS) tariffs[t.key] = t.value;
  });

  beforeEach(() => {
    service = new PremiumCalculatorService();
  });

  const baseInput: PremiumInput = {
    vehicleType: 'yengil-avto',
    region: 'andijon',
    driverMode: 'LIMITED',
    residencyType: 'RESIDENT',
    durationMonths: 12,
  };

  const calc = (i: Partial<PremiumInput>, w: WeightTypeInput = 'YENGIL') =>
    service.calculate({ ...baseInput, ...i }, tariffs, w);

  it('yengil avto, viloyat, cheklangan, rezident, 12 oy = 160 000', () => {
    // 80_000_000 * 0.002 * 1.0 * 1.0 * 1.0 * 1.0 = 160000
    expect(calc({}).total).toBe(160_000);
  });

  it('Toshkent shahri koeffitsienti (×1.2)', () => {
    expect(calc({ region: 'toshkent-shahri' }).total).toBe(192_000);
  });

  it('Toshkent viloyati ham ×1.2', () => {
    expect(calc({ region: 'toshkent' }).total).toBe(192_000);
  });

  it('cheklanmagan (VIP) haydovchi ×2', () => {
    expect(calc({ driverMode: 'UNLIMITED' }).total).toBe(320_000);
  });

  it('yuk avtomobili (og\'ir) bazaviy stavka 0.0035 = 280 000', () => {
    expect(calc({ vehicleType: 'yuk-avto' }, 'OGIR').total).toBe(280_000);
  });

  it('mototsikl bazaviy stavka 0.0008 = 64 000', () => {
    expect(calc({ vehicleType: 'mototsikl' }).total).toBe(64_000);
  });

  it('norezident ×2 koeffitsienti', () => {
    const r = calc({ residencyType: 'NON_RESIDENT' });
    expect(r.total).toBe(320_000);
    expect(r.lines.some((l) => l.key === 'NONRESIDENT')).toBe(true);
  });

  it('6 oylik muddat ×0.7 = 112 000', () => {
    expect(calc({ durationMonths: 6 }).total).toBe(112_000);
  });

  it('norezident qisqa muddat (30 kun) — min 0.15 koeffitsient qo\'llanadi', () => {
    // 30/365 = 0.082 < 0.15 -> min 0.15 ishlatiladi: 160000 * 0.15 * 2 = 48000
    const r = calc({
      residencyType: 'NON_RESIDENT',
      durationMonths: 0,
      durationDays: 30,
    });
    expect(r.total).toBe(48_000);
  });

  it('norezident qisqa muddat (90 kun) proporsional (>0.15)', () => {
    // 90/365 = 0.2466 > 0.15 -> 160000 * 0.2466 * 2 ≈ 78904
    const r = calc({
      residencyType: 'NON_RESIDENT',
      durationMonths: 0,
      durationDays: 90,
    });
    expect(r.total).toBeGreaterThan(70_000);
    expect(r.total).toBeLessThan(85_000);
  });

  it('qisqa muddat minimal koeffitsient (0.15) ostiga tushmaydi', () => {
    // 5 kun -> 5/365=0.0137 < 0.15 -> 0.15 ishlatiladi
    const factor = service.resolveDurationFactor(0, 5, tariffs);
    expect(factor).toBe(0.15);
  });

  it('barcha koeffitsientlar kombinatsiyasi (Toshkent + VIP + og\'ir)', () => {
    // 80_000_000*0.0035 *1.2 *2 *1 *1 = 280000*1.2*2 = 672000
    expect(calc({ region: 'toshkent', driverMode: 'UNLIMITED', vehicleType: 'avtobus' }, 'OGIR').total).toBe(
      672_000,
    );
  });

  it('breakdown lines va totalTiyin to\'g\'ri', () => {
    const r = calc({});
    expect(r.totalTiyin).toBe(r.total * 100);
    expect(r.insuredSum).toBe(80_000_000);
    expect(r.lines.length).toBeGreaterThanOrEqual(5);
  });
});
