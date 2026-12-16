import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { User } from '../entities/user.entity';
import { UserPermission } from '../entities/user-permission.entity';
import { Member } from '../entities/member.entity';
import { EmailService } from '@/email/email.service';

@Module({
  imports: [TypeOrmModule.forFeature([User, UserPermission, Member])],
  controllers: [UsersController],
  providers: [UsersService, EmailService],
  exports: [UsersService],
})
export class UsersModule { }

