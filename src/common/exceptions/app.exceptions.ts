import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * Barcha biznes-logika xatolari uchun bazaviy klass. Har biri aniq HTTP status
 * va mashina o'qiy oladigan `code` bilan keladi — frontend shu kodga qarab
 * harakat qiladi (masalan, silent-refresh yoki retry).
 */
export class AppException extends HttpException {
  constructor(
    public readonly code: string,
    message: string,
    status: HttpStatus,
  ) {
    super({ code, message }, status);
  }
}

export class VehicleVerificationFailedException extends AppException {
  constructor(message = "Transport vositasi ma'lumotlari tasdiqlanmadi") {
    super('VEHICLE_VERIFICATION_FAILED', message, HttpStatus.BAD_REQUEST);
  }
}

export class InsufficientDriversException extends AppException {
  constructor(message = "Haydovchilar soni noto'g'ri (cheklangan: 1-5 nafar)") {
    super('INSUFFICIENT_DRIVERS', message, HttpStatus.BAD_REQUEST);
  }
}

export class PaymentDeclinedException extends AppException {
  constructor(message = 'To‘lov rad etildi. Boshqa karta bilan urinib ko‘ring') {
    super('PAYMENT_DECLINED', message, HttpStatus.PAYMENT_REQUIRED);
  }
}

export class InvalidPolicyStateException extends AppException {
  constructor(message = "Polis holati bu amal uchun mos emas") {
    super('INVALID_POLICY_STATE', message, HttpStatus.CONFLICT);
  }
}

export class TokenExpiredException extends AppException {
  constructor(message = 'Token muddati tugagan') {
    super('TOKEN_EXPIRED', message, HttpStatus.UNAUTHORIZED);
  }
}

export class TokenInvalidException extends AppException {
  constructor(message = "Token yaroqsiz") {
    super('TOKEN_INVALID', message, HttpStatus.UNAUTHORIZED);
  }
}

export class TokenRevokedException extends AppException {
  constructor(message = 'Token bekor qilingan') {
    super('TOKEN_REVOKED', message, HttpStatus.UNAUTHORIZED);
  }
}
