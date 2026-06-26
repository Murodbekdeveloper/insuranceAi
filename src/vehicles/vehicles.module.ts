import { Module } from '@nestjs/common';
import { VehicleVerificationService } from './vehicle-verification.service';

@Module({
  providers: [VehicleVerificationService],
  exports: [VehicleVerificationService],
})
export class VehiclesModule {}
