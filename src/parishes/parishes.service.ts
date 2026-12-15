import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Parish } from '../entities/parish.entity';
import { Presbytery } from '../entities/presbytery.entity';
import { Community } from '../entities/community.entity';
import { Member, MemberStatus } from '../entities/member.entity';
import { Sacrament, SacramentType } from '../entities/sacrament.entity';
import { CreateParishDto } from './dto/create-parish.dto';
import { UpdateParishDto } from './dto/update-parish.dto';
import { AccessScope, AccessScopeService } from '../common/access/access-scope.service';
import { AccessLevel } from '../common/access/access-policy';
import { ListQuery, countBy, list, mapRows, search } from '../common/dto/paging';

@Injectable()
export class ParishesService {
  constructor(
    @InjectRepository(Parish) private parishRepository: Repository<Parish>,
    @InjectRepository(Presbytery) private presbyteryRepository: Repository<Presbytery>,
    @InjectRepository(Community) private communityRepository: Repository<Community>,
    @InjectRepository(Member) private memberRepository: Repository<Member>,
    @InjectRepository(Sacrament) private sacramentRepository: Repository<Sacrament>,
    private readonly scopeService: AccessScopeService,
  ) {}

  /** Parishes are visible to everyone above or inside them. */
  private covers(scope: AccessScope, parish: Pick<Parish, 'id' | 'presbyteryId'>) {
    return scope.all || scope.parishIds.includes(parish.id);
  }

  private async assertPresbyteryWritable(scope: AccessScope, presbyteryId: string) {
    if (!(await this.presbyteryRepository.findOne({ where: { id: presbyteryId } }))) {
      throw new BadRequestException('Unknown presbytery');
    }
    if (!scope.all && !(scope.level === AccessLevel.PRESBYTERY && scope.presbyteryId === presbyteryId)) {
      throw new NotFoundException('Presbytery not found');
    }
  }

  private async generateCode(name: string): Promise<string> {
    const prefix = name.split(/\s+/).map((w) => w.charAt(0).toUpperCase()).join('').substring(0, 3) || 'PAR';
    for (let n = (await this.parishRepository.count()) + 1; ; n++) {
      const code = `${prefix}${String(n).padStart(3, '0')}`;
      if (!(await this.parishRepository.findOne({ where: { code } }))) return code;
    }
  }

  async create(dto: CreateParishDto, scope: AccessScope): Promise<Parish> {
    await this.assertPresbyteryWritable(scope, dto.presbyteryId);
    if (dto.code && (await this.parishRepository.findOne({ where: { code: dto.code } }))) {
      throw new BadRequestException('Parish code already exists');
    }
    if (!dto.code) dto.code = await this.generateCode(dto.name);
    return this.parishRepository.save(this.parishRepository.create(dto));
  }

  async findAll(scope: AccessScope, presbyteryId?: string, q: ListQuery = {}) {
    const where: any = this.scopeService.where(scope, { parish: 'id' }) ?? {};
    if (presbyteryId) where.presbyteryId = presbyteryId;
    const qb = this.parishRepository
      .createQueryBuilder('parish')
      .leftJoinAndSelect('parish.presbytery', 'presbytery')
      .leftJoinAndSelect('parish.communities', 'communities')
      .where(where)
      .orderBy('parish.name', 'ASC');
    search(qb, q.q, ['parish.name', 'parish.code', 'parish.district', 'parish.sector', 'parish.pastorName']);
    return mapRows(await list(qb, q), async (rows) => {
      const members = await countBy(this.memberRepository, 'parishId', rows.map((r) => r.id), { sql: 'x.status = :st', params: { st: 'active' } });
      for (const r of rows) {
        r.totalMembers = members[r.id] ?? 0;
        r.totalCommunities = r.communities?.length ?? 0;
      }
    });
  }

  async findOne(id: string, scope: AccessScope): Promise<Parish> {
    const parish = await this.parishRepository.findOne({ where: { id }, relations: ['presbytery', 'communities'] });
    if (!parish || !this.covers(scope, parish)) throw new NotFoundException(`Parish with ID ${id} not found`);
    return parish;
  }

  async findByCode(code: string, scope: AccessScope): Promise<Parish> {
    const parish = await this.parishRepository.findOne({ where: { code }, relations: ['presbytery', 'communities'] });
    if (!parish || !this.covers(scope, parish)) throw new NotFoundException(`Parish with code ${code} not found`);
    return parish;
  }

  async update(id: string, dto: UpdateParishDto, scope: AccessScope): Promise<Parish> {
    const parish = await this.findOne(id, scope);
    if (dto.presbyteryId && dto.presbyteryId !== parish.presbyteryId) {
      // Moving a parish to another presbytery is a Synod decision.
      if (!scope.all) throw new NotFoundException('Presbytery not found');
      await this.assertPresbyteryWritable(scope, dto.presbyteryId);
    }
    delete (parish as any).presbytery;
    delete (parish as any).communities;
    Object.assign(parish, dto);
    return this.parishRepository.save(parish);
  }

  async remove(id: string, scope: AccessScope): Promise<void> {
    const parish = await this.findOne(id, scope);
    if (await this.memberRepository.count({ where: { parishId: id } })) {
      throw new BadRequestException('This parish still has members; transfer them first');
    }
    if (await this.communityRepository.count({ where: { parishId: id } })) {
      throw new BadRequestException('This parish still has communities; move or delete them first');
    }
    await this.parishRepository.remove(parish);
  }

  /** Live counts from the registers. */
  private async counts(id: string) {
    const [members, communities, sacraments] = await Promise.all([
      this.memberRepository.count({ where: { parishId: id, status: MemberStatus.ACTIVE } }),
      this.communityRepository.find({ where: { parishId: id }, order: { name: 'ASC' } }),
      this.sacramentRepository
        .createQueryBuilder('s')
        .select('s.type', 'type')
        .addSelect('COUNT(*)', 'count')
        .where('s.parishId = :id', { id })
        .groupBy('s.type')
        .getRawMany(),
    ]);
    const perCommunity = await this.memberRepository
      .createQueryBuilder('m')
      .select('m.communityId', 'communityId')
      .addSelect('COUNT(*)', 'count')
      .where('m.parishId = :id', { id })
      .andWhere('m.status = :status', { status: MemberStatus.ACTIVE })
      .groupBy('m.communityId')
      .getRawMany();
    const byCommunity = Object.fromEntries(perCommunity.map((r) => [r.communityId, Number(r.count)]));
    const bySacrament = Object.fromEntries(sacraments.map((r) => [r.type, Number(r.count)]));
    return {
      members,
      communities,
      byCommunity,
      baptisms: bySacrament[SacramentType.BAPTISM] ?? 0,
      confirmations: bySacrament[SacramentType.CONFIRMATION] ?? 0,
      marriages: bySacrament[SacramentType.MARRIAGE] ?? 0,
    };
  }

  async getStatistics(id: string, scope: AccessScope) {
    const parish = await this.findOne(id, scope);
    const c = await this.counts(id);
    return {
      id: parish.id,
      name: parish.name,
      code: parish.code,
      presbytery: parish.presbytery ? { id: parish.presbytery.id, name: parish.presbytery.name } : null,
      totalMembers: c.members,
      totalCommunities: c.communities.length,
      totalBaptisms: c.baptisms,
      totalConfirmations: c.confirmations,
      totalMarriages: c.marriages,
      communities: c.communities.map((cm) => ({ id: cm.id, name: cm.name, totalMembers: c.byCommunity[cm.id] ?? 0 })),
    };
  }

  async updateStatistics(id: string, scope: AccessScope): Promise<Parish> {
    await this.findOne(id, scope);
    const c = await this.counts(id);
    await this.parishRepository.update(id, {
      totalMembers: c.members,
      totalCommunities: c.communities.length,
      totalBaptisms: c.baptisms,
      totalConfirmations: c.confirmations,
      totalMarriages: c.marriages,
    });
    return this.findOne(id, scope);
  }

  async search(query: string, scope: AccessScope): Promise<Parish[]> {
    const qb = this.parishRepository
      .createQueryBuilder('parish')
      .leftJoinAndSelect('parish.presbytery', 'presbytery')
      .where('(parish.name ILIKE :q OR parish.code ILIKE :q OR parish.location ILIKE :q)', { q: `%${query ?? ''}%` })
      .orderBy('parish.name', 'ASC')
      .take(50);
    if (!scope.all) qb.andWhere('parish.id IN (:...ids)', { ids: scope.parishIds.length ? scope.parishIds : ['00000000-0000-0000-0000-000000000000'] });
    return qb.getMany();
  }
}
