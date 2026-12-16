import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Parish } from '../../entities/parish.entity';
import { Community } from '../../entities/community.entity';
import { User } from '../../entities/user.entity';
import { RoleLevel } from '../../entities/custom-role.entity';
import { AccessLevel, ROLE_LEVEL } from './access-policy';

/**
 * The part of the church hierarchy a user may see and change.
 * `all` is true for SYSTEM / SYNOD level users. Otherwise `parishIds` lists
 * every parish they reach (empty when they are not assigned to any unit, so
 * they see nothing rather than everything).
 */
export interface AccessScope {
  all: boolean;
  level: AccessLevel;
  presbyteryId?: string;
  parishIds: string[];
  communityId?: string;
}

/** Hierarchy fields a scoped record may carry. */
export interface ScopedRecord {
  presbyteryId?: string | null;
  parishId?: string | null;
  communityId?: string | null;
}

@Injectable()
export class AccessScopeService {
  constructor(
    @InjectRepository(Parish) private readonly parishRepo: Repository<Parish>,
    @InjectRepository(Community) private readonly communityRepo: Repository<Community>,
  ) {}

  /** Level and unit a user is anchored to: a custom role wins over the built-in role. */
  private anchor(user: User): { level: AccessLevel; unitId?: string } {
    const custom = user.customRole;
    if (custom) {
      switch (custom.level) {
        case RoleLevel.SYNOD:
          return { level: AccessLevel.SYNOD };
        case RoleLevel.PRESBYTERY:
          return { level: AccessLevel.PRESBYTERY, unitId: custom.targetId || user.presbyteryId };
        case RoleLevel.PARISH:
          return { level: AccessLevel.PARISH, unitId: custom.targetId || user.parishId };
        case RoleLevel.COMMUNITY:
          return { level: AccessLevel.COMMUNITY, unitId: custom.targetId || user.communityId };
      }
    }
    const level = ROLE_LEVEL[user.role] ?? AccessLevel.COMMUNITY;
    const unitId =
      level === AccessLevel.PRESBYTERY
        ? user.presbyteryId
        : level === AccessLevel.PARISH
          ? user.parishId
          : level === AccessLevel.COMMUNITY
            ? user.communityId
            : undefined;
    return { level, unitId };
  }

  async forUser(user: User): Promise<AccessScope> {
    const { level, unitId } = this.anchor(user);
    if (level === AccessLevel.SYSTEM || level === AccessLevel.SYNOD) {
      return { all: true, level, parishIds: [] };
    }
    if (!unitId) return { all: false, level, parishIds: [] };

    if (level === AccessLevel.PRESBYTERY) {
      const parishes = await this.parishRepo.find({ where: { presbyteryId: unitId }, select: ['id'] });
      return { all: false, level, presbyteryId: unitId, parishIds: parishes.map((p) => p.id) };
    }
    if (level === AccessLevel.PARISH) {
      const parish = await this.parishRepo.findOne({ where: { id: unitId }, select: ['id', 'presbyteryId'] });
      // A parish's team also looks after the missionary sub-parishes that depend on it.
      const subs = parish ? await this.parishRepo.find({ where: { parentParishId: parish.id }, select: ['id'] }) : [];
      return { all: false, level, presbyteryId: parish?.presbyteryId, parishIds: parish ? [parish.id, ...subs.map((s) => s.id)] : [] };
    }
    const community = await this.communityRepo.findOne({ where: { id: unitId }, select: ['id', 'parishId'] });
    if (!community) return { all: false, level, parishIds: [] };
    const parish = await this.parishRepo.findOne({ where: { id: community.parishId }, select: ['id', 'presbyteryId'] });
    return {
      all: false,
      level,
      presbyteryId: parish?.presbyteryId,
      parishIds: [community.parishId],
      communityId: community.id,
    };
  }

  /** Can this scope see/change a record carrying these hierarchy fields? */
  covers(scope: AccessScope, record: ScopedRecord): boolean {
    if (scope.all) return true;
    if (scope.communityId) return record.communityId === scope.communityId;
    if (record.parishId) return scope.parishIds.includes(record.parishId);
    if (record.presbyteryId) return scope.level === AccessLevel.PRESBYTERY && record.presbyteryId === scope.presbyteryId;
    return false;
  }

  assertCovers(scope: AccessScope, record: ScopedRecord, what = 'record'): void {
    if (!this.covers(scope, record)) {
      throw new ForbiddenException(`This ${what} is outside your part of the church`);
    }
  }

  /**
   * TypeORM `where` fragment restricting a query on an entity with a parishId
   * (and optionally a communityId / presbyteryId) column to the scope.
   * Returns null when no restriction is needed.
   */
  where(
    scope: AccessScope,
    fields: { parish?: string; community?: string; presbytery?: string } = { parish: 'parishId' },
  ): Record<string, any> | Record<string, any>[] | null {
    if (scope.all) return null;
    if (scope.communityId && fields.community) return { [fields.community]: scope.communityId };
    const parishField = fields.parish ?? 'parishId';
    // In([]) matches nothing, so unassigned users see nothing.
    const byParish = { [parishField]: In(scope.parishIds.length ? scope.parishIds : ['00000000-0000-0000-0000-000000000000']) };
    if (fields.presbytery && scope.level === AccessLevel.PRESBYTERY && scope.presbyteryId) {
      return [byParish, { [fields.presbytery]: scope.presbyteryId, [parishField]: null as any }];
    }
    return byParish;
  }

  /**
   * SQL condition for query builders. `alias` is the entity alias.
   * Returns null when no restriction is needed.
   */
  sql(
    scope: AccessScope,
    alias: string,
    opts: { community?: boolean; presbytery?: boolean } = {},
  ): { clause: string; params: Record<string, any> } | null {
    if (scope.all) return null;
    if (scope.communityId && opts.community) {
      return { clause: `${alias}.communityId = :scopeCommunityId`, params: { scopeCommunityId: scope.communityId } };
    }
    const ids = scope.parishIds.length ? scope.parishIds : ['00000000-0000-0000-0000-000000000000'];
    if (opts.presbytery && scope.level === AccessLevel.PRESBYTERY && scope.presbyteryId) {
      return {
        clause: `(${alias}.parishId IN (:...scopeParishIds) OR (${alias}.parishId IS NULL AND ${alias}.presbyteryId = :scopePresbyteryId))`,
        params: { scopeParishIds: ids, scopePresbyteryId: scope.presbyteryId },
      };
    }
    return { clause: `${alias}.parishId IN (:...scopeParishIds)`, params: { scopeParishIds: ids } };
  }

  /**
   * Checks the hierarchy fields of a record someone wants to create or move,
   * and fills in parish/presbytery for users anchored to a single unit.
   */
  async prepareWrite<T extends ScopedRecord>(scope: AccessScope, data: T, what = 'record'): Promise<T> {
    if (!scope.all) {
      if (scope.communityId && data.communityId === undefined) data.communityId = scope.communityId;
      if (!data.parishId && scope.parishIds.length === 1) data.parishId = scope.parishIds[0];
    }
    if (data.parishId) {
      const parish = await this.parishRepo.findOne({ where: { id: data.parishId }, select: ['id', 'presbyteryId'] });
      if (!parish) throw new ForbiddenException('Unknown parish');
      data.presbyteryId = parish.presbyteryId;
    }
    if (data.communityId) {
      const community = await this.communityRepo.findOne({ where: { id: data.communityId }, select: ['id', 'parishId'] });
      if (!community) throw new ForbiddenException('Unknown community');
      if (data.parishId && community.parishId !== data.parishId) {
        throw new ForbiddenException('The community does not belong to that parish');
      }
    }
    this.assertCovers(scope, data, what);
    return data;
  }
}
