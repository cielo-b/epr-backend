import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { Sacrament, SacramentType } from '../entities/sacrament.entity';
import { Member, MemberStatus } from '../entities/member.entity';
import { Clergy } from '../entities/clergy.entity';
import { CreateSacramentDto } from './dto/create-sacrament.dto';
import { UpdateSacramentDto } from './dto/update-sacrament.dto';
import { AccessScope, AccessScopeService } from '../common/access/access-scope.service';
import { paging } from '../common/dto/paging';
import { CertificateLang, renderCertificate } from './certificate';

/** Member fields that mirror a sacrament, kept in sync when it is recorded. */
const MEMBER_SYNC: Partial<Record<SacramentType, { date: keyof Member; parish: keyof Member }>> = {
  [SacramentType.BAPTISM]: { date: 'baptismDate', parish: 'baptismParish' },
  [SacramentType.CONFIRMATION]: { date: 'confirmationDate', parish: 'confirmationParish' },
  [SacramentType.MARRIAGE]: { date: 'marriageDate', parish: 'marriageParish' },
};

@Injectable()
export class SacramentsService {
  constructor(
    @InjectRepository(Sacrament) private sacramentRepository: Repository<Sacrament>,
    @InjectRepository(Member) private memberRepository: Repository<Member>,
    @InjectRepository(Clergy) private clergyRepository: Repository<Clergy>,
    private readonly scopeService: AccessScopeService,
  ) {}

  private query(scope: AccessScope): SelectQueryBuilder<Sacrament> {
    const qb = this.sacramentRepository
      .createQueryBuilder('sacrament')
      .leftJoinAndSelect('sacrament.parish', 'parish')
      .leftJoinAndSelect('sacrament.member', 'member');
    if (scope.communityId) {
      // Community leaders see the sacraments of their own members.
      qb.andWhere('member.communityId = :cid', { cid: scope.communityId });
    } else {
      const s = this.scopeService.sql(scope, 'sacrament');
      if (s) qb.andWhere(s.clause, s.params);
    }
    return qb;
  }

  /** Fills names from the member and clergy records and checks the parish is in scope. */
  private async resolve(dto: Partial<CreateSacramentDto>, scope: AccessScope, existing?: Sacrament) {
    const data: any = { ...dto };
    if (dto.memberId) {
      const member = await this.memberRepository.findOne({ where: { id: dto.memberId } });
      if (!member) throw new BadRequestException('Unknown member');
      this.scopeService.assertCovers(scope, member, 'member');
      data.memberName ??= [member.firstName, member.middleName, member.lastName].filter(Boolean).join(' ');
      data.memberDateOfBirth ??= member.dateOfBirth;
      data.parishId ??= member.parishId;
    }
    if (dto.clergyId) {
      const clergy = await this.clergyRepository.findOne({ where: { id: dto.clergyId } });
      if (!clergy) throw new BadRequestException('Unknown clergy');
      data.clergyName ??= `${clergy.firstName} ${clergy.lastName}`;
      data.clergyRank ??= clergy.rank;
    }
    if (!existing) {
      if (!data.parishId && !scope.all && scope.parishIds.length === 1) data.parishId = scope.parishIds[0];
      if (!data.parishId) throw new BadRequestException('parishId is required');
      if (!data.memberName) throw new BadRequestException('Give a memberId or the person’s name');
    }
    if (data.parishId && !scope.communityId) this.scopeService.assertCovers(scope, { parishId: data.parishId }, 'parish');
    return data;
  }

  private async syncMember(s: Sacrament, parishName?: string) {
    if (!s.memberId) return;
    if (s.type === SacramentType.FUNERAL) {
      await this.memberRepository.update(s.memberId, {
        status: MemberStatus.DECEASED,
        deceasedDate: s.deathDate || s.date,
        isActive: false,
      });
      return;
    }
    const sync = MEMBER_SYNC[s.type];
    if (sync) await this.memberRepository.update(s.memberId, { [sync.date]: s.date, [sync.parish]: parishName ?? s.parishId } as any);
  }

  async create(dto: CreateSacramentDto, scope: AccessScope): Promise<Sacrament> {
    const data = await this.resolve(dto, scope);
    if (data.certificateNumber) {
      if (await this.sacramentRepository.findOne({ where: { certificateNumber: data.certificateNumber } })) {
        throw new BadRequestException('Certificate number already exists');
      }
    } else {
      data.certificateNumber = await this.generateCertificateNumber(data.type, data.date);
    }
    const saved = await this.sacramentRepository.save(this.sacramentRepository.create(data as Partial<Sacrament>));
    const full = await this.findOne(saved.id, { all: true } as AccessScope);
    await this.syncMember(full, full.parish?.name);
    return full;
  }

  async findAll(
    scope: AccessScope,
    filters: { type?: string; parishId?: string; presbyteryId?: string; memberId?: string; startDate?: Date; endDate?: Date; limit?: string; offset?: string } = {},
  ): Promise<Sacrament[]> {
    const qb = this.query(scope).orderBy('sacrament.date', 'DESC');
    if (filters.type) qb.andWhere('sacrament.type = :type', { type: filters.type.toLowerCase() });
    if (filters.parishId) qb.andWhere('sacrament.parishId = :parishId', { parishId: filters.parishId });
    if (filters.presbyteryId) qb.andWhere('parish.presbyteryId = :presbyteryId', { presbyteryId: filters.presbyteryId });
    if (filters.memberId) qb.andWhere('sacrament.memberId = :memberId', { memberId: filters.memberId });
    if (filters.startDate) qb.andWhere('sacrament.date >= :startDate', { startDate: filters.startDate });
    if (filters.endDate) qb.andWhere('sacrament.date <= :endDate', { endDate: filters.endDate });
    const { take, skip } = paging(filters.limit, filters.offset);
    return qb.take(take).skip(skip).getMany();
  }

  async findOne(id: string, scope: AccessScope): Promise<Sacrament> {
    const s = await this.query(scope).andWhere('sacrament.id = :id', { id }).getOne();
    if (!s) throw new NotFoundException(`Sacrament with ID ${id} not found`);
    return s;
  }

  async findByCertificateNumber(certificateNumber: string, scope: AccessScope): Promise<Sacrament> {
    const s = await this.query(scope).andWhere('sacrament.certificateNumber = :n', { n: certificateNumber }).getOne();
    if (!s) throw new NotFoundException(`Sacrament with certificate number ${certificateNumber} not found`);
    return s;
  }

  async update(id: string, dto: UpdateSacramentDto, scope: AccessScope): Promise<Sacrament> {
    const existing = await this.findOne(id, scope);
    if (dto.certificateNumber && dto.certificateNumber !== existing.certificateNumber) {
      if (await this.sacramentRepository.findOne({ where: { certificateNumber: dto.certificateNumber } })) {
        throw new BadRequestException('Certificate number already exists');
      }
    }
    const data = await this.resolve(dto, scope, existing);
    await this.sacramentRepository.update(id, data);
    const full = await this.findOne(id, { all: true } as AccessScope);
    await this.syncMember(full, full.parish?.name);
    return full;
  }

  async remove(id: string, scope: AccessScope): Promise<void> {
    const s = await this.findOne(id, scope);
    await this.sacramentRepository.delete(s.id);
  }

  async getStatistics(scope: AccessScope, filters: { parishId?: string; presbyteryId?: string; startDate?: Date; endDate?: Date } = {}) {
    const base = () => {
      const qb = this.query(scope);
      if (filters.parishId) qb.andWhere('sacrament.parishId = :parishId', { parishId: filters.parishId });
      if (filters.presbyteryId) qb.andWhere('parish.presbyteryId = :presbyteryId', { presbyteryId: filters.presbyteryId });
      if (filters.startDate) qb.andWhere('sacrament.date >= :startDate', { startDate: filters.startDate });
      if (filters.endDate) qb.andWhere('sacrament.date <= :endDate', { endDate: filters.endDate });
      return qb;
    };
    const total = await base().getCount();
    const byType = await base()
      .select('sacrament.type', 'type')
      .addSelect('COUNT(*)', 'count')
      .groupBy('sacrament.type')
      .getRawMany();
    const byMonth = await base()
      .select("DATE_TRUNC('month', sacrament.date)", 'month')
      .addSelect('COUNT(*)', 'count')
      .groupBy("DATE_TRUNC('month', sacrament.date)")
      .orderBy("DATE_TRUNC('month', sacrament.date)", 'DESC')
      .limit(12)
      .getRawMany();
    return { total, byType, byMonth };
  }

  /** EPR-BAP-2026-0001: per type and year, skipping numbers already used. */
  async generateCertificateNumber(type: string, date?: string | Date): Promise<string> {
    const year = (date ? new Date(date) : new Date()).getFullYear();
    const prefix = `EPR-${type.substring(0, 3).toUpperCase()}-${year}-`;
    let n =
      (await this.sacramentRepository
        .createQueryBuilder('s')
        .where('s.certificateNumber LIKE :p', { p: `${prefix}%` })
        .getCount()) + 1;
    for (;;) {
      const candidate = `${prefix}${String(n).padStart(4, '0')}`;
      if (!(await this.sacramentRepository.findOne({ where: { certificateNumber: candidate }, select: ['id'] }))) return candidate;
      n++;
    }
  }

  async generateCertificate(id: string, lang: CertificateLang, scope: AccessScope) {
    const s = await this.findOne(id, scope);
    const pdf = await renderCertificate(s, lang);
    await this.sacramentRepository.update(id, { certificateIssued: true, certificateIssuedDate: new Date() });
    return { pdf, filename: `${s.certificateNumber}.pdf` };
  }
}
