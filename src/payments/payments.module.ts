import { Logger, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PaymentRequest } from '../entities/payment-request.entity';
import { Contribution } from '../entities/contribution.entity';
import { Member } from '../entities/member.entity';
import { ContributionsModule } from '../contributions/contributions.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { MOBILE_MONEY_PROVIDER } from './providers/mobile-money.provider';
import { TestMobileMoneyProvider } from './providers/test.provider';
import { DisabledMobileMoneyProvider } from './providers/disabled.provider';

/**
 * MOBILE_MONEY_PROVIDER chooses the operator connection. Only "test" ships
 * today; a real one (MTN MoMo, Airtel Money or an aggregator) implements
 * MobileMoneyProvider and is added to this switch.
 */
const providerFactory = () => {
  const prod = process.env.NODE_ENV === 'production';
  const name = (process.env.MOBILE_MONEY_PROVIDER || (prod ? 'off' : 'test')).toLowerCase();
  // The test provider "approves" without money moving: never let it issue receipts in production by accident.
  if (name === 'test' && (!prod || process.env.ALLOW_TEST_PAYMENTS === 'true')) return new TestMobileMoneyProvider();
  if (name !== 'off') new Logger('Payments').warn(`Mobile money provider "${name}" is not available; giving by phone is off`);
  return new DisabledMobileMoneyProvider();
};

@Module({
  imports: [TypeOrmModule.forFeature([PaymentRequest, Contribution, Member]), ContributionsModule, NotificationsModule],
  controllers: [PaymentsController],
  providers: [PaymentsService, { provide: MOBILE_MONEY_PROVIDER, useFactory: providerFactory }],
})
export class PaymentsModule {}
