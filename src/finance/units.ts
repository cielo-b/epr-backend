import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { AccessScope } from '../common/access/access-scope.service';
import { AccessLevel } from '../common/access/access-policy';

/** A unit that keeps its own money: a parish, a presbytery office or the Synod office. */
export type Unit = { parishId: string | null; presbyteryId: string | null };

export const unitKey = (u: Unit) => (u.parishId ? `parish:${u.parishId}` : u.presbyteryId ? `presbytery:${u.presbyteryId}` : 'synod');

/** SQL matching rows of exactly this unit (not those beneath it). */
export function unitSql(alias: string, u: Unit) {
  if (u.parishId) return { clause: `"${alias}"."parishId" = :uParish`, params: { uParish: u.parishId } };
  if (u.presbyteryId) return { clause: `"${alias}"."parishId" IS NULL AND "${alias}"."presbyteryId" = :uPres`, params: { uPres: u.presbyteryId } };
  return { clause: `"${alias}"."parishId" IS NULL AND "${alias}"."presbyteryId" IS NULL`, params: {} };
}

/** Whether someone may see or keep this unit's books. */
export function coversUnit(scope: AccessScope, u: Unit) {
  if (scope.all) return true;
  if (u.parishId) return !scope.communityId && scope.parishIds.includes(u.parishId);
  if (u.presbyteryId) return scope.level === AccessLevel.PRESBYTERY && scope.presbyteryId === u.presbyteryId;
  return false;
}

export function assertUnit(scope: AccessScope, u: Unit) {
  if (!coversUnit(scope, u)) throw new ForbiddenException('This record is outside your part of the church');
}

export function periodOf(year: number, month?: number) {
  if (!Number.isInteger(year) || year < 2000 || year > 2100) throw new BadRequestException('Choose a valid period');
  if (month !== undefined && (!Number.isInteger(month) || month < 1 || month > 12)) throw new BadRequestException('Choose a valid period');
  const from = month ? `${year}-${String(month).padStart(2, '0')}-01` : `${year}-01-01`;
  const end = month ? new Date(Date.UTC(year, month, 0)) : new Date(Date.UTC(year, 11, 31));
  return { from, to: end.toISOString().slice(0, 10) };
}
