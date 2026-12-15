import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { ChurchEvent, EventStatus } from '../entities/event.entity';
import { User } from '../entities/user.entity';
import { CreateEventDto, RecordAttendanceDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { AccessScope, AccessScopeService } from '../common/access/access-scope.service';
import { AccessLevel } from '../common/access/access-policy';
import { ListQuery, list, search } from '../common/dto/paging';

const NONE = '00000000-0000-0000-0000-000000000000';

interface EventFilters extends ListQuery {
  type?: string;
  status?: string;
  parishId?: string;
  presbyteryId?: string;
  communityId?: string;
  startDate?: Date;
  endDate?: Date;
  limit?: string;
  offset?: string;
}

@Injectable()
export class EventsService {
  constructor(
    @InjectRepository(ChurchEvent) private eventRepository: Repository<ChurchEvent>,
    private readonly scopeService: AccessScopeService,
  ) {}

  /**
   * Everyone sees church-wide events, events of their own presbytery, and
   * events of their parish(es); community events only within that community
   * (and to the levels above it).
   */
  private query(scope: AccessScope, f: EventFilters = {}): SelectQueryBuilder<ChurchEvent> {
    const qb = this.eventRepository
      .createQueryBuilder('event')
      .leftJoinAndSelect('event.parish', 'parish')
      .leftJoinAndSelect('event.presbytery', 'presbytery');
    if (!scope.all) {
      const parts = ['event.isGeneralSynod = true', '(event.parishId IS NULL AND event.presbyteryId IS NULL)'];
      const params: Record<string, any> = { evParishIds: scope.parishIds.length ? scope.parishIds : [NONE] };
      if (scope.presbyteryId) {
        parts.push('(event.parishId IS NULL AND event.presbyteryId = :evPresbyteryId)');
        params.evPresbyteryId = scope.presbyteryId;
      }
      if (scope.communityId) {
        parts.push('(event.parishId IN (:...evParishIds) AND (event.communityId IS NULL OR event.communityId = :evCommunityId))');
        params.evCommunityId = scope.communityId;
      } else {
        parts.push('event.parishId IN (:...evParishIds)');
      }
      qb.andWhere(`(${parts.join(' OR ')})`, params);
    }
    if (f.type) qb.andWhere('event.type = :type', { type: f.type.toLowerCase() });
    if (f.status) qb.andWhere('event.status = :status', { status: f.status.toLowerCase() });
    if (f.parishId) qb.andWhere('event.parishId = :parishId', { parishId: f.parishId });
    if (f.presbyteryId) qb.andWhere('event.presbyteryId = :presbyteryId', { presbyteryId: f.presbyteryId });
    if (f.communityId) qb.andWhere('event.communityId = :communityId', { communityId: f.communityId });
    if (f.startDate) qb.andWhere('event.startDate >= :startDate', { startDate: f.startDate });
    if (f.endDate) qb.andWhere('event.startDate <= :endDate', { endDate: f.endDate });
    return qb;
  }

  /** The unit an event belongs to must be one the caller manages. */
  private async placement(scope: AccessScope, dto: Partial<CreateEventDto>) {
    const data: any = { ...dto };
    const churchWide = !dto.parishId && !dto.presbyteryId && !dto.communityId;
    if (churchWide) {
      if (scope.all) {
        data.isGeneralSynod = true;
        return data;
      }
      // Default to the caller's own unit.
      if (scope.level === AccessLevel.PRESBYTERY) data.presbyteryId = scope.presbyteryId;
      else data.parishId = scope.parishIds[0];
      if (scope.communityId) data.communityId = scope.communityId;
    }
    if (data.parishId || data.communityId) {
      const placed = await this.scopeService.prepareWrite(scope, {
        parishId: data.parishId,
        communityId: data.communityId,
        presbyteryId: data.presbyteryId,
      });
      Object.assign(data, placed);
    } else if (!scope.all) {
      this.scopeService.assertCovers(scope, { presbyteryId: data.presbyteryId }, 'presbytery');
    }
    data.isGeneralSynod = false;
    return data;
  }

  async create(dto: CreateEventDto, user: User, scope: AccessScope): Promise<ChurchEvent> {
    const data = await this.placement(scope, dto);
    if (dto.endDate && new Date(dto.endDate) < new Date(dto.startDate)) throw new BadRequestException('The event ends before it starts');
    data.organizerId = user.id;
    data.organizerName ??= `${user.firstName} ${user.lastName}`;
    data.expectedAttendees = data.expectedAttendance;
    const saved = await this.eventRepository.save(this.eventRepository.create(data as Partial<ChurchEvent>));
    return this.findOne(saved.id, { all: true } as AccessScope);
  }

  async findAll(scope: AccessScope, filters: EventFilters = {}) {
    const qb = this.query(scope, filters).orderBy('event.startDate', 'ASC');
    search(qb, filters.q, ['event.title', 'event.location', 'event.venue', 'event.speakerName']);
    return list(qb, filters);
  }

  async findOne(id: string, scope: AccessScope): Promise<ChurchEvent> {
    const event = await this.query(scope).andWhere('event.id = :id', { id }).getOne();
    if (!event) throw new NotFoundException(`Event with ID ${id} not found`);
    return event;
  }

  /** Writes need the caller to manage the event's own unit, not just see it. */
  private async findWritable(id: string, scope: AccessScope) {
    const event = await this.findOne(id, scope);
    if (!scope.all) {
      if (event.isGeneralSynod || (!event.parishId && !event.presbyteryId)) throw new NotFoundException(`Event with ID ${id} not found`);
      this.scopeService.assertCovers(scope, event, 'event');
    }
    return event;
  }

  async update(id: string, dto: UpdateEventDto, scope: AccessScope): Promise<ChurchEvent> {
    const event = await this.findWritable(id, scope);
    const data: any = { ...dto };
    if (dto.parishId !== undefined || dto.presbyteryId !== undefined || dto.communityId !== undefined) {
      Object.assign(
        data,
        await this.placement(scope, {
          parishId: dto.parishId ?? event.parishId,
          presbyteryId: dto.presbyteryId ?? event.presbyteryId,
          communityId: dto.communityId ?? event.communityId,
        }),
      );
    }
    if (dto.expectedAttendance !== undefined) data.expectedAttendees = dto.expectedAttendance;
    await this.eventRepository.update(id, data);
    return this.findOne(id, scope);
  }

  async remove(id: string, scope: AccessScope): Promise<void> {
    const event = await this.findWritable(id, scope);
    await this.eventRepository.delete(event.id);
  }

  async getCalendar(scope: AccessScope, year: number, month: number, filters: { parishId?: string; presbyteryId?: string } = {}) {
    if (!(month >= 1 && month <= 12)) throw new BadRequestException('Invalid month');
    return this.query(scope, { ...filters, startDate: new Date(year, month - 1, 1), endDate: new Date(year, month, 0, 23, 59, 59) })
      .orderBy('event.startDate', 'ASC')
      .getMany();
  }

  async recordAttendance(id: string, dto: RecordAttendanceDto, scope: AccessScope): Promise<ChurchEvent> {
    await this.findWritable(id, scope);
    const data: any = { actualAttendance: dto.actualAttendance, actualAttendees: dto.actualAttendance };
    if (dto.notes) data.notes = dto.notes;
    await this.eventRepository.update(id, data);
    return this.findOne(id, scope);
  }

  async getUpcoming(scope: AccessScope, limit = 10): Promise<ChurchEvent[]> {
    return this.query(scope)
      .andWhere('event.startDate >= :now', { now: new Date() })
      .andWhere('event.status != :cancelled', { cancelled: EventStatus.CANCELLED })
      .orderBy('event.startDate', 'ASC')
      .take(Math.min(Math.max(Number(limit) || 10, 1), 100))
      .getMany();
  }

  async getStatistics(scope: AccessScope, filters: EventFilters = {}) {
    const total = await this.query(scope, filters).getCount();
    const sums = await this.query(scope, filters)
      .select('COALESCE(SUM(event.actualAttendance), 0)', 'attendees')
      .addSelect('COALESCE(SUM(event.budget), 0)', 'budget')
      .getRawOne();
    const byType = await this.query(scope, filters).select('event.type', 'type').addSelect('COUNT(*)', 'count').groupBy('event.type').getRawMany();
    const byStatus = await this.query(scope, filters).select('event.status', 'status').addSelect('COUNT(*)', 'count').groupBy('event.status').getRawMany();
    return { total, byType, byStatus, totalAttendees: Number(sums.attendees), totalBudget: Number(sums.budget) };
  }
}
