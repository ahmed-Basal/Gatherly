import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';

@Injectable()
export class StripeService {
  private readonly logger = new Logger(StripeService.name);
  private readonly stripe: Stripe | null;
  private readonly webhookSecret: string;

  constructor(private readonly config: ConfigService) {
    const secretKey = this.config.get<string>('app.stripe.secretKey') || '';
    this.webhookSecret = this.config.get<string>('app.stripe.webhookSecret') || '';
    this.stripe = secretKey ? new Stripe(secretKey) : null;
  }

  get isLiveConfigured(): boolean {
    return this.stripe !== null;
  }

  async createCheckoutSession(params: {
    orderId: string;
    activityId: string;
    activityTitle: string;
    amountCents: number;
    currency: string;
    customerEmail: string;
    successUrl: string;
    cancelUrl: string;
    expiresAtEpochSeconds: number;
  }): Promise<{ sessionId: string; checkoutUrl: string; isSandbox: boolean }> {
    if (!this.stripe) {
      const sessionId = `cs_sandbox_${params.orderId}`;
      const clientUrl = this.config.get<string>('app.clientAppUrl') || 'http://localhost:3000';
      return {
        sessionId,
        checkoutUrl: `${clientUrl}/payment/checkout?orderId=${encodeURIComponent(params.orderId)}`,
        isSandbox: true,
      };
    }

    const session = await this.stripe.checkout.sessions.create(
      {
        mode: 'payment',
        customer_email: params.customerEmail,
        expires_at: params.expiresAtEpochSeconds,
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: params.currency.toLowerCase(),
              unit_amount: params.amountCents,
              product_data: {
                name: params.activityTitle,
                description: `Gatherly ticket for ${params.activityTitle}`,
              },
            },
          },
        ],
        metadata: {
          orderId: params.orderId,
          activityId: params.activityId,
        },
        success_url: params.successUrl,
        cancel_url: params.cancelUrl,
      },
      { idempotencyKey: `checkout:${params.orderId}` },
    );

    return {
      sessionId: session.id,
      checkoutUrl: session.url || params.successUrl,
      isSandbox: false,
    };
  }

  async refundPayment(paymentIntentId: string): Promise<void> {
    if (!this.stripe || !paymentIntentId) return;
    await this.stripe.refunds.create(
      { payment_intent: paymentIntentId },
      { idempotencyKey: `refund:${paymentIntentId}` },
    );
    this.logger.log(`Issued deterministic Stripe refund for PaymentIntent ${paymentIntentId}`);
  }

  constructWebhookEvent(rawBody: Buffer, signature: string): Stripe.Event {
    if (!this.stripe || !this.webhookSecret) {
      throw new Error('Stripe webhook is not configured');
    }
    return this.stripe.webhooks.constructEvent(rawBody, signature, this.webhookSecret);
  }
}
