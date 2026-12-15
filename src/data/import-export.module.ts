import { Module } from '@nestjs/common';
import { ImportExportService } from './import-export.service';
import { ImportExportController } from './import-export.controller';
import { MembersModule } from '../members/members.module';
import { ClergyModule } from '../clergy/clergy.module';
import { ExpensesModule } from '../expenses/expenses.module';
import { PresbyteriesModule } from '../presbyteries/presbyteries.module';
import { ParishesModule } from '../parishes/parishes.module';
import { ContributionsModule } from '../contributions/contributions.module';
import { SacramentsModule } from '../sacraments/sacraments.module';
import { PermissionsModule } from '../permissions/permissions.module';

@Module({
  imports: [MembersModule, ClergyModule, ExpensesModule, PresbyteriesModule, ParishesModule, ContributionsModule, SacramentsModule, PermissionsModule],
  controllers: [ImportExportController],
  providers: [ImportExportService],
  exports: [ImportExportService],
})
export class ImportExportModule {}
