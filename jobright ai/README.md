# Jobright-style Platform

Monorepo foundation for a Jobright AI inspired product:
- web app (auth, pipeline search, stage tracking, notes/tasks/interviews, tailoring studio, reminders, agent chat)
- API (NestJS + Prisma + JWT auth + Turbo entitlements + billing hooks)
- worker (BullMQ + reminder sweep/email loops)
- Chrome extension (save listing to API)

## Structure
- `apps/web` - Next.js 15 frontend
- `apps/api` - NestJS REST API
- `apps/worker` - background jobs and reminder loops
- `apps/chrome-extension` - Manifest v3 extension
- `packages/shared` - shared types
- `packages/config` - shared config presets
- `docs` - architecture notes

## Quick start
1. Install dependencies:
   - `pnpm install`
2. Configure env files:
   - `apps/api/.env` from `apps/api/.env.example`
   - `apps/web/.env` from `apps/web/.env.example`
   - `apps/worker/.env` from `apps/worker/.env.example`
3. Generate Prisma client:
   - `pnpm --filter @jobright/api run prisma:generate`
4. Push schema to local database:
   - `pnpm --filter @jobright/api run prisma:push`
5. Run apps:
   - `pnpm dev`

## API endpoints (current)
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me` (Bearer token)
- `GET /api/jobs` (Bearer token; supports `q`, `company`, `location`, `stage`, `page`, `pageSize`)
- `PATCH /api/jobs/:jobId/stage` (Bearer token)
- `POST /api/jobs/seed` (Bearer token)
- `POST /api/ext/jobs` (Bearer token)
- `GET /api/entitlements/me` (Bearer token)
- `POST /api/agent/chat` (Bearer token)
- `POST /api/tailoring/run` (Bearer token)
- `GET /api/tailoring/history` (Bearer token)
- `GET /api/applications/notes?savedJobId=...` (Bearer token)
- `POST /api/applications/notes` (Bearer token)
- `GET /api/applications/tasks` (Bearer token)
- `POST /api/applications/tasks` (Bearer token)
- `PATCH /api/applications/tasks/:taskId` (Bearer token)
- `GET /api/applications/interviews` (Bearer token)
- `POST /api/applications/interviews` (Bearer token)
- `PATCH /api/applications/interviews/:interviewId` (Bearer token)
- `GET /api/reminders/feed` (Bearer token)
- `GET /api/reminders/outbox` (Bearer token)
- `GET /api/reminders/settings` (Bearer token)
- `PATCH /api/reminders/settings` (Bearer token)
- `POST /api/reminders/sweep/me` (Bearer token)
- `POST /api/reminders/system/sweep` (`x-cron-key`)
- `POST /api/reminders/system/send-email` (`x-cron-key`)
- `POST /api/billing/checkout` (Bearer token)
- `POST /api/billing/webhook` (Stripe event JSON for local testing)

## Root scripts
- `pnpm dev`
- `pnpm build`
- `pnpm lint`
- `pnpm test`
