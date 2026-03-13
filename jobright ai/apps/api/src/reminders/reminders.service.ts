import { ForbiddenException, Injectable } from '@nestjs/common';
import { DeliveryStatus, Prisma } from '@prisma/client';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { ReminderFeedDto } from './dto/reminder-feed.dto';
import { UpdateReminderSettingsDto } from './dto/update-reminder-settings.dto';

const HOURS_24 = 24;

@Injectable()
export class RemindersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService
  ) {}

  async getSettings(userId: string) {
    const settings = await this.prisma.userPreference.upsert({
      where: { userId },
      update: {},
      create: { userId }
    });

    return {
      timezone: settings.timezone,
      digestHour: settings.digestHour,
      emailReminders: settings.emailReminders
    };
  }

  async updateSettings(userId: string, input: UpdateReminderSettingsDto) {
    const updated = await this.prisma.userPreference.upsert({
      where: { userId },
      update: {
        timezone: input.timezone,
        digestHour: input.digestHour,
        emailReminders: input.emailReminders
      },
      create: {
        userId,
        timezone: input.timezone || 'America/Chicago',
        digestHour: input.digestHour ?? 8,
        emailReminders: input.emailReminders ?? true
      }
    });

    return {
      timezone: updated.timezone,
      digestHour: updated.digestHour,
      emailReminders: updated.emailReminders,
      updatedAt: updated.updatedAt.toISOString()
    };
  }

  async listFeed(userId: string, query: ReminderFeedDto) {
    const limit = Math.min(query.limit || 25, 100);
    const items = await this.prisma.reminder.findMany({
      where: { userId },
      orderBy: { scheduledFor: 'desc' },
      take: limit
    });

    return items.map((item) => ({
      id: item.id,
      kind: item.kind,
      status: item.status,
      subject: item.subject,
      body: item.body,
      scheduledFor: item.scheduledFor.toISOString(),
      sentAt: item.sentAt?.toISOString() || null,
      createdAt: item.createdAt.toISOString()
    }));
  }

  async listOutbox(userId: string, query: ReminderFeedDto) {
    const limit = Math.min(query.limit || 25, 100);
    const items = await this.prisma.outboundEmail.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit
    });

    return items.map((item) => ({
      id: item.id,
      toEmail: item.toEmail,
      subject: item.subject,
      status: item.status,
      error: item.error,
      createdAt: item.createdAt.toISOString(),
      sentAt: item.sentAt?.toISOString() || null
    }));
  }

  async runSweepForUser(userId: string) {
    const [user, settings] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId } }),
      this.prisma.userPreference.upsert({ where: { userId }, update: {}, create: { userId } })
    ]);

    if (!user) {
      throw new ForbiddenException('User not found for reminder sweep');
    }

    const now = new Date();
    const next24h = new Date(now.getTime() + HOURS_24 * 60 * 60 * 1000);

    const [dueTasks, upcomingInterviews, openTaskCount, upcomingInterviewCount, recentSavedJobs] = await Promise.all([
      this.prisma.jobTask.findMany({
        where: {
          userId,
          dueAt: { gte: now, lte: next24h },
          status: { not: 'DONE' }
        },
        include: {
          savedJob: { select: { title: true, company: true } }
        },
        take: 50
      }),
      this.prisma.interview.findMany({
        where: {
          userId,
          scheduledAt: { gte: now, lte: next24h }
        },
        include: {
          savedJob: { select: { title: true, company: true } }
        },
        take: 50
      }),
      this.prisma.jobTask.count({
        where: { userId, status: { not: 'DONE' } }
      }),
      this.prisma.interview.count({
        where: {
          userId,
          scheduledAt: { gte: now }
        }
      }),
      this.prisma.savedJob.count({
        where: {
          userId,
          createdAt: { gte: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000) }
        }
      })
    ]);

    let taskCreated = 0;
    let interviewCreated = 0;

    for (const task of dueTasks) {
      const dueKey = task.dueAt ? formatDayKey(task.dueAt, settings.timezone) : 'unscheduled';
      const created = await this.createReminderIfMissing({
        userId,
        dedupeKey: `task_due:${task.id}:${dueKey}`,
        kind: 'TASK_DUE',
        subject: `Task due soon: ${task.title}`,
        body: task.savedJob
          ? `Task for ${task.savedJob.title} at ${task.savedJob.company || 'Unknown company'} is due within 24 hours.`
          : 'A follow-up task is due within 24 hours.',
        scheduledFor: now,
        meta: {
          taskId: task.id,
          dueAt: task.dueAt?.toISOString() || null
        }
      });
      taskCreated += created ? 1 : 0;
    }

    for (const interview of upcomingInterviews) {
      const interviewKey = formatDayKey(interview.scheduledAt, settings.timezone);
      const created = await this.createReminderIfMissing({
        userId,
        dedupeKey: `interview_upcoming:${interview.id}:${interviewKey}`,
        kind: 'INTERVIEW_UPCOMING',
        subject: `Interview upcoming: ${interview.savedJob.title}`,
        body: `${interview.interviewType} interview scheduled for ${interview.scheduledAt.toISOString()}. ${interview.mode ? `Mode: ${interview.mode}.` : ''}`,
        scheduledFor: now,
        meta: {
          interviewId: interview.id,
          scheduledAt: interview.scheduledAt.toISOString()
        }
      });
      interviewCreated += created ? 1 : 0;
    }

    let digestCreated = false;
    const currentHour = getHourInTimezone(now, settings.timezone);
    if (currentHour >= settings.digestHour) {
      const dayKey = formatDayKey(now, settings.timezone);
      const subject = 'Daily job search digest';
      const body = [
        `Open tasks: ${openTaskCount}`,
        `Upcoming interviews: ${upcomingInterviewCount}`,
        `New saved jobs in last 7 days: ${recentSavedJobs}`,
        'Focus today: close pending follow-ups and prep the next interview.'
      ].join('\n');

      digestCreated = await this.createReminderIfMissing({
        userId,
        dedupeKey: `daily_digest:${userId}:${dayKey}`,
        kind: 'DAILY_DIGEST',
        subject,
        body,
        scheduledFor: now,
        meta: {
          openTaskCount,
          upcomingInterviewCount,
          recentSavedJobs
        }
      });

      if (digestCreated && settings.emailReminders) {
        await this.prisma.outboundEmail.create({
          data: {
            userId,
            toEmail: user.email,
            subject,
            body,
            status: DeliveryStatus.QUEUED
          }
        });
      }
    }

    return {
      userId,
      taskRemindersCreated: taskCreated,
      interviewRemindersCreated: interviewCreated,
      digestCreated
    };
  }

  async runSystemSweep(userId?: string) {
    if (userId) {
      const summary = await this.runSweepForUser(userId);
      return { usersProcessed: 1, results: [summary] };
    }

    const users = await this.prisma.user.findMany({
      select: { id: true },
      take: 300
    });

    const results = [] as Array<{
      userId: string;
      taskRemindersCreated: number;
      interviewRemindersCreated: number;
      digestCreated: boolean;
    }>;

    for (const user of users) {
      const summary = await this.runSweepForUser(user.id);
      results.push(summary);
    }

    return {
      usersProcessed: results.length,
      results
    };
  }

  async processEmailQueue(limit = 25) {
    const queued = await this.prisma.outboundEmail.findMany({
      where: { status: DeliveryStatus.QUEUED },
      orderBy: { createdAt: 'asc' },
      take: Math.min(limit, 200)
    });

    let sent = 0;
    for (const item of queued) {
      // Placeholder sender; wire provider (SES/Resend/SendGrid) in production.
      console.log(`[email] send to=${item.toEmail} subject=${item.subject}`);
      await this.prisma.outboundEmail.update({
        where: { id: item.id },
        data: {
          status: DeliveryStatus.SENT,
          sentAt: new Date()
        }
      });
      sent += 1;
    }

    return {
      queued: queued.length,
      sent
    };
  }

  assertSystemKey(headerKey?: string) {
    const configured = this.config.get<string>('REMINDER_CRON_KEY') || '';
    if (!configured || !headerKey || configured !== headerKey) {
      throw new ForbiddenException('Invalid cron key');
    }
  }

  private async createReminderIfMissing(input: {
    userId: string;
    dedupeKey: string;
    kind: 'TASK_DUE' | 'INTERVIEW_UPCOMING' | 'DAILY_DIGEST';
    subject: string;
    body: string;
    scheduledFor: Date;
    meta: Record<string, unknown>;
  }) {
    try {
      await this.prisma.reminder.create({
        data: {
          userId: input.userId,
          dedupeKey: input.dedupeKey,
          kind: input.kind,
          channel: 'IN_APP',
          status: DeliveryStatus.SENT,
          subject: input.subject,
          body: input.body,
          scheduledFor: input.scheduledFor,
          sentAt: new Date(),
          meta: input.meta as Prisma.InputJsonValue
        }
      });
      return true;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        return false;
      }
      throw error;
    }
  }
}

function getHourInTimezone(date: Date, timeZone: string) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: '2-digit',
    hour12: false
  });
  return Number(formatter.format(date));
}

function formatDayKey(date: Date, timeZone: string) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  return formatter.format(date);
}
