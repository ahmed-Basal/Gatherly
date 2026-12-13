import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import * as nodemailer from 'nodemailer';
import { MAIL_JOBS, QUEUES } from '../../common/constants/queues.constants';

export interface SendEmailPayload {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

const SYNTHETIC_DOMAINS = ['test.com', 'example.com', 'example.org', 'example.net'];
const SYNTHETIC_TLDS = ['.local', '.invalid', '.test'];

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isSyntheticEmail(email: string): boolean {
  const domain = email.split('@')[1]?.toLowerCase() ?? '';
  if (!domain) return true;
  if (SYNTHETIC_DOMAINS.includes(domain)) return true;
  return SYNTHETIC_TLDS.some((tld) => domain.endsWith(tld));
}

export function renderGatherlyEmail(title: string, bodyHtml: string, cta?: { label: string; url: string }): string {
  const safeTitle = escapeHtml(title);
  const ctaHtml = cta
    ? `<p style="margin:24px 0 0"><a href="${escapeHtml(cta.url)}" style="display:inline-block;background:#059669;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 24px;border-radius:10px;">${escapeHtml(cta.label)}</a></p>`
    : '';
  return `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#F4F7F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0F1F18;">
    <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #DCE7E0;border-radius:16px;overflow:hidden;">
      <div style="background:#064E3B;padding:20px 28px;color:#ECFDF5;">
        <strong style="font-size:18px;letter-spacing:-0.02em;">Gatherly</strong>
      </div>
      <div style="padding:28px;">
        <h1 style="margin:0 0 14px;font-size:20px;color:#064E3B;">${safeTitle}</h1>
        <div style="font-size:15px;line-height:1.6;color:#334155;">${bodyHtml}</div>
        ${ctaHtml}
      </div>
      <div style="padding:16px 28px;background:#FAFBF9;border-top:1px solid #E5EFE8;font-size:12px;color:#64748B;">
        Sent by Gatherly — Global Developer Community &amp; Ticketing Platform.
      </div>
    </div>
  </body>
</html>`;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: nodemailer.Transporter;

  constructor(
    private readonly config: ConfigService,
    @InjectQueue(QUEUES.MAIL) private readonly mailQueue: Queue<SendEmailPayload>,
  ) {
    const smtpHost = this.config.get<string>('app.mail.smtpHost') || 'localhost';
    const smtpPort = this.config.get<number>('app.mail.smtpPort') || 1025;
    const smtpUser = this.config.get<string>('app.mail.smtpUser');
    const smtpPass = this.config.get<string>('app.mail.smtpPass');

    this.transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      ...(smtpUser && smtpPass ? { auth: { user: smtpUser, pass: smtpPass } } : {}),
    });
  }

  async enqueueEmail(payload: SendEmailPayload): Promise<void> {
    try {
      await this.mailQueue.add(MAIL_JOBS.SEND_EMAIL, payload, {
        attempts: 3,
        backoff: { type: 'exponential', delay: 3000 },
        removeOnComplete: 500,
        removeOnFail: 200,
      });
    } catch (err) {
      this.logger.warn(
        `BullMQ enqueue failed (${(err as Error).message}); attempting direct send.`,
      );
      try {
        await this.sendDirectly(payload);
      } catch (directErr) {
        // Never fail core HTTP mutations (registration, ticket fulfillment) if SMTP/Mailpit is offline
        this.logger.warn(
          `Direct email fallback failed for ${payload.to}: ${(directErr as Error).message}`,
        );
      }
    }
  }

  async sendDirectly(payload: SendEmailPayload): Promise<{ delivered: boolean; provider: string }> {
    const nodeEnv = this.config.get<string>('app.nodeEnv');
    if (nodeEnv === 'production' && isSyntheticEmail(payload.to)) {
      this.logger.warn(`Blocked outbound production email to synthetic domain: ${payload.to}`);
      return { delivered: false, provider: 'blocked-synthetic' };
    }

    const fromEmail = this.config.get<string>('app.mail.fromEmail') || 'noreply@gatherly.dev';
    const fromName = this.config.get<string>('app.mail.fromName') || 'Gatherly';
    const brevoKey = this.config.get<string>('app.mail.brevoApiKey');

    if (brevoKey) {
      const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': brevoKey,
          'content-type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify({
          sender: { name: fromName, email: fromEmail },
          to: [{ email: payload.to }],
          subject: payload.subject,
          htmlContent: payload.html,
          ...(payload.text ? { textContent: payload.text } : {}),
        }),
      });
      if (!response.ok) {
        const body = await response.text();
        throw new Error(`Brevo API error (${response.status}): ${body}`);
      }
      return { delivered: true, provider: 'brevo' };
    }

    await this.transporter.sendMail({
      from: `"${fromName}" <${fromEmail}>`,
      to: payload.to,
      subject: payload.subject,
      html: payload.html,
      text: payload.text,
    });
    return { delivered: true, provider: 'smtp' };
  }
}
