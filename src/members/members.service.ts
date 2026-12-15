import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { Member, MemberStatus } from '../entities/member.entity';
import { Parish } from '../entities/parish.entity';
import { CreateMemberDto } from './dto/create-member.dto';
import { UpdateMemberDto } from './dto/update-member.dto';
import { AccessScope, AccessScopeService } from '../common/access/access-scope.service';
import { paging } from '../common/dto/paging';

export interface MemberFilters {
  parishId?: string;
  communityId?: string;
  status?: MemberStatus;
  limit?: string;
  offset?: string;
}

@Injectable()
export class MembersService {
  constructor(
    @InjectRepository(Member) private memberRepository: Repository<Member>,
    @InjectRepository(Parish) private parishRepository: Repository<Parish>,
    private readonly scopeService: AccessScopeService,
  ) {}

  private query(scope: AccessScope): SelectQueryBuilder<Member> {
    const qb = this.memberRepository
      .createQueryBuilder('member')
      .leftJoinAndSelect('member.parish', 'parish')
      .leftJoinAndSelect('member.community', 'community');
    const s = this.scopeService.sql(scope, 'member', { community: true });
    if (s) qb.andWhere(s.clause, s.params);
    return qb;
  }

  /** PARISHCODE-000123, unique across the church. */
  private async generateMembershipNumber(parishId: string): Promise<string> {
    const parish = await this.parishRepository.findOne({ where: { id: parishId }, select: ['id', 'code'] });
    const prefix = (parish?.code || 'EPR').toUpperCase();
    let n = (await this.memberRepository.count({ where: { parishId } })) + 1;
    for (;;) {
      const candidate = `${prefix}-${String(n).padStart(6, '0')}`;
      if (!(await this.memberRepository.findOne({ where: { membershipNumber: candidate }, select: ['id'] }))) return candidate;
      n++;
    }
  }

  async create(dto: CreateMemberDto, scope: AccessScope): Promise<Member> {
    await this.scopeService.prepareWrite(scope, dto, 'parish');
    if (!dto.parishId) throw new BadRequestException('parishId is required');

    if (dto.membershipNumber) {
      if (await this.memberRepository.findOne({ where: { membershipNumber: dto.membershipNumber } })) {
        throw new BadRequestException('Membership number already exists');
      }
    } else {
      dto.membershipNumber = await this.generateMembershipNumber(dto.parishId);
    }
    if (dto.consentGiven && !dto.consentDate) dto.consentDate = new Date().toISOString().slice(0, 10);
    const { presbyteryId: _ignored, ...data } = dto as CreateMemberDto & { presbyteryId?: string };
    return this.memberRepository.save(this.memberRepository.create(data));
  }

  async findAll(scope: AccessScope, filters: MemberFilters = {}): Promise<Member[]> {
    const qb = this.query(scope).orderBy('member.lastName', 'ASC').addOrderBy('member.firstName', 'ASC');
    if (filters.parishId) qb.andWhere('member.parishId = :parishId', { parishId: filters.parishId });
    if (filters.communityId) qb.andWhere('member.communityId = :communityId', { communityId: filters.communityId });
    if (filters.status) qb.andWhere('member.status = :status', { status: filters.status });
    const { take, skip } = paging(filters.limit, filters.offset);
    return qb.take(take).skip(skip).getMany();
  }

  async findOne(id: string, scope: AccessScope): Promise<Member> {
    const member = await this.query(scope).andWhere('member.id = :id', { id }).getOne();
    if (!member) throw new NotFoundException(`Member with ID ${id} not found`);
    return member;
  }

  async findByMembershipNumber(membershipNumber: string, scope: AccessScope): Promise<Member> {
    const member = await this.query(scope).andWhere('member.membershipNumber = :n', { n: membershipNumber }).getOne();
    if (!member) throw new NotFoundException(`Member with membership number ${membershipNumber} not found`);
    return member;
  }

  async update(id: string, dto: UpdateMemberDto, scope: AccessScope): Promise<Member> {
    const member = await this.findOne(id, scope);
    if (dto.parishId && dto.parishId !== member.parishId) {
      throw new BadRequestException('Use the transfer action to move a member to another parish');
    }
    if (dto.communityId !== undefined && dto.communityId !== member.communityId) {
      await this.scopeService.prepareWrite(scope, { parishId: member.parishId, communityId: dto.communityId }, 'community');
    }
    if (dto.membershipNumber && dto.membershipNumber !== member.membershipNumber) {
      if (await this.memberRepository.findOne({ where: { membershipNumber: dto.membershipNumber } })) {
        throw new BadRequestException('Membership number already exists');
      }
    }
    delete (member as any).parish;
    delete (member as any).community;
    Object.assign(member, dto);
    return this.memberRepository.save(member);
  }

  async remove(id: string, scope: AccessScope): Promise<void> {
    const member = await this.findOne(id, scope);
    await this.memberRepository.remove(member);
  }

  /**
   * Moves a member to another parish (anywhere in EPR, as with a letter of
   * transfer). The sending parish must be in the caller's scope; community-level
   * users cannot transfer.
   */
  async transferMember(id: string, newParishId: string, newCommunityId: string | undefined, scope: AccessScope) {
    if (scope.communityId) throw new ForbiddenException('Transfers are done by the parish');
    const member = await this.findOne(id, scope);
    if (newParishId === member.parishId) throw new BadRequestException('The member is already in this parish');
    await this.scopeService.prepareWrite({ all: true, level: scope.level, parishIds: [] }, {
      parishId: newParishId,
      communityId: newCommunityId,
    });
    member.transferredFrom = member.parishId;
    member.transferredTo = newParishId;
    member.transferDate = new Date();
    member.parishId = newParishId;
    member.communityId = newCommunityId || null;
    member.status = MemberStatus.ACTIVE;
    delete (member as any).parish;
    delete (member as any).community;
    return this.memberRepository.save(member);
  }

  async markAsDeceased(id: string, deceasedDate: Date, scope: AccessScope): Promise<Member> {
    const member = await this.findOne(id, scope);
    member.status = MemberStatus.DECEASED;
    member.deceasedDate = deceasedDate;
    member.isActive = false;
    delete (member as any).parish;
    delete (member as any).community;
    return this.memberRepository.save(member);
  }

  async search(q: string, scope: AccessScope): Promise<Member[]> {
    return this.query(scope)
      .andWhere(
        '(member.firstName ILIKE :q OR member.lastName ILIKE :q OR member.membershipNumber ILIKE :q OR member.phone ILIKE :q OR member.email ILIKE :q)',
        { q: `%${q ?? ''}%` },
      )
      .orderBy('member.lastName', 'ASC')
      .addOrderBy('member.firstName', 'ASC')
      .take(100)
      .getMany();
  }

  /** Counts computed in the database, not by loading every member. */
  async getStatisticsByParish(parishId: string, scope: AccessScope) {
    this.scopeService.assertCovers(scope, { parishId, communityId: scope.communityId }, 'parish');
    const base = () => {
      const qb = this.memberRepository.createQueryBuilder('m').where('m.parishId = :parishId', { parishId });
      if (scope.communityId) qb.andWhere('m.communityId = :cid', { cid: scope.communityId });
      return qb;
    };
    const [total, active, baptized, confirmed, married, gender, marital] = await Promise.all([
      base().getCount(),
      base().andWhere('m.status = :s', { s: MemberStatus.ACTIVE }).getCount(),
      base().andWhere('m.baptismDate IS NOT NULL').getCount(),
      base().andWhere('m.confirmationDate IS NOT NULL').getCount(),
      base().andWhere('m.marriageDate IS NOT NULL').getCount(),
      base().select('m.gender', 'k').addSelect('COUNT(*)', 'n').groupBy('m.gender').getRawMany(),
      base().select('m.maritalStatus', 'k').addSelect('COUNT(*)', 'n').groupBy('m.maritalStatus').getRawMany(),
    ]);
    const tally = (rows: any[], keys: string[]) =>
      Object.fromEntries(keys.map((k) => [k, Number(rows.find((r) => r.k === k)?.n ?? 0)]));
    return {
      total,
      active,
      baptized,
      confirmed,
      married,
      byGender: tally(gender, ['male', 'female']),
      byMaritalStatus: tally(marital, ['single', 'married', 'widowed', 'divorced']),
    };
  }
}
