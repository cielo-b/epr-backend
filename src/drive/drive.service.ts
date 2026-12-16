import { BadRequestException, ForbiddenException, Injectable, NotFoundException, PayloadTooLargeException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, In, IsNull, Repository } from 'typeorm';
import * as fs from 'fs';
import * as path from 'path';
import { DriveItem, DriveItemKind } from '../entities/drive-item.entity';
import { DriveShare, ShareRole, ShareTarget } from '../entities/drive-share.entity';
import { User } from '../entities/user.entity';
import { Presbytery } from '../entities/presbytery.entity';
import { Parish } from '../entities/parish.entity';
import { Community } from '../entities/community.entity';
import { AccessScope, AccessScopeService } from '../common/access/access-scope.service';
import { PeopleService } from '../users/people.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateFolderDto, ShareDto, UpdateItemDto } from './dto/drive.dto';
import { dataPath } from '../common/paths';

export const DRIVE_DIR = path.join(process.env.STORAGE_DIR || dataPath('storage'), 'drive');
export const MAX_FILE_MB = Number(process.env.DRIVE_MAX_FILE_MB) || 50;
const QUOTA_MB = Number(process.env.DRIVE_QUOTA_MB) || 2048;

/** Documents people keep and share: office files, PDFs, pictures, audio of sermons, archives. */
export const ALLOWED_EXT = new Set([
  'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'odt', 'ods', 'odp', 'rtf', 'txt', 'csv', 'md',
  'jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'mp3', 'm4a', 'wav', 'mp4', 'zip',
]);

type Role = 'owner' | 'edit' | 'view';
const RANK: Record<Role, number> = { view: 1, edit: 2, owner: 3 };

type Place = { id: string; presbyteryId: string | null; parishId: string | null; communityId: string | null };

@Injectable()
export class DriveService {
  constructor(
    @InjectRepository(DriveItem) private readonly items: Repository<DriveItem>,
    @InjectRepository(DriveShare) private readonly shares: Repository<DriveShare>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Presbytery) private readonly presbyteries: Repository<Presbytery>,
    @InjectRepository(Parish) private readonly parishes: Repository<Parish>,
    @InjectRepository(Community) private readonly communities: Repository<Community>,
    private readonly people: PeopleService,
    private readonly scopes: AccessScopeService,
    private readonly notifications: NotificationsService,
  ) {
    fs.mkdirSync(DRIVE_DIR, { recursive: true });
  }

  private async place(user: User): Promise<Place> {
    const p = await this.people.placeOf(user.id);
    return { id: user.id, presbyteryId: p?.presbyteryId ?? null, parishId: p?.parishId ?? null, communityId: p?.communityId ?? null };
  }

  /** Shares that reach this person: to them, or to a unit they belong to. */
  private reaching(place: Place, alias = 's') {
    return new Brackets((w) => {
      w.where(`(${alias}.targetType = 'user' AND ${alias}.targetId = :me)`, { me: place.id });
      if (place.presbyteryId) w.orWhere(`(${alias}.targetType = 'presbytery' AND ${alias}.targetId = :pr)`, { pr: place.presbyteryId });
      if (place.parishId) w.orWhere(`(${alias}.targetType = 'parish' AND ${alias}.targetId = :pa)`, { pa: place.parishId });
      if (place.communityId) w.orWhere(`(${alias}.targetType = 'community' AND ${alias}.targetId = :co)`, { co: place.communityId });
    });
  }

  /** The item and its folders up to the top, nearest first. */
  private async chain(id: string) {
    const out: DriveItem[] = [];
    let next: string | null = id;
    while (next && out.length < 64) {
      const it = await this.items.findOne({ where: { id: next } });
      if (!it) break;
      out.push(it);
      next = it.parentId;
    }
    return out;
  }

  /** What this person may do with an item: owner, edit, view, or nothing. Folder shares cover their contents. */
  async roleOn(id: string, user: User, place?: Place): Promise<{ item: DriveItem; role: Role | null; path: DriveItem[] }> {
    const path = await this.chain(id);
    if (!path.length) throw new NotFoundException('File not found');
    const item = path[0];
    if (item.ownerId === user.id) return { item, role: 'owner', path };
    place ??= await this.place(user);
    const found = await this.shares
      .createQueryBuilder('s')
      .where('s.itemId IN (:...ids)', { ids: path.map((p) => p.id) })
      .andWhere(this.reaching(place))
      .getMany();
    const role = found.reduce<Role | null>((best, s) => (!best || RANK[s.role] > RANK[best] ? (s.role as Role) : best), null);
    return { item, role, path };
  }

  private async need(id: string, user: User, min: Role) {
    const r = await this.roleOn(id, user);
    if (!r.role) throw new NotFoundException('File not found');
    if (RANK[r.role] < RANK[min]) throw new ForbiddenException(min === 'owner' ? 'Only the owner can do this' : 'You can only view this item');
    return r;
  }

  private async decorate(list: DriveItem[], user: User, roles?: Map<string, Role>) {
    if (!list.length) return [];
    const owners = await this.users.find({ where: { id: In([...new Set(list.map((i) => i.ownerId))]) }, select: ['id', 'firstName', 'lastName'] });
    const name = new Map(owners.map((o) => [o.id, `${o.firstName} ${o.lastName}`]));
    const shared = await this.shares
      .createQueryBuilder('s')
      .select('s.itemId', 'itemId')
      .addSelect('COUNT(*)::int', 'n')
      .where('s.itemId IN (:...ids)', { ids: list.map((i) => i.id) })
      .groupBy('s.itemId')
      .getRawMany();
    const shareCount = new Map(shared.map((r) => [r.itemId, Number(r.n)]));
    return list.map((i) => ({
      ...i,
      size: Number(i.size),
      ownerName: name.get(i.ownerId) ?? '',
      shareCount: i.ownerId === user.id ? shareCount.get(i.id) ?? 0 : undefined,
      myRole: i.ownerId === user.id ? 'owner' : roles?.get(i.id) ?? 'view',
    }));
  }

  private sort(list: DriveItem[]) {
    return list.sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === DriveItemKind.FOLDER ? -1 : 1));
  }

  async list(user: User, opts: { parentId?: string; view?: string; q?: string }) {
    if (opts.parentId) {
      const { item, role, path } = await this.need(opts.parentId, user, 'view');
      if (item.kind !== DriveItemKind.FOLDER) throw new BadRequestException('This is not a folder');
      const children = await this.items.find({ where: { parentId: item.id } });
      const roles = new Map(children.map((c) => [c.id, role as Role]));
      return {
        folder: { id: item.id, name: item.name, ownerId: item.ownerId, myRole: role },
        path: path.reverse().map((p) => ({ id: p.id, name: p.name })),
        items: await this.decorate(this.sort(children), user, roles),
      };
    }
    if (opts.view === 'shared') {
      const place = await this.place(user);
      const rows = await this.shares.createQueryBuilder('s').innerJoinAndSelect('s.item', 'item').where(this.reaching(place)).andWhere('item.ownerId != :me', { me: user.id }).getMany();
      const best = new Map<string, Role>();
      for (const s of rows) if (!best.has(s.itemId) || RANK[s.role] > RANK[best.get(s.itemId)!]) best.set(s.itemId, s.role as Role);
      const unique = [...new Map(rows.map((s) => [s.itemId, s.item])).values()];
      const words = (opts.q ?? '').toLowerCase().trim();
      return { folder: null, path: [], items: await this.decorate(this.sort(unique.filter((i) => !words || i.name.toLowerCase().includes(words))), user, best) };
    }
    const where = opts.q
      ? this.items.createQueryBuilder('i').where('i.ownerId = :me', { me: user.id }).andWhere('i.name ILIKE :q', { q: `%${opts.q.replace(/[%_]/g, '')}%` })
      : this.items.createQueryBuilder('i').where('i.ownerId = :me', { me: user.id }).andWhere('i.parentId IS NULL');
    return { folder: null, path: [], items: await this.decorate(this.sort(await where.getMany()), user) };
  }

  async usage(user: User) {
    const r = await this.items.createQueryBuilder('i').select('COALESCE(SUM(i.size),0)', 'used').where('i.ownerId = :me', { me: user.id }).getRawOne();
    return { used: Number(r.used), quota: QUOTA_MB * 1024 * 1024, maxFile: MAX_FILE_MB * 1024 * 1024 };
  }

  /** Where new items go: the top of your drive, or a folder you may edit (the folder's owner keeps owning them). */
  private async target(parentId: string | null | undefined, user: User) {
    if (!parentId) return { ownerId: user.id, parentId: null as string | null };
    const { item } = await this.need(parentId, user, 'edit');
    if (item.kind !== DriveItemKind.FOLDER) throw new BadRequestException('This is not a folder');
    return { ownerId: item.ownerId, parentId: item.id };
  }

  private async uniqueName(ownerId: string, parentId: string | null, name: string, exceptId?: string) {
    const siblings = await this.items.find({ where: { ownerId, parentId: parentId ?? IsNull() }, select: ['id', 'name'] });
    const taken = new Set(siblings.filter((s) => s.id !== exceptId).map((s) => s.name.toLowerCase()));
    if (!taken.has(name.toLowerCase())) return name;
    const dot = name.lastIndexOf('.');
    const [base, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ''];
    for (let n = 2; ; n++) if (!taken.has(`${base} (${n})${ext}`.toLowerCase())) return `${base} (${n})${ext}`;
  }

  async createFolder(dto: CreateFolderDto, user: User) {
    const t = await this.target(dto.parentId, user);
    const name = await this.uniqueName(t.ownerId, t.parentId, dto.name.trim());
    return this.items.save(this.items.create({ ...t, kind: DriveItemKind.FOLDER, name, updatedById: user.id }));
  }

  async upload(file: Express.Multer.File, parentId: string | undefined, user: User) {
    const drop = () => fs.promises.unlink(file.path).catch(() => undefined);
    try {
      const t = await this.target(parentId || null, user);
      const owner = await this.usage({ id: t.ownerId } as User);
      if (owner.used + file.size > owner.quota) throw new PayloadTooLargeException('This drive is full');
      const original = Buffer.from(file.originalname, 'latin1').toString('utf8').replace(/[\\/\u0000-\u001f]/g, '_').slice(0, 200);
      const name = await this.uniqueName(t.ownerId, t.parentId, original);
      const saved = await this.items.save(
        this.items.create({ ...t, kind: DriveItemKind.FILE, name, mimeType: file.mimetype, size: file.size, storageKey: file.filename, updatedById: user.id }),
      );
      delete (saved as any).storageKey;
      return saved;
    } catch (e) {
      await drop();
      throw e;
    }
  }

  async open(id: string, user: User) {
    const { item } = await this.need(id, user, 'view');
    if (item.kind !== DriveItemKind.FILE) throw new BadRequestException('This is not a file');
    const withKey = await this.items.findOne({ where: { id }, select: ['id', 'storageKey', 'name', 'mimeType'] });
    const file = path.join(DRIVE_DIR, path.basename(withKey?.storageKey ?? ''));
    if (!withKey?.storageKey || !fs.existsSync(file)) throw new NotFoundException('File not found');
    return { file, name: item.name, mimeType: item.mimeType };
  }

  async update(id: string, dto: UpdateItemDto, user: User) {
    const { item } = await this.need(id, user, 'edit');
    if (dto.parentId !== undefined && dto.parentId !== item.parentId) {
      // Moving stays inside the same owner's drive and never into the item itself.
      if (dto.parentId) {
        const dest = await this.need(dto.parentId, user, 'edit');
        if (dest.item.kind !== DriveItemKind.FOLDER || dest.item.ownerId !== item.ownerId) throw new BadRequestException('Choose a folder of the same drive');
        if (dest.path.some((p) => p.id === item.id)) throw new BadRequestException('A folder cannot go inside itself');
      } else if (item.ownerId !== user.id) {
        throw new ForbiddenException('Only the owner can do this');
      }
      item.parentId = dto.parentId;
    }
    if (dto.name) item.name = await this.uniqueName(item.ownerId, item.parentId, dto.name.trim(), item.id);
    item.updatedById = user.id;
    return this.items.save(item);
  }

  async remove(id: string, user: User) {
    await this.need(id, user, 'owner');
    const all: { id: string; storageKey: string | null }[] = await this.items.query(
      `WITH RECURSIVE tree AS (SELECT id, "storageKey" FROM drive_items WHERE id = $1
         UNION ALL SELECT d.id, d."storageKey" FROM drive_items d JOIN tree t ON d."parentId" = t.id)
       SELECT id, "storageKey" FROM tree`,
      [id],
    );
    await this.items.delete({ id: In(all.map((r) => r.id)) });
    await Promise.all(
      all.filter((r) => r.storageKey).map((r) => fs.promises.unlink(path.join(DRIVE_DIR, path.basename(r.storageKey!))).catch(() => undefined)),
    );
    return { removed: all.length };
  }

  // ------------------------------------------------------------------ sharing

  async listShares(id: string, user: User) {
    await this.need(id, user, 'view');
    const list = await this.shares.find({ where: { itemId: id }, order: { createdAt: 'ASC' } });
    return this.named(list);
  }

  private async named(list: DriveShare[]) {
    const ids = (t: ShareTarget) => list.filter((s) => s.targetType === t).map((s) => s.targetId);
    const [u, pr, pa, co] = await Promise.all([
      ids(ShareTarget.USER).length ? this.users.find({ where: { id: In(ids(ShareTarget.USER)) }, select: ['id', 'firstName', 'lastName'] }) : [],
      ids(ShareTarget.PRESBYTERY).length ? this.presbyteries.find({ where: { id: In(ids(ShareTarget.PRESBYTERY)) }, select: ['id', 'name'] }) : [],
      ids(ShareTarget.PARISH).length ? this.parishes.find({ where: { id: In(ids(ShareTarget.PARISH)) }, select: ['id', 'name'] }) : [],
      ids(ShareTarget.COMMUNITY).length ? this.communities.find({ where: { id: In(ids(ShareTarget.COMMUNITY)) }, select: ['id', 'name'] }) : [],
    ]);
    const names = new Map<string, string>([
      ...u.map((x): [string, string] => [x.id, `${x.firstName} ${x.lastName}`]),
      ...[...pr, ...pa, ...co].map((x): [string, string] => [x.id, x.name]),
    ]);
    return list.map((s) => ({ ...s, targetName: names.get(s.targetId) ?? '—' }));
  }

  /** You may share with any active person, and with units that are yours or in your part of the church. */
  private async checkTarget(dto: ShareDto, user: User, scope: AccessScope) {
    const place = await this.place(user);
    switch (dto.targetType) {
      case ShareTarget.USER: {
        const u = await this.users.findOne({ where: { id: dto.targetId, isActive: true }, select: ['id'] });
        if (!u) throw new BadRequestException('Choose an active account');
        if (u.id === user.id) throw new BadRequestException('This is already yours');
        return;
      }
      case ShareTarget.PRESBYTERY: {
        const ok = (await this.presbyteries.count({ where: { id: dto.targetId } })) && (scope.all || scope.presbyteryId === dto.targetId || place.presbyteryId === dto.targetId);
        if (!ok) throw new BadRequestException('You can share only with your own part of the church');
        return;
      }
      case ShareTarget.PARISH: {
        const ok = (await this.parishes.count({ where: { id: dto.targetId } })) && (scope.all || scope.parishIds.includes(dto.targetId) || place.parishId === dto.targetId);
        if (!ok) throw new BadRequestException('You can share only with your own part of the church');
        return;
      }
      case ShareTarget.COMMUNITY: {
        const c = await this.communities.findOne({ where: { id: dto.targetId }, select: ['id', 'parishId'] });
        const ok = c && (this.scopes.covers(scope, { parishId: c.parishId, communityId: c.id }) || place.communityId === c.id);
        if (!ok) throw new BadRequestException('You can share only with your own part of the church');
        return;
      }
    }
  }

  async share(id: string, dto: ShareDto, user: User, scope: AccessScope) {
    const { item } = await this.need(id, user, 'owner');
    await this.checkTarget(dto, user, scope);
    const existing = await this.shares.findOne({ where: { itemId: id, targetType: dto.targetType, targetId: dto.targetId } });
    const saved = await this.shares.save(
      existing ? Object.assign(existing, { role: dto.role ?? existing.role }) : this.shares.create({ itemId: id, ...dto, role: dto.role ?? ShareRole.VIEW, sharedById: user.id }),
    );
    if (!existing && dto.targetType === ShareTarget.USER) {
      const who = `${user.firstName} ${user.lastName}`;
      await this.notifications
        .notifyUser(
          dto.targetId,
          { en: 'Shared with you', fr: 'Partagé avec vous', rw: 'Bagusangije' },
          {
            en: `${who} shared “${item.name}” with you. Open Documents, then Shared with me.`,
            fr: `${who} a partagé « ${item.name} » avec vous. Ouvrez Documents, puis Partagés avec moi.`,
            rw: `${who} yagusangije “${item.name}”. Fungura Inyandiko, hanyuma Ibyo bansangije.`,
          },
          'INFO',
          { skipEmail: true },
        )
        .catch(() => undefined);
    }
    return (await this.named([saved]))[0];
  }

  async unshare(shareId: string, user: User) {
    const s = await this.shares.findOne({ where: { id: shareId } });
    if (!s) throw new NotFoundException('File not found');
    // The owner removes anyone; a person can also leave something shared with them.
    const mine = s.targetType === ShareTarget.USER && s.targetId === user.id;
    if (!mine) await this.need(s.itemId, user, 'owner');
    await this.shares.delete(shareId);
  }
}
