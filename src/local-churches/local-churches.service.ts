import { PeopleService } from '../users/people.service';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { LocalChurch } from '../entities/local-church.entity';
import { Parish } from '../entities/parish.entity';
import { Community } from '../entities/community.entity';
import { AccessScope, AccessScopeService } from '../common/access/access-scope.service';
import { ListQuery, countBy, list, mapRows, search } from '../common/dto/paging';
import { nextCode } from '../common/codes';
import { CreateLocalChurchDto, UpdateLocalChurchDto } from './dto/local-church.dto';

const NONE = '00000000-0000-0000-0000-000000000000';

@Injectable()
export class LocalChurchesService {
  constructor(
    @InjectRepository(LocalChurch) private readonly repo: Repository<LocalChurch>,
    @InjectRepository(Parish) private readonly parishes: Repository<Parish>,
    @InjectRepository(Community) private readonly communities: Repository<Community>,
    private readonly scopes: AccessScopeService,
    private readonly people: PeopleService,
  ) {}

  async create(dto: CreateLocalChurchDto, scope: AccessScope) {
    if (scope.communityId) throw new NotFoundException('Parish not found');
    this.scopes.assertCovers(scope, { parishId: dto.parishId }, 'parish');
    const parish = await this.parishes.findOne({ where: { id: dto.parishId }, select: ['id', 'code', 'presbyteryId'] });
    if (!parish) throw new BadRequestException('Unknown parish');
    await this.people.applyLeader(dto, 'leaderId', { name: 'leaderName', phone: 'leaderPhone' }, parish.presbyteryId, scope);
    const code = await nextCode(this.repo, 'code', `${parish.code}-L`, 2);
    return this.repo.save(this.repo.create({ ...dto, code }));
  }

  async findAll(scope: AccessScope, filters: { parishId?: string; presbyteryId?: string }, q: ListQuery) {
    const qb = this.repo.createQueryBuilder('lc').leftJoinAndSelect('lc.parish', 'parish').orderBy('parish.name').addOrderBy('lc.name');
    if (!scope.all) qb.andWhere('lc.parishId IN (:...pids)', { pids: scope.parishIds.length ? scope.parishIds : [NONE] });
    if (filters.parishId) qb.andWhere('lc.parishId = :parishId', { parishId: filters.parishId });
    if (filters.presbyteryId) qb.andWhere('parish.presbyteryId = :presbyteryId', { presbyteryId: filters.presbyteryId });
    search(qb, q.q, ['lc.name', 'lc.code', 'lc.sector', 'lc.cell', 'lc.village', 'lc.leaderName']);
    return mapRows(await list(qb, q), async (rows) => {
      const counts = await countBy(this.communities, 'localChurchId', rows.map((r) => r.id));
      for (const r of rows) r.totalCommunities = counts[r.id] ?? 0;
    });
  }

  async findOne(id: string, scope: AccessScope) {
    const lc = await this.repo.findOne({ where: { id }, relations: ['parish'] });
    if (!lc || !this.scopes.covers(scope, { parishId: lc.parishId })) throw new NotFoundException('Local church not found');
    return lc;
  }

  async update(id: string, dto: UpdateLocalChurchDto, scope: AccessScope) {
    const lc = await this.findOne(id, scope);
    if (dto.parishId && dto.parishId !== lc.parishId) {
      this.scopes.assertCovers(scope, { parishId: dto.parishId }, 'parish');
      if (await this.communities.count({ where: { localChurchId: id } })) {
        throw new BadRequestException('Move this local church’s communities before moving it to another parish');
      }
    }
    if (dto.leaderId) {
      const parish = await this.parishes.findOne({ where: { id: dto.parishId ?? lc.parishId }, select: ['id', 'presbyteryId'] });
      await this.people.applyLeader(dto, 'leaderId', { name: 'leaderName', phone: 'leaderPhone' }, parish!.presbyteryId, scope);
    }
    delete (lc as any).parish;
    Object.assign(lc, dto);
    return this.repo.save(lc);
  }

  async remove(id: string, scope: AccessScope) {
    const lc = await this.findOne(id, scope);
    if (await this.communities.count({ where: { localChurchId: id } })) {
      throw new BadRequestException('This local church still has communities; attach them elsewhere first');
    }
    await this.repo.remove(lc);
  }
}
