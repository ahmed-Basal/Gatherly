import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { QUEUES } from '../../common/constants/queues.constants';
import { MailService, SendEmailPayload } from './mail.service';

@Processor(QUEUES.MAIL)
export class MailProcessor extends WorkerHost {
  private readonly logger = new Logger(MailProcessor.name);

  constructor(private readonly mailService: MailService) {
    super();
  }

  async process(job: Job<SendEmailPayload>): Promise<{ delivered: boolean; provider: string }> {
    this.logger.log(`Processing email job ${job.id} to ${job.data.to}`);
    return this.mailService.sendDirectly(job.data);
  }

  @OnWorkerEvent('error')
  onError(err: Error): void {
    this.logger.warn(`Mail worker error: ${err.message}`);
  }
}
