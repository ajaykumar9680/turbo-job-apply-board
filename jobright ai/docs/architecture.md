# Architecture overview

- **Web (Next.js)**: App Router UI with auth, pipeline filters, stage transitions, notes/tasks/interviews board, reminders feed/settings, tailoring studio, and agent chat.
- **API (NestJS)**: REST endpoints for auth, jobs, entitlements, billing, applications tracking, reminders, agent, and tailoring.
- **Data (Prisma/Postgres)**: users, subscriptions, credit ledger, saved jobs, job notes, job tasks, interviews, reminder events, outbound emails, and tailoring run history.
- **Search and ingestion**: user-scoped search over saved jobs (`q`, company, location, stage) plus seed/manual/extension ingestion paths.
- **Applications board**: notes, tasks, and interview records are linked to saved jobs and protected by user ownership checks.
- **Reminder engine**: reminder sweeps generate task due and interview upcoming nudges with dedupe keys, plus per-timezone daily digest entries.
- **Digest outbox**: daily digest emails are queued to `OutboundEmail` and processed by worker loop (simulated sender now, provider later).
- **Tailoring workflow**: `/tailoring/run` enforces entitlement limits, deducts credits, stores run history, and calls OpenAI (or mock fallback).
- **Agent workflow**: `/agent/chat` supports OpenAI-backed responses with mock fallback when no API key is configured.
- **Worker (BullMQ)**: background ingestion plus periodic reminder sweep/email queue processing via signed system endpoints.
- **Chrome extension**: Manifest v3 content script extracts job context and sends authenticated saves to `/api/ext/jobs`.
- **Billing and premium**: Stripe checkout + webhook status sync; Turbo tier drives higher limits via entitlements service.
- **Security**: JWT guard on protected endpoints; cron-key gate for system reminder endpoints; RBAC/audit/export flows planned as next hardening pass.
