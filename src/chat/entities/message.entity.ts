import {
    AfterInsert, AfterLoad, AfterUpdate, Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn,
} from 'typeorm';
import { signedChatLink } from '../chat-files';
import { User } from '../../entities/user.entity';
import { Conversation } from './conversation.entity';

@Entity()
export class Message {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column('text')
    content: string;

    @ManyToOne(() => Conversation, conversation => conversation.messages, { onDelete: 'CASCADE' })
    @JoinColumn()
    conversation: Conversation;

    @ManyToOne(() => User, { eager: true }) // Eager load sender info
    @JoinColumn()
    sender: User;

    @Column({ nullable: true })
    attachmentUrl: string;

    @Column({ nullable: true })
    attachmentType: string; // 'image', 'file', etc.

    /** A signed link to the attachment for whoever is sent this message (not stored). */
    attachmentLink?: string | null;

    @AfterLoad()
    @AfterInsert()
    @AfterUpdate()
    addAttachmentLink() {
        this.attachmentLink = signedChatLink(this.attachmentUrl);
    }

    @Column({ default: false })
    isDeleted: boolean;

    @CreateDateColumn()
    createdAt: Date;

    @UpdateDateColumn()
    updatedAt: Date;
}
