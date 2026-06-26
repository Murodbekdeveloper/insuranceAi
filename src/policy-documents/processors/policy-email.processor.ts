import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { EMAIL_QUEUE, type EmailJobData } from '../queue.constants';

/**
 * Email yuborish — MVP'da console.log bilan mock. Real provider (SMTP/SendGrid)
 * keyinroq shu processor ichida ulanadi.
 */
@Processor(EMAIL_QUEUE)
export class PolicyEmailProcessor extends WorkerHost {
  private readonly logger = new Logger(PolicyEmailProcessor.name);

  process(job: Job<EmailJobData>): Promise<void> {
    this.logger.log(
      `📧 [MOCK EMAIL] ${job.data.email} ga polis ${job.data.policyId} tayyor xabari yuborildi`,
    );
    return Promise.resolve();
  }
}
