import { nextCode } from '../common/codes';
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { Clergy, ClergyRank, ClergyStatus } from '../entities/clergy.entity';
import { CreateClergyDto } from './dto/create-clergy.dto';
import { UpdateClergyDto } from './dto/update-clergy.dto';
import { TransferClergyDto } from './dto/transfer-clergy.dto';
import { AccessScope, AccessScopeService } from '../common/access/access-scope.service';
import { AccessLevel } from '../common/access/access-policy';
import { ListQuery, list, search } from '../common/dto/paging';

const DATE_FIELDS = ['dateOfBirth', 'ordinationDate', 'graduationDate', 'assignmentDate', 'retirementDate'] as const;

@Injectable()
export class ClergyService {
  constructor(
    @InjectRepository(Clergy) private readonly clergyRepository: Repository<Clergy>,
    private readonly scopeService: AccessScopeService,
  ) {}

  private query(scope: AccessScope): SelectQueryBuilder<Clergy> {
    const qb = this.clergyRepository
      .createQueryBuilder('clergy')
      .leftJoinAndSelect('clergy.parish', 'parish')
      .leftJoinAndSelect('clergy.presbytery', 'presbytery')
      .where('clergy.isActive = true');
    const s = this.scopeService.sql(scope, 'clergy', { presbytery: true });
    if (s) qb.andWhere(s.clause, s.params);
    return qb;
  }

  private toDates(dto: Partial<CreateClergyDto>) {
    const data: any = { ...dto };
    for (const f of DATE_FIELDS) if (data[f]) data[f] = new Date(data[f]);
    return data;
  }

  /** Placement (parish and/or presbytery) must be inside the caller's scope. */
  private async checkPlacement(scope: AccessScope, parishId?: string | null, presbyteryId?: string | null) {
    const record = { parishId: parishId ?? undefined, presbyteryId: presbyteryId ?? undefined };
    if (record.parishId) {
      await this.scopeService.prepareWrite(scope, record, 'parish');
      return record;
    }
    if (!record.presbyteryId && scope.level === AccessLevel.PRESBYTERY) record.presbyteryId = scope.presbyteryId;
    if (!scope.all) this.scopeService.assertCovers(scope, record, 'presbytery');
    return record;
  }

  async create(dto: CreateClergyDto, scope: AccessScope): Promise<Clergy> {
    const placement = await this.checkPlacement(scope, dto.parishId, dto.presbyteryId);
    if (dto.clergyNumber && (await this.clergyRepository.findOne({ where: { clergyNumber: dto.clergyNumber } }))) {
      throw new ConflictException('Clergy number already exists');
    }
    // EPR-CL-<year of ordination or of registration>-001
    dto.clergyNumber ||= await nextCode(
      this.clergyRepository,
      'clergyNumber',
      `EPR-CL-${(dto.ordinationDate ? new Date(dto.ordinationDate) : new Date()).getFullYear()}-`,
    );
    return this.clergyRepository.save(this.clergyRepository.create({ ...this.toDates(dto), ...placement }) as unknown as Clergy);
  }

  async findAll(
    scope: AccessScope,
    filters: { parishId?: string; presbyteryId?: string; rank?: ClergyRank; status?: ClergyStatus } & ListQuery = {},
  ) {
    const qb = this.query(scope).orderBy('clergy.lastName', 'ASC').addOrderBy('clergy.firstName', 'ASC');
    if (filters.parishId) qb.andWhere('clergy.parishId = :parishId', { parishId: filters.parishId });
    if (filters.presbyteryId) qb.andWhere('clergy.presbyteryId = :presbyteryId', { presbyteryId: filters.presbyteryId });
    if (filters.rank) qb.andWhere('clergy.rank = :rank', { rank: filters.rank });
    if (filters.status) qb.andWhere('clergy.status = :status', { status: filters.status });
    search(qb, filters.q, ["clergy.firstName || ' ' || clergy.lastName", 'clergy.lastName', 'clergy.clergyNumber', 'clergy.email', 'clergy.phone']);
    return list(qb, filters);
  }

  async findOne(id: string, scope: AccessScope): Promise<Clergy> {
    const clergy = await this.query(scope).andWhere('clergy.id = :id', { id }).getOne();
    if (!clergy) throw new NotFoundException(`Clergy with ID ${id} not found`);
    return clergy;
  }

  async findByClergyNumber(clergyNumber: string, scope: AccessScope): Promise<Clergy> {
    const clergy = await this.query(scope).andWhere('clergy.clergyNumber = :n', { n: clergyNumber }).getOne();
    if (!clergy) throw new NotFoundException(`Clergy with number ${clergyNumber} not found`);
    return clergy;
  }

  async update(id: string, dto: UpdateClergyDto, scope: AccessScope): Promise<Clergy> {
    const clergy = await this.findOne(id, scope);
    const data = this.toDates(dto);
    if (dto.parishId !== undefined || dto.presbyteryId !== undefined) {
      Object.assign(data, await this.checkPlacement(scope, dto.parishId ?? clergy.parishId, dto.presbyteryId ?? clergy.presbyteryId));
    }
    delete (clergy as any).parish;
    delete (clergy as any).presbytery;
    Object.assign(clergy, data);
    return this.clergyRepository.save(clergy);
  }

  async search(q: string, scope: AccessScope): Promise<Clergy[]> {
    return this.query(scope)
      .andWhere('(clergy.firstName ILIKE :q OR clergy.lastName ILIKE :q OR clergy.clergyNumber ILIKE :q OR clergy.email ILIKE :q)', {
        q: `%${q ?? ''}%`,
      })
      .take(20)
      .getMany();
  }

  async registerTransfer(id: string, dto: TransferClergyDto, scope: AccessScope): Promise<Clergy> {
    const clergy = await this.findOne(id, scope);
    const placement = await this.checkPlacement(scope, dto.newParishId, dto.newPresbyteryId);
    const history = clergy.previousAssignments || [];
    history.push({
      position: clergy.currentAssignment || 'Unknown',
      location: clergy.parish?.name || clergy.presbytery?.name || 'Unknown',
      startDate: (clergy.assignmentDate ? new Date(clergy.assignmentDate) : clergy.createdAt).toISOString(),
      endDate: new Date(dto.transferDate).toISOString(),
    });
    delete (clergy as any).parish;
    delete (clergy as any).presbytery;
    clergy.previousAssignments = history;
    clergy.parishId = placement.parishId ?? null;
    clergy.presbyteryId = placement.presbyteryId ?? null;
    clergy.currentAssignment = dto.newAssignment;
    clergy.assignmentDate = new Date(dto.transferDate);
    return this.clergyRepository.save(clergy);
  }

  async getStatistics(scope: AccessScope) {
    const total = await this.query(scope).getCount();
    const byRank = await this.query(scope)
      .select('clergy.rank', 'rank')
      .addSelect('COUNT(*)', 'count')
      .groupBy('clergy.rank')
      .getRawMany();
    const byStatus = await this.query(scope)
      .select('clergy.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .groupBy('clergy.status')
      .getRawMany();
    return { total, byRank, byStatus };
  }

  /** Soft delete: the record stays for history. */
  async remove(id: string, scope: AccessScope): Promise<void> {
    const clergy = await this.findOne(id, scope);
    await this.clergyRepository.update(clergy.id, { isActive: false });
  }
}
