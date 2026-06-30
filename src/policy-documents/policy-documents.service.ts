import {
  Injectable,
  Logger,
  NotFoundException,
  StreamableFile,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { promises as fs, createReadStream } from 'fs';
import { join } from 'path';
import { Driver, Policy } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { buildPolicyPdf } from './templates/policy.template';
import {
  EMAIL_QUEUE,
  PDF_QUEUE,
  type EmailJobData,
  type PdfJobData,
} from './queue.constants';

const STORAGE_DIR = join(process.cwd(), 'storage');

@Injectable()
export class PolicyDocumentsService {
  private readonly logger = new Logger(PolicyDocumentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue(PDF_QUEUE) private readonly pdfQueue: Queue<PdfJobData>,
    @InjectQueue(EMAIL_QUEUE) private readonly emailQueue: Queue<EmailJobData>,
  ) {}

  /** To'lovdan keyin chaqiriladi — PDF generatsiyani queue'ga tashlaydi */
  async enqueueGeneration(policyId: string): Promise<void> {
    try {
      await this.pdfQueue.add('generate', { policyId });
    } catch (err) {
      this.logger.warn(
        `PDF queue mavjud emas, sinxron generatsiya: ${(err as Error).message}`,
      );
      await this.generateAndStore(policyId);
    }
  }

  async enqueueEmail(policyId: string, email: string): Promise<void> {
    try {
      await this.emailQueue.add('send', { policyId, email });
    } catch (err) {
      this.logger.error(
        `Email queue'ga qo'shib bo'lmadi [policy=${policyId}, email=${email}]: ${(err as Error).message}`,
        (err as Error).stack,
      );
    }
  }

  /** PDF'ni yaratadi, /storage ga saqlaydi va policy'ni CONFIRMED qiladi */
  async generateAndStore(policyId: string): Promise<string> {
    const policy = await this.prisma.policy.findUnique({
      where: { id: policyId },
      include: { drivers: true },
    });
    if (!policy) throw new NotFoundException('Polis topilmadi');

    const buffer = await buildPolicyPdf(policy);
    await fs.mkdir(STORAGE_DIR, { recursive: true });
    const filePath = join(STORAGE_DIR, `${policy.id}.pdf`);
    await fs.writeFile(filePath, buffer);

    await this.prisma.policy.update({
      where: { id: policyId },
      data: { policyPdfUrl: filePath, status: 'CONFIRMED' },
    });

    this.logger.log(`PDF yaratildi: ${filePath}`);
    return filePath;
  }

  /** PDF'ni stream qiladi (yo'q bo'lsa, darhol generatsiya qiladi) */
  async getPdfStream(
    userId: string,
    policyId: string,
  ): Promise<{ file: StreamableFile; filename: string }> {
    const policy = await this.prisma.policy.findFirst({
      where: { id: policyId, userId },
      include: { drivers: true },
    });
    if (!policy) throw new NotFoundException('Polis topilmadi');

    const filePath = await this.ensurePdf(policy);
    const filename = `${policy.policyNumber ?? policy.id}.pdf`;

    return {
      file: new StreamableFile(createReadStream(filePath), {
        type: 'application/pdf',
        disposition: `attachment; filename="${filename}"`,
      }),
      filename,
    };
  }

  private async ensurePdf(
    policy: Policy & { drivers: Driver[] },
  ): Promise<string> {
    const expected = join(STORAGE_DIR, `${policy.id}.pdf`);
    try {
      await fs.access(expected);
      return expected;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code !== 'ENOENT') {
        this.logger.error(
          `PDF fayliga kirish xatosi [${expected}]: ${(err as Error).message}`,
          (err as Error).stack,
        );
      }
      return this.generateAndStore(policy.id);
    }
  }
}
