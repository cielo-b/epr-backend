import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';

export enum BroadcastTarget {
  SYNOD = 'synod',
  PRESBYTERY = 'presbytery',
  PARISH = 'parish',
  COMMUNITY = 'community',
}

export enum BroadcastAudience {
  /** Church members with a phone number in the register. */
  MEMBERS = 'members',
  /** People with an account (leaders, staff, members who sign in). */
  ACCOUNTS = 'accounts',
  BOTH = 'both',
}

export enum BroadcastStatus {
  SENDING = 'sending',
  SENT = 'sent',
  FAILED = 'failed',
}

/** One message sent to everyone in a unit, by text message and/or in the app. */
@Entity('broadcasts')
@Index(['targetType', 'targetId'])
export class Broadcast {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** MSG-2026-00001 */
  @Column({ unique: true })
  code: string;

  @Column({ type: 'enum', enum: BroadcastTarget })
  targetType: BroadcastTarget;

  @Column({ type: 'uuid', nullable: true })
  targetId: string | null;

  @Column()
  targetName: string;

  /** For scoping lists: the presbytery and parish the target sits in. */
  @Column({ type: 'uuid', nullable: true })
  presbyteryId: string | null;

  @Column({ type: 'uuid', nullable: true })
  parishId: string | null;

  @Column({ type: 'enum', enum: BroadcastAudience })
  audience: BroadcastAudience;

  @Column({ default: true })
  sms: boolean;

  @Column({ default: false })
  inApp: boolean;

  @Column({ type: 'text' })
  text: string;

  @Column({ type: 'int', default: 1 })
  segments: number;

  @Column({ type: 'enum', enum: BroadcastStatus, default: BroadcastStatus.SENDING })
  status: BroadcastStatus;

  @Column({ type: 'int', default: 0 })
  recipients: number;

  @Column({ type: 'int', default: 0 })
  delivered: number;

  @Column({ type: 'int', default: 0 })
  failed: number;

  /** Accounts told in the app. */
  @Column({ type: 'int', default: 0 })
  notified: number;

  @Column({ nullable: true })
  provider: string | null;

  @Column({ type: 'uuid', nullable: true })
  sentById: string | null;

  @Column({ nullable: true })
  sentByName: string | null;

  @CreateDateColumn()
  createdAt: Date;
}

@Entity('broadcast_recipients')
@Index(['broadcastId'])
export class BroadcastRecipient {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  broadcastId: string;

  @ManyToOne(() => Broadcast, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'broadcastId' })
  broadcast: Broadcast;

  @Column()
  phone: string;

  @Column({ nullable: true })
  name: string | null;

  @Column({ type: 'uuid', nullable: true })
  memberId: string | null;

  @Column({ type: 'uuid', nullable: true })
  userId: string | null;

  @Column({ default: 'pending' })
  status: 'pending' | 'sent' | 'failed';

  @Column({ nullable: true })
  providerRef: string | null;

  @Column({ nullable: true })
  error: string | null;
}
