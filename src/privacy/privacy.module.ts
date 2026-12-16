import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataRequest } from '../entities/data-request.entity';
import { Member } from '../entities/member.entity';
import { Sacrament } from '../entities/sacrament.entity';
import { Contribution } from '../entities/contribution.entity';
import { PaymentRequest } from '../entities/payment-request.entity';
import { BroadcastRecipient } from '../entities/broadcast.entity';
import { User } from '../entities/user.entity';
import { UsersModule } from '../users/users.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { PrivacyController } from './privacy.controller';
import { PrivacyService } from './privacy.service';

@Module({
  imports: [TypeOrmModule.forFeature([DataRequest, Member, Sacrament, Contribution, PaymentRequest, BroadcastRecipient, User]), UsersModule, NotificationsModule],
  controllers: [PrivacyController],
  providers: [PrivacyService],
})
export class PrivacyModule {}
