import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { Member } from './member.entity';
import { Parish } from './parish.entity';

/** Rights of the data subject under Law No. 058/2021 on personal data and privacy. */
export enum DataRequestType {
  ACCESS = 'access',
  CORRECTION = 'correction',
  ERASURE = 'erasure',
  OBJECTION = 'objection',
  PORTABILITY = 'portability',
  OTHER = 'other',
}

export enum DataRequestStatus {
  RECEIVED = 'received',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  REFUSED = 'refused',
}

/** A member's request about the personal data the church holds on them, with its deadline. */
@Entity('data_requests')
@Index(['parishId', 'status'])
export class DataRequest {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** DPR-2026-00001 */
  @Column({ unique: true })
  code: string;

  @Column({ type: 'enum', enum: DataRequestType })
  type: DataRequestType;

  @Column({ type: 'enum', enum: DataRequestStatus, default: DataRequestStatus.RECEIVED })
  status: DataRequestStatus;

  @Column({ type: 'text' })
  details: string;

  @Column({ type: 'uuid', nullable: true })
  memberId: string | null;

  @ManyToOne(() => Member, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'memberId' })
  member: Member;

  @Column({ type: 'uuid', nullable: true })
  userId: string | null;

  @Column()
  requesterName: string;

  @Column({ type: 'uuid', nullable: true })
  parishId: string | null;

  @ManyToOne(() => Parish, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'parishId' })
  parish: Parish;

  @Column({ type: 'uuid', nullable: true })
  presbyteryId: string | null;

  /** The date the church must answer by. */
  @Column({ type: 'date' })
  dueDate: string;

  @Column({ type: 'text', nullable: true })
  response: string | null;

  @Column({ type: 'uuid', nullable: true })
  handledById: string | null;

  @Column({ nullable: true })
  handledByName: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  closedAt: Date | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
