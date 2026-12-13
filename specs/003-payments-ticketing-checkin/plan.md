# Plan 003 — Payments, Ticketing, Webhooks & Check-In
- `backend/src/modules/payments/`: `payments.module.ts`, `payments.controller.ts`, `payments.service.ts`, `stripe.service.ts`, `payments.processor.ts`, `dto/*`.
- Raw body enabled in NestJS `NestFactory.create(AppModule, { rawBody: true })` specifically for Stripe webhook verification.
