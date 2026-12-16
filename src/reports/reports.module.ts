import { Clergy } from '../entities/clergy.entity';
import { ChurchEvent } from '../entities/event.entity';
import { Community } from '../entities/community.entity';
import { LocalChurch } from '../entities/local-church.entity';
import { Budget } from '../entities/budget.entity';
import { Remittance } from '../entities/remittance.entity';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Contribution } from '../entities/contribution.entity';
import { Expense } from '../entities/expense.entity';
import { Member } from '../entities/member.entity';
import { Sacrament } from '../entities/sacrament.entity';
import { Parish } from '../entities/parish.entity';
import { Presbytery } from '../entities/presbytery.entity';
import { PermissionsModule } from '../permissions/permissions.module';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

@Module({
  imports: [TypeOrmModule.forFeature([Contribution, Expense, Member, Sacrament, Parish, Presbytery, Clergy, ChurchEvent, Community, LocalChurch, Budget, Remittance]), PermissionsModule],
  controllers: [ReportsController],
  providers: [ReportsService],
  exports: [ReportsService],
})
export class ReportsModule {}
