import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { Parish } from './parish.entity';
import { Presbytery } from './presbytery.entity';

export enum BudgetStatus {
  DRAFT = 'draft',
  APPROVED = 'approved',
}

export enum BudgetDirection {
  INCOME = 'income',
  EXPENSE = 'expense',
}

/**
 * The plan of one unit for one year: a parish (parishId), a presbytery office
 * (presbyteryId only) or the Synod office (neither).
 */
@Entity('budgets')
@Index(['year', 'unitKey'], { unique: true })
export class Budget {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'int' })
  year: number;

  /** parish:<id>, presbytery:<id> or synod: one budget per unit and year. */
  @Column()
  unitKey: string;

  @Column({ type: 'uuid', nullable: true })
  parishId: string | null;

  @ManyToOne(() => Parish, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'parishId' })
  parish: Parish;

  @Column({ type: 'uuid', nullable: true })
  presbyteryId: string | null;

  @ManyToOne(() => Presbytery, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'presbyteryId' })
  presbytery: Presbytery;

  @Column({ type: 'enum', enum: BudgetStatus, default: BudgetStatus.DRAFT })
  status: BudgetStatus;

  @Column({ type: 'uuid', nullable: true })
  preparedById: string | null;

  @Column({ nullable: true })
  preparedByName: string | null;

  @Column({ type: 'uuid', nullable: true })
  approvedById: string | null;

  @Column({ nullable: true })
  approvedByName: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  approvedAt: Date | null;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @OneToMany(() => BudgetLine, (l) => l.budget, { cascade: true })
  lines: BudgetLine[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

/** One planned amount: income of a kind (tithe, offering…) or spending of a category. */
@Entity('budget_lines')
@Index(['budgetId', 'direction', 'category'], { unique: true })
export class BudgetLine {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  budgetId: string;

  @ManyToOne(() => Budget, (b) => b.lines, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'budgetId' })
  budget: Budget;

  @Column({ type: 'enum', enum: BudgetDirection })
  direction: BudgetDirection;

  /** A contribution type for income, an expense category for spending. */
  @Column()
  category: string;

  @Column({ type: 'decimal', precision: 14, scale: 2 })
  amount: number;

  @Column({ nullable: true })
  note: string | null;
}
