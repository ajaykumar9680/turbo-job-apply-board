import { Body, Controller, Headers, Post, UseGuards } from '@nestjs/common';
import Stripe from 'stripe';
import { CurrentUser } from '../common/current-user.decorator';
import { AuthUser } from '../common/auth-user.interface';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { CreateCheckoutDto } from './dto/create-checkout.dto';
import { BillingService } from './billing.service';

@Controller('billing')
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  @UseGuards(JwtAuthGuard)
  @Post('checkout')
  createCheckout(@CurrentUser() user: AuthUser, @Body() dto: CreateCheckoutDto) {
    return this.billing.createCheckoutSession(user.userId, user.email, dto.priceId);
  }

  @Post('webhook')
  webhook(
    @Body() event: Stripe.Event,
    @Headers('stripe-signature') _signature?: string
  ) {
    // Local/dev webhook path accepts parsed event JSON.
    return this.billing.handleWebhook(event);
  }
}
