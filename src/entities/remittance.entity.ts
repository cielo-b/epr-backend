import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { Parish } from './parish.entity';
import { Presbytery } from './presbytery.entity';

export enum RemittanceStatus {
  SENT = 'sent',
  CONFIRMED = 'confirmed',
  DISPUTED = 'disputed',
}

/**
 * The share of income a parish sends to its presbytery, or a presbytery to the
 * Synod. The sender records it; the receiver confirms it arrived.
 */
@Entity('remittances')
@Index(['presbyteryId', 'parishId', 'year', 'month'])
export class Remittance {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** REM-2026-00001 */
  @Column({ unique: true })
  code: string;

  /** Sending parish; null when a presbytery sends to the Synod. */
  @Column({ type: 'uuid', nullable: true })
  parishId: string | null;

  @ManyToOne(() => Parish, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'parishId' })
  parish: Parish;

  /** The parish's presbytery (receiver), or the sending presbytery. */
  @Column({ type: 'uuid' })
  presbyteryId: string;

  @ManyToOne(() => Presbytery, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'presbyteryId' })
  presbytery: Presbytery;

  @Column({ type: 'int' })
  year: number;

  /** 1–12 */
  @Column({ type: 'int' })
  month: number;

  @Column({ type: 'decimal', precision: 14, scale: 2 })
  amount: number;

  @Column({ length: 3, default: 'RWF' })
  currency: string;

  @Column()
  method: string;

  @Column({ nullable: true })
  reference: string | null;

  @Column({ type: 'date' })
  sentDate: string;

  @Column({ type: 'uuid', nullable: true })
  sentById: string | null;

  @Column({ nullable: true })
  sentByName: string | null;

  @Column({ type: 'enum', enum: RemittanceStatus, default: RemittanceStatus.SENT })
  status: RemittanceStatus;

  @Column({ type: 'uuid', nullable: true })
  confirmedById: string | null;

  @Column({ nullable: true })
  confirmedByName: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  confirmedAt: Date | null;

  @Column({ type: 'text', nullable: true })
  note: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
