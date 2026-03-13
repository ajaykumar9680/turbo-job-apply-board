import { Injectable } from '@nestjs/common';
import { PlanTier, SubscriptionStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const LIMITS = {
  FREE: {
    dailyTailorRuns: 5,
    agentMessagesPerDay: 30,
    savedJobsLimit: 200
  },
  TURBO: {
    dailyTailorRuns: 100,
    agentMessagesPerDay: 1000,
    savedJobsLimit: 10000
  }
} as const;

@Injectable()
export class EntitlementsService {
  constructor(private readonly prisma: PrismaService) {}

  async getForUser(userId: string) {
    const startOfUtcDay = new Date();
    startOfUtcDay.setUTCHours(0, 0, 0, 0);

    const [user, activeSub, ledger, todayTailorRuns] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId } }),
      this.prisma.subscription.findFirst({
        where: { userId, status: SubscriptionStatus.ACTIVE },
        orderBy: { updatedAt: 'desc' }
      }),
      this.prisma.creditLedger.aggregate({
        where: { userId },
        _sum: { delta: true }
      }),
      this.prisma.tailoringRun.count({
        where: { userId, createdAt: { gte: startOfUtcDay } }
      })
    ]);

    const tier = activeSub?.tier || user?.tier || PlanTier.FREE;
    const credits = ledger._sum.delta ?? 0;
    const limits = tier === PlanTier.TURBO ? LIMITS.TURBO : LIMITS.FREE;

    return {
      tier,
      credits,
      limits,
      usage: {
        todayTailorRuns,
        remainingTailorRuns: Math.max(0, limits.dailyTailorRuns - todayTailorRuns)
      },
      subscription: activeSub
        ? {
            status: activeSub.status,
            currentPeriodEnd: activeSub.currentPeriodEnd?.toISOString() || null,
            cancelAtPeriodEnd: activeSub.cancelAtPeriodEnd
          }
        : null
    };
  }
}
