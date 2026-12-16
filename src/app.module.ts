import { ENTITIES, MIGRATIONS } from './database/entities';
import { HealthController } from './health/health.controller';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';

import { PermissionsModule } from './permissions/permissions.module';
import { ScheduleModule } from '@nestjs/schedule';
import { NotificationsModule } from './notifications/notifications.module';
import { ChatModule } from './chat/chat.module';

// EPR Church Management Entities

import { PresbyteriesModule } from './presbyteries/presbyteries.module';
import { ParishesModule } from './parishes/parishes.module';
import { MembersModule } from './members/members.module';
import { ContributionsModule } from './contributions/contributions.module';
import { AdminModule } from './admin/admin.module';
import { CommunitiesModule } from './communities/communities.module';
import { EventsModule } from './events/events.module';
import { SacramentsModule } from './sacraments/sacraments.module';
import { ClergyModule } from './clergy/clergy.module';
import { ExpensesModule } from './expenses/expenses.module';
import { SettingsModule } from './settings/settings.module';
import { AuditModule } from './audit/audit.module';
import { ImportExportModule } from './data/import-export.module';

import { RolesModule } from './roles/roles.module';
import { WebsiteModule } from './website/website.module';
import { LocalChurchesModule } from './local-churches/local-churches.module';
import { SelfServiceModule } from './self-service/self-service.module';
import { ReportsModule } from './reports/reports.module';
import { DriveModule } from './drive/drive.module';
import { PaymentsModule } from './payments/payments.module';
import { FinanceModule } from './finance/finance.module';
import { MessagingModule } from './messaging/messaging.module';
import { PrivacyModule } from './privacy/privacy.module';

import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { I18nExceptionFilter } from './common/filters/i18n-exception.filter';
import { validateEnv } from './common/config/env.validation';
import { WsAuthModule } from './common/ws/ws-auth.module';
import { I18nResponseInterceptor } from './common/interceptors/i18n-response.interceptor';
import { AuditInterceptor } from './common/interceptors/audit.interceptor';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AccessModule } from './common/access/access.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { PermissionGuard } from './common/guards/permission.guard';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        url: config.get<string>('DATABASE_URL'),
        entities: ENTITIES,
        // The schema is managed by migrations (src/database/migrations), run at start-up.
        // DB_SYNCHRONIZE=true is for throw-away development databases only.
        synchronize: config.get<string>('DB_SYNCHRONIZE') === 'true',
        migrations: [MIGRATIONS],
        migrationsRun: config.get<string>('DB_MIGRATE_ON_START') !== 'false',
        migrationsTableName: 'migrations',
      }),
    }),
    ScheduleModule.forRoot(),
    // Generous default; auth routes set stricter limits with @Throttle.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 300 }]),
    AccessModule,
    WsAuthModule,
    AuthModule,
    UsersModule,
    PermissionsModule,
    NotificationsModule,
    ChatModule,
    PresbyteriesModule,
    ParishesModule,
    MembersModule,
    ContributionsModule,
    AdminModule,
    CommunitiesModule,
    EventsModule,
    SacramentsModule,
    ClergyModule,
    ExpensesModule,
    SettingsModule,
    AuditModule,
    ImportExportModule,
    RolesModule,
    WebsiteModule,
    LocalChurchesModule,
    SelfServiceModule,
    ReportsModule,
    DriveModule,
    PaymentsModule,
    FinanceModule,
    MessagingModule,
    PrivacyModule,
  ],
  controllers: [HealthController],
  providers: [
    // Every route needs a valid login unless marked @Public(), then passes the
    // role / permission / hierarchy checks of PermissionGuard.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionGuard },
    { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
    { provide: APP_INTERCEPTOR, useClass: I18nResponseInterceptor },
    { provide: APP_FILTER, useClass: I18nExceptionFilter },
  ],
})
export class AppModule { }

