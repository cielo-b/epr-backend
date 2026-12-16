import { Logger, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Broadcast, BroadcastRecipient } from '../entities/broadcast.entity';
import { Member } from '../entities/member.entity';
import { Parish } from '../entities/parish.entity';
import { Presbytery } from '../entities/presbytery.entity';
import { Community } from '../entities/community.entity';
import { UsersModule } from '../users/users.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { MessagingController } from './messaging.controller';
import { MessagingService } from './messaging.service';
import { SMS_PROVIDER } from './providers/sms.provider';
import { DisabledSmsProvider, TestSmsProvider } from './providers/test-sms.provider';

/**
 * SMS_PROVIDER chooses the gateway. Only "test" ships today (it logs instead of
 * sending); a real gateway implements SmsProvider and is added here. In
 * production text messages stay off until one is installed.
 */
const smsFactory = () => {
  const prod = process.env.NODE_ENV === 'production';
  const name = (process.env.SMS_PROVIDER || (prod ? 'off' : 'test')).toLowerCase();
  if (name === 'test' && !prod) return new TestSmsProvider();
  if (name !== 'off') new Logger('Messaging').warn(`SMS provider "${name}" is not available; text messages are off`);
  return new DisabledSmsProvider();
};

@Module({
  imports: [TypeOrmModule.forFeature([Broadcast, BroadcastRecipient, Member, Parish, Presbytery, Community]), UsersModule, NotificationsModule],
  controllers: [MessagingController],
  providers: [MessagingService, { provide: SMS_PROVIDER, useFactory: smsFactory }],
})
export class MessagingModule {}
