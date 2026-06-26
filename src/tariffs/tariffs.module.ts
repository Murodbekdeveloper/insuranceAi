import { Module } from '@nestjs/common';
import { TariffsService } from './tariffs.service';
import { TariffsController } from './tariffs.controller';
import { PremiumCalculatorService } from './premium-calculator.service';

@Module({
  controllers: [TariffsController],
  providers: [TariffsService, PremiumCalculatorService],
  exports: [TariffsService, PremiumCalculatorService],
})
export class TariffsModule {}
