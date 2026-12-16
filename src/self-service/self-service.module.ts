import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Member } from '../entities/member.entity';
import { Sacrament } from '../entities/sacrament.entity';
import { Contribution } from '../entities/contribution.entity';
import { User } from '../entities/user.entity';
import { UsersModule } from '../users/users.module';
import { SelfServiceController } from './self-service.controller';
import { SelfServiceService } from './self-service.service';

@Module({
  imports: [TypeOrmModule.forFeature([Member, Sacrament, Contribution, User]), UsersModule],
  controllers: [SelfServiceController],
  providers: [SelfServiceService],
})
export class SelfServiceModule {}
