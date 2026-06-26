import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { PolicyDocumentsService } from './policy-documents.service';
import { PolicyPdfProcessor } from './processors/policy-pdf.processor';
import { PolicyEmailProcessor } from './processors/policy-email.processor';
import { EMAIL_QUEUE, PDF_QUEUE } from './queue.constants';

@Module({
  imports: [
    BullModule.registerQueue({ name: PDF_QUEUE }, { name: EMAIL_QUEUE }),
  ],
  providers: [
    PolicyDocumentsService,
    PolicyPdfProcessor,
    PolicyEmailProcessor,
  ],
  exports: [PolicyDocumentsService],
})
export class PolicyDocumentsModule {}
