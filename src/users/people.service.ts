import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Not, Repository } from 'typeorm';
import { User, UserRole } from '../entities/user.entity';
import { Parish } from '../entities/parish.entity';
import { Community } from '../entities/community.entity';
import { AccessScope, AccessScopeService } from '../common/access/access-scope.service';
import { AccessLevel, ROLE_LEVEL } from '../common/access/access-policy';

export type Person = {
  id: string; firstName: string; lastName: string; role: UserRole; email: string; phone: string | null;
  presbyteryId: string | null; parishId: string | null; communityId: string | null;
};

const PERSON_FIELDS: (keyof User)[] = ['id', 'firstName', 'lastName', 'role', 'email', 'phone', 'presbyteryId', 'parishId', 'communityId', 'isActive'];

/**
 * People with an account, placed in the church: who can be chosen as a leader, and who
 * belongs to a presbytery, parish or community (for messages to a whole unit).
 */
@Injectable()
export class PeopleService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Parish) private readonly parishes: Repository<Parish>,
    @InjectRepository(Community) private readonly communities: Repository<Community>,
    private readonly scopes: AccessScopeService,
  ) {}

  /** Each user with the presbytery, parish and community they belong to, worked out from their placement. */
  private async placed(users: User[]) {
    const parishes = await this.parishes.find({ select: ['id', 'presbyteryId'] });
    const communities = await this.communities.find({ select: ['id', 'parishId'] });
    const presbyteryOf = new Map(parishes.map((p) => [p.id, p.presbyteryId]));
    const parishOf = new Map(communities.map((c) => [c.id, c.parishId]));
    return users.map((u) => {
      const parishId = u.parishId ?? (u.communityId ? parishOf.get(u.communityId) : undefined) ?? null;
      const presbyteryId = u.presbyteryId ?? (parishId ? presbyteryOf.get(parishId) : undefined) ?? null;
      return { ...u, parishId, presbyteryId, communityId: u.communityId ?? null } as Person;
    });
  }

  private visible(scope: AccessScope, p: Person) {
    if (scope.all) return true;
    if (ROLE_LEVEL[p.role] === AccessLevel.SYNOD) return false;
    if (p.communityId || p.parishId) return this.scopes.covers(scope, { parishId: p.parishId ?? undefined, communityId: p.communityId ?? undefined });
    return scope.level === AccessLevel.PRESBYTERY && p.presbyteryId === scope.presbyteryId;
  }

  /** Active accounts in a unit, as far as the caller may see. */
  async find(scope: AccessScope, unit: { presbyteryId?: string; parishId?: string; communityId?: string }, q?: string) {
    const users = await this.users.find({ where: { isActive: true, role: Not(UserRole.SUPERADMIN) }, select: PERSON_FIELDS, order: { firstName: 'ASC' } });
    const words = (q ?? '').toLowerCase().split(/\s+/).filter(Boolean);
    return (await this.placed(users)).filter(
      (p) =>
        this.visible(scope, p) &&
        (!unit.presbyteryId || p.presbyteryId === unit.presbyteryId) &&
        (!unit.parishId || p.parishId === unit.parishId) &&
        (!unit.communityId || p.communityId === unit.communityId) &&
        words.every((w) => `${p.firstName} ${p.lastName} ${p.email}`.toLowerCase().includes(w)),
    );
  }

  /**
   * Fill a leader from an account: `dto[idKey]` is checked (active, visible to the caller and in
   * the unit's presbytery), then the typed name, email and phone are copied from the account so
   * lists and exports keep working. `null` unlinks and keeps the typed text.
   */
  async applyLeader(
    dto: Record<string, any>,
    idKey: string,
    fields: { name: string; email?: string; phone?: string },
    presbyteryId: string,
    scope: AccessScope,
  ) {
    const id = dto[idKey];
    if (id === undefined || id === null || id === '') {
      if (id === '') dto[idKey] = null;
      return;
    }
    const user = await this.users.findOne({ where: { id }, select: PERSON_FIELDS });
    const [p] = user ? await this.placed([user]) : [];
    if (!p || !user!.isActive || p.role === UserRole.SUPERADMIN || !this.visible(scope, p) || p.presbyteryId !== presbyteryId) {
      throw new BadRequestException('Choose an active account from this presbytery');
    }
    dto[fields.name] = `${p.firstName} ${p.lastName}`;
    if (fields.email) dto[fields.email] = p.email;
    if (fields.phone && p.phone) dto[fields.phone] = p.phone;
  }

  /** Where one account sits in the church, filling presbytery and parish from its community or parish. */
  async placeOf(userId: string) {
    const user = await this.users.findOne({ where: { id: userId }, select: PERSON_FIELDS });
    if (!user) return null;
    return (await this.placed([user]))[0];
  }

  /** Accounts by id, for showing linked leaders. */
  async byIds(ids: string[]) {
    return ids.length ? this.users.find({ where: { id: In(ids) }, select: PERSON_FIELDS }) : [];
  }
}
