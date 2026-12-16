import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DriveItem } from '../entities/drive-item.entity';
import { DriveShare } from '../entities/drive-share.entity';
import { User } from '../entities/user.entity';
import { Presbytery } from '../entities/presbytery.entity';
import { Parish } from '../entities/parish.entity';
import { Community } from '../entities/community.entity';
import { UsersModule } from '../users/users.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { DriveController } from './drive.controller';
import { DriveService } from './drive.service';

@Module({
  imports: [TypeOrmModule.forFeature([DriveItem, DriveShare, User, Presbytery, Parish, Community]), UsersModule, NotificationsModule],
  controllers: [DriveController],
  providers: [DriveService],
})
export class DriveModule {}
