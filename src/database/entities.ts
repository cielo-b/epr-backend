// Every table the API stores. Shared by the app and the migration command line.
import { join } from 'path';
import { User } from '../entities/user.entity';
import { Notification } from '../entities/notification.entity';
import { UserPermission } from '../entities/user-permission.entity';
import { Conversation } from '../chat/entities/conversation.entity';
import { Message } from '../chat/entities/message.entity';
import { ConversationParticipant } from '../chat/entities/conversation-participant.entity';
import { PushSubscription } from '../entities/push-subscription.entity';
import { Presbytery } from '../entities/presbytery.entity';
import { Parish } from '../entities/parish.entity';
import { Community } from '../entities/community.entity';
import { Member } from '../entities/member.entity';
import { Clergy } from '../entities/clergy.entity';
import { Sacrament } from '../entities/sacrament.entity';
import { Contribution } from '../entities/contribution.entity';
import { Expense } from '../entities/expense.entity';
import { ChurchEvent } from '../entities/event.entity';
import { AuditLog } from '../entities/audit-log.entity';
import { Setting } from '../entities/setting.entity';
import { CustomRole } from '../entities/custom-role.entity';
import { DataRequest } from '../entities/data-request.entity';
import { Broadcast, BroadcastRecipient } from '../entities/broadcast.entity';
import { PaymentRequest } from '../entities/payment-request.entity';
import { Budget, BudgetLine } from '../entities/budget.entity';
import { Remittance } from '../entities/remittance.entity';
import { DriveItem } from '../entities/drive-item.entity';
import { DriveShare } from '../entities/drive-share.entity';
import { LocalChurch } from '../entities/local-church.entity';
import { WebEntry } from '../entities/web-entry.entity';
import { WebMessage } from '../entities/web-message.entity';

export const ENTITIES = [
  User,
  Notification,
  UserPermission,
  Conversation,
  Message,
  ConversationParticipant,
  PushSubscription,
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
];

/** Migrations next to this file: .js once built, .ts under ts-node. */
export const MIGRATIONS = join(__dirname, 'migrations', '*.{js,ts}');
