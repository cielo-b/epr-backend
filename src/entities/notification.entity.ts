import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne } from 'typeorm';
import { User } from './user.entity';

@Entity()
export class Notification {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column()
    title: string;

    @Column()
    message: string;

    // Title and message in en/fr/rw, so the app can show them in the reader's current language.
    @Column({ type: 'jsonb', nullable: true })
    translations: { title: Record<string, string>; message: Record<string, string> } | null;

    @Column()
    type: string; // 'INFO', 'SUCCESS', 'WARNING', 'ERROR'

    @Column({ default: false })
    isRead: boolean;

    @Column()
    userId: string;

    @ManyToOne(() => User, user => user.notifications, { onDelete: 'CASCADE' })
    user: User;

    @CreateDateColumn()
    createdAt: Date;
}
