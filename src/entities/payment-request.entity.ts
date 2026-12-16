import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { ContributionType } from './contribution.entity';
import { Parish } from './parish.entity';
import { Presbytery } from './presbytery.entity';
import { Member } from './member.entity';

export enum PaymentStatus {
  PENDING = 'pending',
  SUCCEEDED = 'succeeded',
  FAILED = 'failed',
  EXPIRED = 'expired',
}

/** A gift asked for on a phone through mobile money. Once paid it becomes a contribution with a receipt. */
@Entity('payment_requests')
@Index(['provider', 'providerRef'], { unique: true, where: '"providerRef" IS NOT NULL' })
export class PaymentRequest {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** PAY-2026-00001 */
  @Column({ unique: true })
  code: string;

  @Column({ type: 'enum', enum: PaymentStatus, default: PaymentStatus.PENDING })
  status: PaymentStatus;

  @Column()
  provider: string;

  @Column({ nullable: true })
  providerRef: string | null;

  /** Phone that approves the payment, as +2507XXXXXXXX. */
  @Column()
  phone: string;

  @Column({ type: 'decimal', precision: 12, scale: 2 })
  amount: number;

  @Column({ length: 3, default: 'RWF' })
  currency: string;

  @Column({ type: 'enum', enum: ContributionType })
  type: ContributionType;

  @Column({ default: 'general' })
  fund: string;

  @Column({ nullable: true })
  purpose: string | null;

  @Column({ type: 'uuid', nullable: true })
  parishId: string | null;

  @ManyToOne(() => Parish, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'parishId' })
  parish: Parish;

  @Column({ type: 'uuid', nullable: true })
  presbyteryId: string | null;

  @ManyToOne(() => Presbytery, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'presbyteryId' })
  presbytery: Presbytery;

  @Column({ type: 'uuid', nullable: true })
  memberId: string | null;

  @ManyToOne(() => Member, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'memberId' })
  member: Member;

  @Column({ nullable: true })
  payerName: string | null;

  /** Account that started it: the member themself, or a treasurer asking on their behalf. */
  @Column({ type: 'uuid', nullable: true })
  requestedById: string | null;

  @Column({ type: 'uuid', nullable: true })
  contributionId: string | null;

  @Column({ nullable: true })
  failureReason: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  completedAt: Date | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
