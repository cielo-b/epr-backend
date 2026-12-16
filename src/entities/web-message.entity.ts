import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

export enum WebMessageType {
  CONTACT = 'contact',
  NEWSLETTER = 'newsletter',
}

/** A message sent from the website's contact form, or a newsletter sign-up. */
@Entity('web_messages')
export class WebMessage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'enum', enum: WebMessageType })
  type: WebMessageType;

  @Column({ nullable: true })
  name: string;

  @Column()
  email: string;

  @Column({ nullable: true })
  phone: string;

  @Column({ nullable: true })
  subject: string;

  @Column({ type: 'text', nullable: true })
  message: string;

  @Column({ default: false })
  handled: boolean;

  @CreateDateColumn()
  createdAt: Date;
}
