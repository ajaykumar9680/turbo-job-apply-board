import { Body, Controller, Get, Headers, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/current-user.decorator';
import { AuthUser } from '../common/auth-user.interface';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { ReminderFeedDto } from './dto/reminder-feed.dto';
import { SystemSweepDto } from './dto/system-sweep.dto';
import { UpdateReminderSettingsDto } from './dto/update-reminder-settings.dto';
import { RemindersService } from './reminders.service';

@Controller('reminders')
export class RemindersController {
  constructor(private readonly reminders: RemindersService) {}

  @UseGuards(JwtAuthGuard)
  @Get('feed')
  feed(@CurrentUser() user: AuthUser, @Query() query: ReminderFeedDto) {
    return this.reminders.listFeed(user.userId, query);
  }

  @UseGuards(JwtAuthGuard)
  @Get('outbox')
  outbox(@CurrentUser() user: AuthUser, @Query() query: ReminderFeedDto) {
    return this.reminders.listOutbox(user.userId, query);
  }

  @UseGuards(JwtAuthGuard)
  @Get('settings')
  settings(@CurrentUser() user: AuthUser) {
    return this.reminders.getSettings(user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('settings')
  updateSettings(@CurrentUser() user: AuthUser, @Body() input: UpdateReminderSettingsDto) {
    return this.reminders.updateSettings(user.userId, input);
  }

  @UseGuards(JwtAuthGuard)
  @Post('sweep/me')
  sweepMine(@CurrentUser() user: AuthUser) {
    return this.reminders.runSweepForUser(user.userId);
  }

  @Post('system/sweep')
  systemSweep(
    @Headers('x-cron-key') cronKey: string | undefined,
    @Body() input: SystemSweepDto
  ) {
    this.reminders.assertSystemKey(cronKey);
    return this.reminders.runSystemSweep(input.userId);
  }

  @Post('system/send-email')
  sendEmailQueue(
    @Headers('x-cron-key') cronKey: string | undefined,
    @Query('limit') limit?: string
  ) {
    this.reminders.assertSystemKey(cronKey);
    return this.reminders.processEmailQueue(limit ? Number(limit) : 25);
  }
}
