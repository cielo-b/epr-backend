import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { DriveItem } from './drive-item.entity';

export enum ShareTarget {
  USER = 'user',
  PRESBYTERY = 'presbytery',
  PARISH = 'parish',
  COMMUNITY = 'community',
}

export enum ShareRole {
  VIEW = 'view',
  EDIT = 'edit',
}

/** Who else may open an item: one person, or everyone with an account in a unit. Folders share their contents. */
@Entity('drive_shares')
@Index(['itemId', 'targetType', 'targetId'], { unique: true })
@Index(['targetType', 'targetId'])
export class DriveShare {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  itemId: string;

  @ManyToOne(() => DriveItem, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'itemId' })
  item: DriveItem;

  @Column({ type: 'enum', enum: ShareTarget })
  targetType: ShareTarget;

  @Column({ type: 'uuid' })
  targetId: string;

  @Column({ type: 'enum', enum: ShareRole, default: ShareRole.VIEW })
  role: ShareRole;

  @Column({ type: 'uuid' })
  sharedById: string;

  @CreateDateColumn()
  createdAt: Date;

  /** Filled in lists: the person's or unit's name. */
  targetName?: string;
}
