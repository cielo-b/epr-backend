import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { Parish } from './parish.entity';

/**
 * A local church (chapel): a place of worship of a parish, between the parish and its
 * basic ecclesial communities. A parish such as those of Remera may have many.
 */
@Entity('local_churches')
export class LocalChurch {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  /** Made by the system from the parish code: KR001-L01. */
  @Column({ unique: true })
  code: string;

  @Column({ type: 'uuid' })
  parishId: string;

  @ManyToOne(() => Parish, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'parishId' })
  parish: Parish;

  @Column({ nullable: true })
  sector: string;

  @Column({ nullable: true })
  cell: string;

  @Column({ nullable: true })
  village: string;

  /** Account of the leader, when they have one. */
  @Column({ type: 'uuid', nullable: true })
  leaderId: string | null;

  @Column({ nullable: true })
  leaderName: string;

  @Column({ nullable: true })
  leaderPhone: string;

  /** Usual time of Sunday worship, as people say it ("Sunday 9:00"). */
  @Column({ nullable: true })
  worshipTime: string;

  @Column({ type: 'int', nullable: true })
  seats: number;

  @Column({ default: true })
  isActive: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  /** Filled in lists, not stored. */
  totalCommunities?: number;
}
