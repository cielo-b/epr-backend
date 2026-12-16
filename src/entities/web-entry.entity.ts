import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

/** What a piece of website content is; decides where the public site shows it. */
export enum WebEntryKind {
  PAGE = 'page',
  NEWS = 'news',
  DEPARTMENT = 'department',
  PRESBYTERY = 'presbytery',
  BUSINESS = 'business',
  PARTNER = 'partner',
  GALLERY = 'gallery',
  SLIDE = 'slide',
}

/** A text in English, French and Kinyarwanda; any of them may be empty. */
export type WebText = { en?: string; fr?: string; rw?: string };

/** One piece of content of the public website (epr.rw), managed in the admin. */
@Entity('web_entries')
@Index(['kind', 'slug'], { unique: true })
export class WebEntry {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'enum', enum: WebEntryKind })
  kind: WebEntryKind;

  /** Web address part, made by the server from the title. */
  @Column()
  slug: string;

  @Column({ type: 'jsonb', default: {} })
  title: WebText;

  @Column({ type: 'jsonb', default: {} })
  summary: WebText;

  /** Markdown. */
  @Column({ type: 'jsonb', default: {} })
  body: WebText;

  @Column({ nullable: true })
  imageUrl: string;

  /** Extra pictures (gallery albums, news photos). */
  @Column({ type: 'jsonb', default: [] })
  images: string[];

  @Column({ nullable: true })
  linkUrl: string;

  /** For news: the department it belongs to (its slug). */
  @Column({ nullable: true })
  section: string;

  /** For presbytery pages: the presbytery in the register, for live figures. */
  @Column({ type: 'uuid', nullable: true })
  presbyteryId: string;

  @Column({ type: 'int', default: 0 })
  sortOrder: number;

  @Column({ default: false })
  published: boolean;

  @Column({ type: 'timestamptz', nullable: true })
  publishedAt: Date;

  /** Address on the old site, when imported; stops the importer making duplicates. */
  @Column({ nullable: true, unique: true })
  sourceUrl: string;

  @Column({ type: 'uuid', nullable: true })
  updatedById: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
