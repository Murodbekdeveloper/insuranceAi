import { HttpStatus } from '@nestjs/common';
import {
  AppException,
  VehicleVerificationFailedException,
  InsufficientDriversException,
  PaymentDeclinedException,
  InvalidPolicyStateException,
  TokenExpiredException,
  TokenInvalidException,
  TokenRevokedException,
} from './app.exceptions';

describe('AppException', () => {
  it('stores code, message, and status', () => {
    const ex = new AppException('TEST_CODE', 'test message', HttpStatus.BAD_REQUEST);
    expect(ex.code).toBe('TEST_CODE');
    expect(ex.getStatus()).toBe(HttpStatus.BAD_REQUEST);
    const res = ex.getResponse() as { code: string; message: string };
    expect(res.code).toBe('TEST_CODE');
    expect(res.message).toBe('test message');
  });
});

describe('VehicleVerificationFailedException', () => {
  it('has correct code and default message', () => {
    const ex = new VehicleVerificationFailedException();
    expect(ex.code).toBe('VEHICLE_VERIFICATION_FAILED');
    expect(ex.getStatus()).toBe(HttpStatus.BAD_REQUEST);
  });

  it('accepts custom message', () => {
    const ex = new VehicleVerificationFailedException('custom');
    const res = ex.getResponse() as { message: string };
    expect(res.message).toBe('custom');
  });
});

describe('InsufficientDriversException', () => {
  it('has correct code and status', () => {
    const ex = new InsufficientDriversException();
    expect(ex.code).toBe('INSUFFICIENT_DRIVERS');
    expect(ex.getStatus()).toBe(HttpStatus.BAD_REQUEST);
  });
});

describe('PaymentDeclinedException', () => {
  it('has correct code and status', () => {
    const ex = new PaymentDeclinedException();
    expect(ex.code).toBe('PAYMENT_DECLINED');
    expect(ex.getStatus()).toBe(HttpStatus.PAYMENT_REQUIRED);
  });
});

describe('InvalidPolicyStateException', () => {
  it('has correct code and status', () => {
    const ex = new InvalidPolicyStateException();
    expect(ex.code).toBe('INVALID_POLICY_STATE');
    expect(ex.getStatus()).toBe(HttpStatus.CONFLICT);
  });
});

describe('TokenExpiredException', () => {
  it('has correct code and status', () => {
    const ex = new TokenExpiredException();
    expect(ex.code).toBe('TOKEN_EXPIRED');
    expect(ex.getStatus()).toBe(HttpStatus.UNAUTHORIZED);
  });
});

describe('TokenInvalidException', () => {
  it('has correct code and status', () => {
    const ex = new TokenInvalidException();
    expect(ex.code).toBe('TOKEN_INVALID');
    expect(ex.getStatus()).toBe(HttpStatus.UNAUTHORIZED);
  });
});

describe('TokenRevokedException', () => {
  it('has correct code and status', () => {
    const ex = new TokenRevokedException();
    expect(ex.code).toBe('TOKEN_REVOKED');
    expect(ex.getStatus()).toBe(HttpStatus.UNAUTHORIZED);
  });
});
