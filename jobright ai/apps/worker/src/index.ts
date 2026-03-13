import { JobsOptions, Queue, Worker } from 'bullmq';
import { RedisOptions } from 'ioredis';
import { config } from 'dotenv';

config();

const queueName = 'ingest-jobs';

function getRedisConnection(): RedisOptions {
  const url = new URL(process.env.REDIS_URL || 'redis://localhost:6379');
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    username: url.username || undefined,
    password: url.password || undefined,
    maxRetriesPerRequest: null
  };
}

const connection = getRedisConnection();
const queue = new Queue(queueName, { connection });

const defaultJobOpts: JobsOptions = {
  attempts: 3,
  backoff: { type: 'exponential', delay: 2000 }
};

export async function enqueueIngestion(payload: Record<string, unknown>) {
  return queue.add('ingest', payload, defaultJobOpts);
}

new Worker(
  queueName,
  async (job) => {
    console.log(`[worker] processing job ${job.id}`, job.data);
    // TODO: call scraper/normalizer and persist
    return { ok: true };
  },
  { connection }
);

console.log(`Worker listening on queue ${queueName}`);
startReminderLoops();

function startReminderLoops() {
  const apiBase = process.env.API_BASE;
  const cronKey = process.env.REMINDER_CRON_KEY;

  if (!apiBase || !cronKey) {
    console.log('[worker] reminder loops disabled (API_BASE or REMINDER_CRON_KEY missing)');
    return;
  }

  const sweepInterval = Number(process.env.REMINDER_SWEEP_INTERVAL_MS || 900000);
  const emailInterval = Number(process.env.REMINDER_EMAIL_INTERVAL_MS || 600000);

  void hitReminderEndpoint(apiBase, cronKey, '/reminders/system/sweep', 'sweep');
  void hitReminderEndpoint(apiBase, cronKey, '/reminders/system/send-email?limit=50', 'send-email');

  setInterval(() => {
    void hitReminderEndpoint(apiBase, cronKey, '/reminders/system/sweep', 'sweep');
  }, sweepInterval);

  setInterval(() => {
    void hitReminderEndpoint(apiBase, cronKey, '/reminders/system/send-email?limit=50', 'send-email');
  }, emailInterval);

  console.log(`[worker] reminder loops enabled (${sweepInterval}ms sweep / ${emailInterval}ms email)`);
}

async function hitReminderEndpoint(
  apiBase: string,
  cronKey: string,
  path: string,
  label: string
) {
  try {
    const res = await fetch(`${apiBase}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-cron-key': cronKey
      },
      body: '{}'
    });

    const text = await res.text();
    if (!res.ok) {
      console.error(`[worker] reminder ${label} failed`, res.status, text);
      return;
    }

    console.log(`[worker] reminder ${label} ok`, text.slice(0, 140));
  } catch (error) {
    console.error(`[worker] reminder ${label} error`, error);
  }
}
