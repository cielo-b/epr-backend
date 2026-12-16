import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Budget, BudgetLine } from '../entities/budget.entity';
import { Remittance } from '../entities/remittance.entity';
import { Contribution } from '../entities/contribution.entity';
import { Expense } from '../entities/expense.entity';
import { Parish } from '../entities/parish.entity';
import { Presbytery } from '../entities/presbytery.entity';
import { Setting } from '../entities/setting.entity';
import { NotificationsModule } from '../notifications/notifications.module';
import { FinanceController } from './finance.controller';
import { BudgetsService } from './budgets.service';
import { RemittancesService } from './remittances.service';

@Module({
  imports: [TypeOrmModule.forFeature([Budget, BudgetLine, Remittance, Contribution, Expense, Parish, Presbytery, Setting]), NotificationsModule],
  controllers: [FinanceController],
  providers: [BudgetsService, RemittancesService],
})
export class FinanceModule {}
