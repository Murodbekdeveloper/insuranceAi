import { Module } from '@nestjs/common';
import { PoliciesService } from './policies.service';
import { PoliciesController } from './policies.controller';
import { TariffsModule } from '../tariffs/tariffs.module';
import { VehiclesModule } from '../vehicles/vehicles.module';
import { DriversModule } from '../drivers/drivers.module';
import { PaymentsModule } from '../payments/payments.module';
import { PolicyDocumentsModule } from '../policy-documents/policy-documents.module';

@Module({
  imports: [
    TariffsModule,
    VehiclesModule,
    DriversModule,
    PaymentsModule,
    PolicyDocumentsModule,
  ],
  controllers: [PoliciesController],
  providers: [PoliciesService],
  exports: [PoliciesService],
})
export class PoliciesModule {}
