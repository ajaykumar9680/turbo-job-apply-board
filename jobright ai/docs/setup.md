# Local setup

## Requirements
- Node 20+
- pnpm 9+
- Postgres running on `localhost:5432`
- Redis running on `localhost:6379`

## Boot
1. Install packages:
   - `pnpm install`
2. Ensure env files exist:
   - `apps/api/.env`
   - `apps/web/.env`
   - `apps/worker/.env`
3. Generate Prisma client:
   - `pnpm --filter @jobright/api run prisma:generate`
4. Push schema to database:
   - `pnpm --filter @jobright/api run prisma:push`
5. Start services:
   - `pnpm dev`

## Demo flow
1. Open web app at `http://localhost:3000`
2. Register account from landing screen
3. Seed jobs, then move stages (`SAVED` -> `APPLIED` -> `INTERVIEW`)
4. Pick a role in Applications Board and add notes
5. Add follow-up tasks and mark them through statuses
6. Schedule interviews tied to the selected job
7. Configure reminder timezone/hour and run a reminder sweep
8. Run tailoring and ask Agent Copilot for prep strategy
9. Upgrade via Turbo checkout (mock URL if Stripe env vars are missing)
10. Open extension folder `apps/chrome-extension` in Chrome (developer mode)
11. Use "Set Jobright Token" and paste JWT from "Copy extension token"

## Stripe notes
- `POST /api/billing/webhook` currently accepts parsed Stripe event JSON for local testing.
- Production webhook signature validation can be added when raw body verification flow is finalized.

## Agent and tailoring notes
- Add `OPENAI_API_KEY` in `apps/api/.env` to enable live model responses.
- Without an API key, `/api/agent/chat` and `/api/tailoring/run` return deterministic mock guidance.
- Tailoring consumes credits and enforces per-plan daily run limits.

## Applications notes
- Notes are scoped to a single saved job.
- Tasks can be global or tied to a saved job.
- Interviews are tied to saved jobs and sorted by schedule time.

## Reminder automation notes
- Set the same `REMINDER_CRON_KEY` in both `apps/api/.env` and `apps/worker/.env`.
- Worker calls `/api/reminders/system/sweep` and `/api/reminders/system/send-email` on intervals.
- Email sending is currently simulated by logging and marking queued emails as sent.
