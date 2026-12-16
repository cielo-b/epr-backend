import { PeopleService } from '../users/people.service';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Presbytery } from '../entities/presbytery.entity';
import { Parish } from '../entities/parish.entity';
import { Community } from '../entities/community.entity';
import { Member, MemberStatus } from '../entities/member.entity';
import { CreatePresbyteryDto } from './dto/create-presbytery.dto';
import { UpdatePresbyteryDto } from './dto/update-presbytery.dto';
import { AccessScope } from '../common/access/access-scope.service';
import { ListQuery, countBy, list, mapRows, search } from '../common/dto/paging';

@Injectable()
export class PresbyteriesService {
  constructor(
    @InjectRepository(Presbytery) private presbyteryRepository: Repository<Presbytery>,
    @InjectRepository(Parish) private parishRepository: Repository<Parish>,
    @InjectRepository(Community) private communityRepository: Repository<Community>,
    @InjectRepository(Member) private memberRepository: Repository<Member>,
    private readonly people: PeopleService,
  ) {}

  private visible(scope: AccessScope, id: string) {
    return scope.all || scope.presbyteryId === id;
  }

  async create(dto: CreatePresbyteryDto): Promise<Presbytery> {
    if (await this.presbyteryRepository.findOne({ where: { name: dto.name } })) {
      throw new BadRequestException('A presbytery with this name already exists');
    }
    // Nobody can be placed in a presbytery that does not exist yet: choose its leader afterwards.
    delete dto.leaderId;
    return this.presbyteryRepository.save(this.presbyteryRepository.create(dto));
  }

  async findAll(scope: AccessScope, q: ListQuery = {}) {
    if (!scope.all && !scope.presbyteryId) return list(this.presbyteryRepository.createQueryBuilder('p').where('1 = 0'), q);
    const qb = this.presbyteryRepository
      .createQueryBuilder('p')
      .leftJoinAndSelect('p.parishes', 'parishes')
      .orderBy('p.name', 'ASC');
    if (!scope.all) qb.andWhere('p.id = :id', { id: scope.presbyteryId });
    search(qb, q.q, ['p.name', 'p.location', 'p.region', 'p.leaderName']);
    // Live totals for the rows returned (the stored columns are not kept up to date).
    return mapRows(await list(qb, q), async (rows) => {
      const parishIds = rows.flatMap((p) => (p.parishes ?? []).map((x) => x.id));
      const members = await countBy(this.memberRepository, 'parishId', parishIds, { sql: 'x.status = :st', params: { st: 'active' } });
      const communities = await countBy(this.communityRepository, 'parishId', parishIds);
      for (const p of rows) {
        const ids = (p.parishes ?? []).map((x) => x.id);
        p.totalParishes = ids.length;
        p.totalMembers = ids.reduce((n, id) => n + (members[id] ?? 0), 0);
        p.totalCommunities = ids.reduce((n, id) => n + (communities[id] ?? 0), 0);
      }
    });
  }

  async findOne(id: string, scope: AccessScope): Promise<Presbytery> {
    const presbytery = this.visible(scope, id)
      ? await this.presbyteryRepository.findOne({ where: { id }, relations: ['parishes'] })
      : null;
    if (!presbytery) throw new NotFoundException(`Presbytery with ID ${id} not found`);
    return presbytery;
  }

  async update(id: string, dto: UpdatePresbyteryDto, scope: AccessScope): Promise<Presbytery> {
    const presbytery = await this.findOne(id, scope);
    await this.people.applyLeader(dto, 'leaderId', { name: 'leaderName', email: 'leaderEmail', phone: 'leaderPhone' }, id, scope);
    Object.assign(presbytery, dto);
    return this.presbyteryRepository.save(presbytery);
  }

  async remove(id: string, scope: AccessScope): Promise<void> {
    const presbytery = await this.findOne(id, scope);
    if (await this.parishRepository.count({ where: { presbyteryId: id } })) {
      throw new BadRequestException('Move or delete this presbytery’s parishes first');
    }
    await this.presbyteryRepository.remove(presbytery);
  }

  /** Live counts from the registers (not the stored counters). */
  private async counts(id: string) {
    const parishes = await this.parishRepository.find({ where: { presbyteryId: id }, order: { name: 'ASC' } });
    const ids = parishes.map((p) => p.id);
    if (!ids.length) return { parishes, communities: 0, members: 0, perParish: [] as any[] };
    const memberRows = await this.memberRepository
      .createQueryBuilder('m')
      .select('m.parishId', 'parishId')
      .addSelect('COUNT(*)', 'count')
      .where('m.parishId IN (:...ids)', { ids })
      .andWhere('m.status = :status', { status: MemberStatus.ACTIVE })
      .groupBy('m.parishId')
      .getRawMany();
    const communityRows = await this.communityRepository
      .createQueryBuilder('c')
      .select('c.parishId', 'parishId')
      .addSelect('COUNT(*)', 'count')
      .where('c.parishId IN (:...ids)', { ids })
      .groupBy('c.parishId')
      .getRawMany();
    const by = (rows: any[]): Record<string, number> => Object.fromEntries(rows.map((r) => [r.parishId, Number(r.count)]));
    const members = by(memberRows);
    const communities = by(communityRows);
    return {
      parishes,
      members: Object.values(members).reduce((a, b) => a + b, 0),
      communities: Object.values(communities).reduce((a, b) => a + b, 0),
      perParish: parishes.map((p) => ({
        id: p.id,
        name: p.name,
        totalMembers: members[p.id] ?? 0,
        totalCommunities: communities[p.id] ?? 0,
      })),
    };
  }

  async getStatistics(id: string, scope: AccessScope) {
    const presbytery = await this.findOne(id, scope);
    const c = await this.counts(id);
    return {
      id: presbytery.id,
      name: presbytery.name,
      totalParishes: c.parishes.length,
      totalCommunities: c.communities,
      totalMembers: c.members,
      parishes: c.perParish,
    };
  }

  async updateStatistics(id: string, scope: AccessScope): Promise<Presbytery> {
    const presbytery = await this.findOne(id, scope);
    const c = await this.counts(id);
    presbytery.totalParishes = c.parishes.length;
    presbytery.totalCommunities = c.communities;
    presbytery.totalMembers = c.members;
    return this.presbyteryRepository.save(presbytery);
  }
}
