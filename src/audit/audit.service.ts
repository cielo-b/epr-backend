import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLog } from '../entities/audit-log.entity';
import { AccessScope } from '../common/access/access-scope.service';
import { AccessLevel } from '../common/access/access-policy';
import { paging } from '../common/dto/paging';

const NONE = '00000000-0000-0000-0000-000000000000';
const SECRET = /pass(word)?|token|secret|key|otp|pin|authorization/i;

/** Copies a payload with secrets masked and long values cut, so the log never stores credentials. */
export function redact(value: any, depth = 0): any {
  if (value == null || depth > 4) return value;
  if (Array.isArray(value)) return value.slice(0, 50).map((v) => redact(v, depth + 1));
  if (typeof value === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) out[k] = SECRET.test(k) ? '[REDACTED]' : redact(v, depth + 1);
    return out;
  }
  if (typeof value === 'string' && value.length > 500) return `${value.slice(0, 500)}…`;
  return value;
}

export interface AuditEntry {
  action: string;
  module: string;
  description?: string;
  actorId?: string | null;
  actorName?: string | null;
  recordId?: string | null;
  payload?: any;
  parishId?: string | null;
  presbyteryId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  outcome?: 'success' | 'failure';
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(@InjectRepository(AuditLog) private readonly auditRepository: Repository<AuditLog>) {}

  /** Never throws: a failed audit write must not break the request, but is reported. */
  async log(entry: AuditEntry): Promise<void> {
    try {
      await this.auditRepository.insert({
        outcome: 'success',
        ...entry,
        payload: entry.payload === undefined ? undefined : redact(entry.payload),
        userAgent: entry.userAgent?.slice(0, 255),
      } as any);
    } catch (e) {
      this.logger.error(`Audit write failed for ${entry.module} ${entry.action}: ${(e as Error).message}`);
    }
  }

  async findAll(
    scope: AccessScope,
    f: { module?: string; action?: string; actorId?: string; recordId?: string; startDate?: string; endDate?: string; limit?: string; offset?: string } = {},
  ) {
    const qb = this.auditRepository
      .createQueryBuilder('log')
      .leftJoin('log.actor', 'actor')
      .addSelect(['actor.id', 'actor.firstName', 'actor.lastName', 'actor.email', 'actor.role']);
    if (!scope.all) {
      const ids = scope.parishIds.length ? scope.parishIds : [NONE];
      if (scope.level === AccessLevel.PRESBYTERY && scope.presbyteryId) {
        qb.andWhere('(log.parishId IN (:...ids) OR log.presbyteryId = :pid)', { ids, pid: scope.presbyteryId });
      } else {
        qb.andWhere('log.parishId IN (:...ids)', { ids });
      }
    }
    if (f.module) qb.andWhere('log.module = :module', { module: f.module });
    if (f.action) qb.andWhere('log.action = :action', { action: f.action });
    if (f.actorId) qb.andWhere('log.actorId = :actorId', { actorId: f.actorId });
    if (f.recordId) qb.andWhere('log.recordId = :recordId', { recordId: f.recordId });
    if (f.startDate) qb.andWhere('log.timestamp >= :startDate', { startDate: f.startDate });
    if (f.endDate) qb.andWhere('log.timestamp <= :endDate', { endDate: f.endDate });
    const { take, skip } = paging(f.limit ?? '100', f.offset);
    return qb.orderBy('log.timestamp', 'DESC').take(take).skip(skip).getMany();
  }
}
