import { Injectable, Logger } from '@nestjs/common';

export interface VehicleVerificationInput {
  plateNumber: string;
  plateCountryType: 'UZ' | 'XORIJ';
  techSeries: string;
  techNumber: string;
  vinNumber: string;
}

export interface VerificationResult {
  valid: boolean;
  ownerMatch: boolean;
  message: string;
}

/**
 * Real hayotda bu IIV/YHXX bazasiga so'rov yuboradi. Strategy pattern:
 * keyinroq real provider shu interfeysni implement qiladi va faqat shu
 * class almashtiriladi.
 */
export interface VehicleVerificationProvider {
  verify(data: VehicleVerificationInput): Promise<VerificationResult>;
}

@Injectable()
export class VehicleVerificationService implements VehicleVerificationProvider {
  private readonly logger = new Logger(VehicleVerificationService.name);

  async verify(data: VehicleVerificationInput): Promise<VerificationResult> {
    // Real tarmoq kechikishi simulyatsiyasi
    await new Promise((r) => setTimeout(r, 1500));

    const plate = (data.plateNumber ?? '').replace(/\s/g, '').toUpperCase();

    // Faqat aniq noto'g'ri format yoki bo'sh raqamda valid: false
    const valid = plate.length >= 4 && /[A-Z0-9]/.test(plate);

    this.logger.log(
      `Texpasport tekshiruvi: ${plate} -> ${valid ? 'OK' : 'FAILED'}`,
    );

    return {
      valid,
      ownerMatch: valid,
      message: valid
        ? "Transport vositasi ma'lumotlari tasdiqlandi"
        : "Davlat raqami yoki texpasport ma'lumotlari noto'g'ri",
    };
  }
}
