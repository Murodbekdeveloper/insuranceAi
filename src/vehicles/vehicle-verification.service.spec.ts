import { VehicleVerificationService } from './vehicle-verification.service';

describe('VehicleVerificationService', () => {
  let service: VehicleVerificationService;

  beforeEach(() => {
    service = new VehicleVerificationService();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  const baseInput = {
    plateNumber: '01A123BC',
    plateCountryType: 'UZ' as const,
    techSeries: 'AB',
    techNumber: '1234567',
    vinNumber: 'WBA1234567890ABCD',
  };

  it('returns valid: true for a properly formatted plate number', async () => {
    const promise = service.verify(baseInput);
    jest.advanceTimersByTime(1500);
    const result = await promise;

    expect(result.valid).toBe(true);
    expect(result.ownerMatch).toBe(true);
    expect(result.message).toContain('tasdiqlandi');
  });

  it('returns valid: false for a short plate number (< 4 chars)', async () => {
    const promise = service.verify({ ...baseInput, plateNumber: 'AB' });
    jest.advanceTimersByTime(1500);
    const result = await promise;

    expect(result.valid).toBe(false);
    expect(result.ownerMatch).toBe(false);
  });

  it('returns valid: false for an empty plate number', async () => {
    const promise = service.verify({ ...baseInput, plateNumber: '' });
    jest.advanceTimersByTime(1500);
    const result = await promise;

    expect(result.valid).toBe(false);
  });

  it('normalizes plate number (strips spaces, uppercases)', async () => {
    const promise = service.verify({ ...baseInput, plateNumber: '01 a 123 bc' });
    jest.advanceTimersByTime(1500);
    const result = await promise;

    expect(result.valid).toBe(true);
  });

  it('returns valid: false for plate with only special characters', async () => {
    const promise = service.verify({ ...baseInput, plateNumber: '----' });
    jest.advanceTimersByTime(1500);
    const result = await promise;

    expect(result.valid).toBe(false);
  });

  it('handles XORIJ plate country type', async () => {
    const promise = service.verify({
      ...baseInput,
      plateCountryType: 'XORIJ',
      plateNumber: 'D1234XY',
    });
    jest.advanceTimersByTime(1500);
    const result = await promise;

    expect(result.valid).toBe(true);
  });
});
