import { PeopleService } from '../users/people.service';
import { nextCode } from '../common/codes';
import { Parish } from '../entities/parish.entity';
import { LocalChurch } from '../entities/local-church.entity';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Community } from '../entities/community.entity';
import { Member, MemberStatus } from '../entities/member.entity';
import { CreateCommunityDto } from './dto/create-community.dto';
import { UpdateCommunityDto } from './dto/update-community.dto';
import { AccessScope, AccessScopeService } from '../common/access/access-scope.service';
import { ListQuery, countBy, list, mapRows, search } from '../common/dto/paging';

const NONE = '00000000-0000-0000-0000-000000000000';

@Injectable()
export class CommunitiesService {
  constructor(
    @InjectRepository(Community) private communityRepository: Repository<Community>,
    @InjectRepository(Member) private memberRepository: Repository<Member>,
    @InjectRepository(Parish) private parishRepository: Repository<Parish>,
    @InjectRepository(LocalChurch) private localChurchRepository: Repository<LocalChurch>,
    private readonly scopeService: AccessScopeService,
    private readonly people: PeopleService,
  ) {}

  private covers(scope: AccessScope, c: Pick<Community, 'id' | 'parishId'>) {
    return this.scopeService.covers(scope, { parishId: c.parishId, communityId: c.id });
  }

  private scoped(alias = 'community') {
    return this.communityRepository
      .createQueryBuilder(alias)
      .leftJoinAndSelect(`${alias}.parish`, 'parish')
      .leftJoinAndSelect('parish.presbytery', 'presbytery');
  }

  private applyScope(qb: ReturnType<CommunitiesService['scoped']>, scope: AccessScope) {
    if (scope.all) return qb;
    if (scope.communityId) return qb.andWhere('community.id = :cid', { cid: scope.communityId });
    return qb.andWhere('community.parishId IN (:...pids)', { pids: scope.parishIds.length ? scope.parishIds : [NONE] });
  }

  async create(dto: CreateCommunityDto, scope: AccessScope): Promise<Community> {
    // Communities are created by parish level and above.
    if (scope.communityId) throw new NotFoundException('Parish not found');
    this.scopeService.assertCovers(scope, { parishId: dto.parishId }, 'parish');
    if (dto.code && (await this.communityRepository.findOne({ where: { code: dto.code } }))) {
      throw new BadRequestException('Community code already exists');
    }
    if (!dto.code) {
      // Made from the parish code: KIG001-C01, KIG001-C02…
      const parish = await this.parishRepository.findOne({ where: { id: dto.parishId }, select: ['id', 'code'] });
      if (!parish) throw new BadRequestException('Unknown parish');
      dto.code = await nextCode(this.communityRepository, 'code', `${parish.code}-C`, 2);
    }
    await this.checkLocalChurch(dto.localChurchId, dto.parishId);
    await this.applyLeaders(dto, dto.parishId, scope);
    return this.communityRepository.save(this.communityRepository.create(dto));
  }

  private async applyLeaders(dto: Partial<CreateCommunityDto>, parishId: string, scope: AccessScope) {
    if (!dto.leaderId && !dto.assistantLeaderId) return;
    const parish = await this.parishRepository.findOne({ where: { id: parishId }, select: ['id', 'presbyteryId'] });
    if (!parish) throw new BadRequestException('Unknown parish');
    await this.people.applyLeader(dto, 'leaderId', { name: 'leaderName', email: 'leaderEmail', phone: 'leaderPhone' }, parish.presbyteryId, scope);
    await this.people.applyLeader(dto, 'assistantLeaderId', { name: 'assistantLeaderName' }, parish.presbyteryId, scope);
  }

  /** A community's local church must be one of its own parish. */
  private async checkLocalChurch(localChurchId: string | null | undefined, parishId: string) {
    if (!localChurchId) return;
    const lc = await this.localChurchRepository.findOne({ where: { id: localChurchId }, select: ['id', 'parishId'] });
    if (!lc || lc.parishId !== parishId) throw new BadRequestException('The local church must belong to the same parish');
  }

  async findAll(scope: AccessScope, filters: { parishId?: string; presbyteryId?: string; localChurchId?: string } = {}, q: ListQuery = {}) {
    const qb = this.applyScope(this.scoped(), scope).orderBy('community.name', 'ASC');
    if (filters.localChurchId) qb.andWhere('community.localChurchId = :lc', { lc: filters.localChurchId });
    if (filters.parishId) qb.andWhere('community.parishId = :parishId', { parishId: filters.parishId });
    if (filters.presbyteryId) qb.andWhere('parish.presbyteryId = :presbyteryId', { presbyteryId: filters.presbyteryId });
    search(qb, q.q, ['community.name', 'community.code', 'community.sector', 'community.cell', 'community.village', 'community.leaderName']);
    return mapRows(await list(qb, q), async (rows) => {
      const members = await countBy(this.memberRepository, 'communityId', rows.map((r) => r.id), { sql: 'x.status = :st', params: { st: 'active' } });
      for (const r of rows) r.totalMembers = members[r.id] ?? 0;
    });
  }

  async findOne(id: string, scope: AccessScope): Promise<Community> {
    const community = await this.communityRepository.findOne({ where: { id }, relations: ['parish', 'parish.presbytery'] });
    if (!community || !this.covers(scope, community)) throw new NotFoundException(`Community with ID ${id} not found`);
    return community;
  }

  async findByCode(code: string, scope: AccessScope): Promise<Community> {
    const community = await this.communityRepository.findOne({ where: { code }, relations: ['parish', 'parish.presbytery'] });
    if (!community || !this.covers(scope, community)) throw new NotFoundException(`Community with code ${code} not found`);
    return community;
  }

  async update(id: string, dto: UpdateCommunityDto, scope: AccessScope): Promise<Community> {
    const community = await this.findOne(id, scope);
    if (dto.parishId && dto.parishId !== community.parishId) {
      if (scope.communityId) throw new NotFoundException('Parish not found');
      this.scopeService.assertCovers(scope, { parishId: dto.parishId }, 'parish');
    }
    const parishId = dto.parishId ?? community.parishId;
    // Moving to another parish leaves the old parish's local church behind.
    if (dto.parishId && dto.parishId !== community.parishId && dto.localChurchId === undefined) dto.localChurchId = null;
    await this.checkLocalChurch(dto.localChurchId !== undefined ? dto.localChurchId : community.localChurchId, parishId);
    await this.applyLeaders(dto, parishId, scope);
    delete (community as any).parish;
    Object.assign(community, dto);
    return this.communityRepository.save(community);
  }

  async remove(id: string, scope: AccessScope): Promise<void> {
    const community = await this.findOne(id, scope);
    if (await this.memberRepository.count({ where: { communityId: id } })) {
      throw new BadRequestException('This community still has members; move them first');
    }
    await this.communityRepository.remove(community);
  }

  async getStatistics(id: string, scope: AccessScope) {
    const community = await this.findOne(id, scope);
    const totalMembers = await this.memberRepository.count({ where: { communityId: id, status: MemberStatus.ACTIVE } });
    return {
      id: community.id,
      name: community.name,
      code: community.code,
      parish: community.parish ? { id: community.parish.id, name: community.parish.name } : null,
      presbytery: community.parish?.presbytery
        ? { id: community.parish.presbytery.id, name: community.parish.presbytery.name }
        : null,
      totalMembers,
      leader: { name: community.leaderName, phone: community.leaderPhone, email: community.leaderEmail },
      assistant: { name: community.assistantLeaderName },
      meetingSchedule: community.meetingSchedule,
    };
  }

  async updateStatistics(id: string, scope: AccessScope): Promise<Community> {
    await this.findOne(id, scope);
    const totalMembers = await this.memberRepository.count({ where: { communityId: id, status: MemberStatus.ACTIVE } });
    await this.communityRepository.update(id, { totalMembers });
    return this.findOne(id, scope);
  }

  async search(query: string, scope: AccessScope): Promise<Community[]> {
    const qb = this.scoped()
      .where('(community.name ILIKE :q OR community.code ILIKE :q OR community.location ILIKE :q)', { q: `%${query ?? ''}%` })
      .orderBy('community.name', 'ASC')
      .take(50);
    return this.applyScope(qb, scope).getMany();
  }
}
