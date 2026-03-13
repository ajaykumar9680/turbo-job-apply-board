import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { EntitlementsModule } from '../entitlements/entitlements.module';
import { TailoringController } from './tailoring.controller';
import { TailoringService } from './tailoring.service';

@Module({
  imports: [AuthModule, EntitlementsModule],
  controllers: [TailoringController],
  providers: [TailoringService]
})
export class TailoringModule {}
