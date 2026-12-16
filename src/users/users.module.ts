import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { User } from '../entities/user.entity';
import { UserPermission } from '../entities/user-permission.entity';
import { Member } from '../entities/member.entity';
import { Parish } from '../entities/parish.entity';
import { Community } from '../entities/community.entity';
import { PeopleService } from './people.service';
import { EmailService } from '@/email/email.service';

@Module({
  imports: [TypeOrmModule.forFeature([User, UserPermission, Member, Parish, Community])],
  controllers: [UsersController],
  providers: [UsersService, EmailService, PeopleService],
  exports: [UsersService, PeopleService],
})
export class UsersModule { }

