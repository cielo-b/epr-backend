import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, CreateDateColumn } from 'typeorm';
import { User } from './user.entity';

@Entity('audit_logs')
export class AuditLog {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column()
    action: string; // CREATE, UPDATE, DELETE, IMPORT, EXPORT, LOGIN

    @Column()
    module: string; // Members, Clergy, Expenses, Parishes, etc.

    @Column({ nullable: true })
    description: string;

    @Column({ type: 'jsonb', nullable: true })
    payload: any; // The data associated with the action

    @Column({ nullable: true })
    recordId: string; // The ID of the record affected

    @CreateDateColumn()
    timestamp: Date;

    @Column({ nullable: true })
    actorId: string;

    @Column({ nullable: true })
    actorName: string;

    // Unit the action belongs to, so leaders see the log of their own units only.
    @Column({ type: 'uuid', nullable: true })
    parishId: string;

    @Column({ type: 'uuid', nullable: true })
    presbyteryId: string;

    @Column({ nullable: true })
    ipAddress: string;

    @Column({ nullable: true })
    userAgent: string;

    @Column({ nullable: true })
    outcome: string; // success | failure

    @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
    actor: User;
}
