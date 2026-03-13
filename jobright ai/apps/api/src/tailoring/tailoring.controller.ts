import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/current-user.decorator';
import { AuthUser } from '../common/auth-user.interface';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { TailoringHistoryDto } from './dto/tailoring-history.dto';
import { RunTailoringDto } from './dto/run-tailoring.dto';
import { TailoringService } from './tailoring.service';

@Controller('tailoring')
@UseGuards(JwtAuthGuard)
export class TailoringController {
  constructor(private readonly tailoring: TailoringService) {}

  @Post('run')
  run(@CurrentUser() user: AuthUser, @Body() input: RunTailoringDto) {
    return this.tailoring.run(user.userId, input);
  }

  @Get('history')
  history(@CurrentUser() user: AuthUser, @Query() query: TailoringHistoryDto) {
    return this.tailoring.history(user.userId, query);
  }
}
