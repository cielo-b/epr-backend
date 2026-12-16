import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { User } from './user.entity';

export enum DriveItemKind {
  FOLDER = 'folder',
  FILE = 'file',
}

/** A file or folder in someone's drive. Files live outside the public uploads folder. */
@Entity('drive_items')
@Index(['ownerId', 'parentId'])
export class DriveItem {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  ownerId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ownerId' })
  owner: User;

  /** Folder it sits in; null at the top of the drive. */
  @Column({ type: 'uuid', nullable: true })
  parentId: string | null;

  @Column({ type: 'enum', enum: DriveItemKind })
  kind: DriveItemKind;

  @Column({ length: 200 })
  name: string;

  @Column({ nullable: true })
  mimeType: string | null;

  @Column({ type: 'bigint', default: 0 })
  size: number;

  /** File name inside the storage folder (random, never shown). */
  @Column({ nullable: true, select: false })
  storageKey: string | null;

  @Column({ type: 'uuid', nullable: true })
  updatedById: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
