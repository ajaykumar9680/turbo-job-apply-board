import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PlanTier, SubscriptionStatus } from '@prisma/client';
import Stripe from 'stripe';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class BillingService {
  private readonly stripe: Stripe | null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService
  ) {
    const key = this.config.get<string>('STRIPE_SECRET_KEY');
    this.stripe = key ? new Stripe(key) : null;
  }

  async createCheckoutSession(userId: string, userEmail: string, priceId?: string) {
    const appBase = this.config.get<string>('APP_BASE_URL') || 'http://localhost:3000';
    const defaultPrice = this.config.get<string>('STRIPE_PRICE_TURBO_MONTHLY');
    const resolvedPrice = priceId || defaultPrice;

    if (!resolvedPrice) {
      return {
        mode: 'mock',
        url: `${appBase}/billing/mock?tier=turbo`
      };
    }

    if (!this.stripe) {
      return {
        mode: 'mock',
        url: `${appBase}/billing/mock?tier=turbo&price=${resolvedPrice}`
      };
    }

    const existingSub = await this.prisma.subscription.findFirst({
      where: { userId },
      orderBy: { updatedAt: 'desc' }
    });
    const customerId = await this.resolveCustomerId(userId, userEmail, existingSub?.stripeCustomerId);

    const session = await this.stripe.checkout.sessions.create({
      mode: 'subscription',
      customer: customerId,
      line_items: [{ price: resolvedPrice, quantity: 1 }],
      subscription_data: {
        metadata: { userId }
      },
      success_url: `${appBase}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appBase}/billing/cancel`,
      metadata: { userId }
    });

    await this.prisma.subscription.upsert({
      where: { stripeSubscriptionId: (session.subscription as string) || `pending-${session.id}` },
      update: {
        userId,
        stripeCustomerId: customerId,
        stripePriceId: resolvedPrice,
        tier: PlanTier.TURBO,
        status: SubscriptionStatus.INCOMPLETE
      },
      create: {
        userId,
        stripeCustomerId: customerId,
        stripeSubscriptionId: (session.subscription as string) || `pending-${session.id}`,
        stripePriceId: resolvedPrice,
        tier: PlanTier.TURBO,
        status: SubscriptionStatus.INCOMPLETE
      }
    });

    return {
      mode: 'stripe',
      sessionId: session.id,
      url: session.url
    };
  }

  async handleWebhook(event: Stripe.Event) {
    switch (event.type) {
      case 'checkout.session.completed': {
        const checkout = event.data.object as Stripe.Checkout.Session;
        await this.handleCheckoutCompleted(checkout);
        return { ok: true, event: event.type };
      }
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted':
      case 'customer.subscription.created': {
        const subscription = event.data.object as Stripe.Subscription;
        await this.handleSubscriptionUpdated(subscription);
        return { ok: true, event: event.type };
      }
      default:
        return { ok: true, event: event.type, ignored: true };
    }
  }

  private async resolveCustomerId(
    userId: string,
    userEmail: string,
    existingCustomerId?: string | null
  ) {
    if (existingCustomerId) {
      return existingCustomerId;
    }

    if (!this.stripe) {
      return `mock-customer-${userId}`;
    }

    const customer = await this.stripe.customers.create({
      email: userEmail,
      metadata: { userId }
    });
    return customer.id;
  }

  private async handleCheckoutCompleted(checkout: Stripe.Checkout.Session) {
    const userId = checkout.metadata?.userId;
    if (!userId) {
      return;
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { tier: PlanTier.TURBO }
    });

    await this.prisma.subscription.upsert({
      where: { stripeSubscriptionId: (checkout.subscription as string) || `pending-${checkout.id}` },
      update: {
        userId,
        stripeCustomerId: checkout.customer as string,
        tier: PlanTier.TURBO,
        status: SubscriptionStatus.ACTIVE
      },
      create: {
        userId,
        stripeCustomerId: checkout.customer as string,
        stripeSubscriptionId: (checkout.subscription as string) || `pending-${checkout.id}`,
        tier: PlanTier.TURBO,
        status: SubscriptionStatus.ACTIVE
      }
    });

    await this.prisma.creditLedger.create({
      data: {
        userId,
        delta: 500,
        reason: 'turbo_activation'
      }
    });
  }

  private async handleSubscriptionUpdated(subscription: Stripe.Subscription) {
    const status = this.mapStripeStatus(subscription.status);
    const userId = subscription.metadata?.userId;
    if (!userId) {
      return;
    }

    const tier = status === SubscriptionStatus.ACTIVE ? PlanTier.TURBO : PlanTier.FREE;
    await this.prisma.user.update({
      where: { id: userId },
      data: { tier }
    });

    await this.prisma.subscription.upsert({
      where: { stripeSubscriptionId: subscription.id },
      update: {
        userId,
        stripeCustomerId: subscription.customer as string,
        stripePriceId: subscription.items.data[0]?.price.id,
        status,
        tier,
        currentPeriodEnd: subscription.cancel_at ? new Date(subscription.cancel_at * 1000) : null,
        cancelAtPeriodEnd: subscription.cancel_at_period_end
      },
      create: {
        userId,
        stripeCustomerId: subscription.customer as string,
        stripeSubscriptionId: subscription.id,
        stripePriceId: subscription.items.data[0]?.price.id,
        status,
        tier,
        currentPeriodEnd: subscription.cancel_at ? new Date(subscription.cancel_at * 1000) : null,
        cancelAtPeriodEnd: subscription.cancel_at_period_end
      }
    });
  }

  private mapStripeStatus(status: string): SubscriptionStatus {
    switch (status) {
      case 'active':
      case 'trialing':
        return SubscriptionStatus.ACTIVE;
      case 'past_due':
        return SubscriptionStatus.PAST_DUE;
      case 'canceled':
        return SubscriptionStatus.CANCELED;
      case 'unpaid':
        return SubscriptionStatus.UNPAID;
      default:
        return SubscriptionStatus.INCOMPLETE;
    }
  }
}
