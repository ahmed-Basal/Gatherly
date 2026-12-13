import { Injectable } from '@nestjs/common';
import * as client from 'prom-client';

@Injectable()
export class MetricsService {
  public readonly registry: client.Registry;
  public readonly httpRequestsTotal: client.Counter<'method' | 'route' | 'status_code'>;
  public readonly httpRequestDuration: client.Histogram<'method' | 'route' | 'status_code'>;
  public readonly paymentsTotal: client.Counter<'outcome' | 'mode'>;
  public readonly activitiesCreatedTotal: client.Counter;
  public readonly attendanceActionsTotal: client.Counter<'action'>;
  public readonly waitlistPromotionsTotal: client.Counter;
  public readonly ticketCheckInsTotal: client.Counter;
  public readonly notificationsSentTotal: client.Counter<'type'>;

  constructor() {
    this.registry = new client.Registry();
    client.collectDefaultMetrics({ register: this.registry });

    this.httpRequestsTotal = new client.Counter({
      name: 'gatherly_http_requests_total',
      help: 'Total number of HTTP requests handled by Gatherly API',
      labelNames: ['method', 'route', 'status_code'],
      registers: [this.registry],
    });

    this.httpRequestDuration = new client.Histogram({
      name: 'gatherly_http_request_duration_seconds',
      help: 'HTTP request duration in seconds',
      labelNames: ['method', 'route', 'status_code'],
      buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
      registers: [this.registry],
    });

    this.paymentsTotal = new client.Counter({
      name: 'gatherly_payments_total',
      help: 'Total payment outcomes',
      labelNames: ['outcome', 'mode'],
      registers: [this.registry],
    });

    this.activitiesCreatedTotal = new client.Counter({
      name: 'gatherly_activities_created_total',
      help: 'Total activities created',
      registers: [this.registry],
    });

    this.attendanceActionsTotal = new client.Counter({
      name: 'gatherly_attendance_actions_total',
      help: 'Total attendance actions (joined, left, waitlisted)',
      labelNames: ['action'],
      registers: [this.registry],
    });

    this.waitlistPromotionsTotal = new client.Counter({
      name: 'gatherly_waitlist_promotions_total',
      help: 'Total FIFO waitlist promotions executed',
      registers: [this.registry],
    });

    this.ticketCheckInsTotal = new client.Counter({
      name: 'gatherly_ticket_checkins_total',
      help: 'Total venue QR ticket check-ins',
      registers: [this.registry],
    });

    this.notificationsSentTotal = new client.Counter({
      name: 'gatherly_notifications_sent_total',
      help: 'Total notifications dispatched',
      labelNames: ['type'],
      registers: [this.registry],
    });
  }

  async getMetricsText(): Promise<string> {
    return this.registry.metrics();
  }
}
