import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { User } from './entities/user.entity';
import { Notification } from './entities/notification.entity';
import { UserPermission } from './entities/user-permission.entity';
import { PermissionsModule } from './permissions/permissions.module';
import { ScheduleModule } from '@nestjs/schedule';
import { NotificationsModule } from './notifications/notifications.module';
import { ChatModule } from './chat/chat.module';
import { Conversation } from './chat/entities/conversation.entity';
import { Message } from './chat/entities/message.entity';
import { ConversationParticipant } from './chat/entities/conversation-participant.entity';
import { PushSubscription } from './entities/push-subscription.entity';

// EPR Church Management Entities
import { Presbytery } from './entities/presbytery.entity';
import { Parish } from './entities/parish.entity';
import { Community } from './entities/community.entity';
import { Member } from './entities/member.entity';
import { Clergy } from './entities/clergy.entity';
import { Sacrament } from './entities/sacrament.entity';
import { Contribution } from './entities/contribution.entity';
import { Expense } from './entities/expense.entity';
import { ChurchEvent } from './entities/event.entity';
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
import { AuditLog } from './entities/audit-log.entity';
import { Setting } from './entities/setting.entity';
import { CustomRole } from './entities/custom-role.entity';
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
import { DataRequest } from './entities/data-request.entity';
import { Broadcast, BroadcastRecipient } from './entities/broadcast.entity';
import { PaymentRequest } from './entities/payment-request.entity';
import { Budget, BudgetLine } from './entities/budget.entity';
import { Remittance } from './entities/remittance.entity';
import { DriveItem } from './entities/drive-item.entity';
import { DriveShare } from './entities/drive-share.entity';
import { LocalChurch } from './entities/local-church.entity';
import { WebEntry } from './entities/web-entry.entity';
import { WebMessage } from './entities/web-message.entity';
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
        entities: [
          User,
          Notification,
          UserPermission,
          Conversation,
          Message,
          ConversationParticipant,
          PushSubscription,
          // EPR Church Management Entities
          Presbytery,
          Parish,
          Community,
          Member,
          Clergy,
          Sacrament,
          Contribution,
          Expense,
          ChurchEvent,
          Setting,
          AuditLog,
          CustomRole,
          WebEntry,
          LocalChurch,
          DriveItem,
          DriveShare,
          PaymentRequest,
          Budget,
          BudgetLine,
          Remittance,
          Broadcast,
          BroadcastRecipient,
          DataRequest,
          WebMessage,
        ],
        // Auto-sync keeps the schema in step with the entities. Turn it off (DB_SYNCHRONIZE=false)
        // once the schema is managed by migrations; always back up before deploying entity changes.
        synchronize: config.get<string>('DB_SYNCHRONIZE') !== 'false',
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

