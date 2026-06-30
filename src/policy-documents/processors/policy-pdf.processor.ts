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
    const { policyId } = job.data;
    this.logger.log(`PDF job boshlandi: policy=${policyId}`);

    try {
      await this.docs.generateAndStore(policyId);
    } catch (err) {
      this.logger.error(
        `PDF generatsiya muvaffaqiyatsiz: policy=${policyId}`,
        (err as Error).stack,
      );
      throw err;
    }

    const policy = await this.prisma.policy.findUnique({
      where: { id: policyId },
      include: { user: true },
    });
    if (policy?.user.email) {
      await this.docs.enqueueEmail(policy.id, policy.user.email);
    }
  }
}
