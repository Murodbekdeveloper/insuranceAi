import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { PrismaService } from '../../prisma/prisma.service';
import { PolicyDocumentsService } from '../policy-documents.service';
import { PDF_QUEUE, type PdfJobData } from '../queue.constants';

@Processor(PDF_QUEUE)
export class PolicyPdfProcessor extends WorkerHost {
  private readonly logger = new Logger(PolicyPdfProcessor.name);

  constructor(
    private readonly docs: PolicyDocumentsService,
    private readonly prisma: PrismaService,
  ) {
    super();
  }

  async process(job: Job<PdfJobData>): Promise<void> {
    this.logger.log(`PDF job boshlandi: policy=${job.data.policyId}`);
    await this.docs.generateAndStore(job.data.policyId);

    const policy = await this.prisma.policy.findUnique({
      where: { id: job.data.policyId },
      include: { user: true },
    });
    if (policy?.user.email) {
      await this.docs.enqueueEmail(policy.id, policy.user.email);
    }
  }
}
