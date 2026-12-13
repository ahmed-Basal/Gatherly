# Spec 003 — Payments, Ticketing, Webhooks & Check-In

## Overview
Provides end-to-end paid ticketing with Stripe Checkout AND a zero-cost built-in Sandbox Demo Checkout (`cs_sandbox_*`), 30-minute pending seat holds, in-lock `Idempotency-Key` replay, unique `GATHERLY-*` check-in codes, venue QR check-in, atomic admin refunds, and late-payment auto-refund protection.

## Functional Requirements
- FR-301: `POST /api/payments/checkout/:activityId` acquires `activity:{id}`, verifies `Idempotency-Key` inside the lock, checks `confirmedCount + activePendingOrders < maxCapacity`, creates a `Pending` `TicketOrder` (`expiresAt = now + 30m`), and creates a Stripe session (outside the DB transaction) with deterministic `idempotencyKey = checkout:{orderId}`—or returns a `cs_sandbox_{orderId}` session routed to `/payment/checkout?orderId=...`.
- FR-302: `POST /api/payments/sandbox-complete/:orderId` completes sandbox orders idempotently under `activity:{id}`, generates `GATHERLY-XXXX-XXXX` check-in code, adds attendee, sends email via BullMQ, and rejects non-sandbox orders.
- FR-303: `POST /api/payments/webhook` verifies Stripe signature using raw body, deduplicates via `ProcessedWebhookEvent` PK, fulfills paid orders, auto-refunds late payments on expired orders outside DB tx, and processes `charge.refunded` without double waitlist promotion.
- FR-304: `POST /api/payments/check-in` validates Organizer/Host/Admin permissions, marks `checkedInAt` atomically with `version` guard, and writes `TicketCheckedIn` `AuditLog` in the same transaction.
- FR-305: `POST /api/admin/orders/:orderId/refund` calls Stripe refund outside DB tx (`refund:{paymentIntentId}`), marks order `Refunded`, removes attendee, promotes FIFO waitlist, and writes `OrderRefunded` `AuditLog` atomically.
- FR-306: BullMQ scheduled jobs expire `Pending` orders > 35m old (every 15m) and clean up `IdempotencyRecord` / `ProcessedWebhookEvent` > 90 days (every 6h).
