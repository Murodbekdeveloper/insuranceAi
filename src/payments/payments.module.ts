import { Module } from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { PaymentsController } from './payments.controller';
import { MockPaymentProvider } from './providers/mock-payment.provider';
import { PAYMENT_PROVIDER } from './providers/payment-provider.interface';
import { PolicyDocumentsModule } from '../policy-documents/policy-documents.module';

@Module({
  imports: [PolicyDocumentsModule],
  controllers: [PaymentsController],
  providers: [
    PaymentsService,
    // Adapter pattern: real provider'ga o'tishda faqat shu satr almashtiriladi
    { provide: PAYMENT_PROVIDER, useClass: MockPaymentProvider },
  ],
  exports: [PaymentsService],
})
export class PaymentsModule {}
