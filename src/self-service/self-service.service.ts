import { ConflictException, Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Repository } from 'typeorm';
import { Member } from '../entities/member.entity';
import { Sacrament } from '../entities/sacrament.entity';
import { Contribution } from '../entities/contribution.entity';
import { User, UserRole } from '../entities/user.entity';
import { AccessScope, AccessScopeService } from '../common/access/access-scope.service';
import { UsersService } from '../users/users.service';
import { MemberAccountDto, UpdateMyContactDto } from './dto/self-service.dto';

/** Fields a member sees about themself. No notes, no national ID, no internal flags. */
const OWN_FIELDS: (keyof Member)[] = [
  'id', 'membershipNumber', 'firstName', 'middleName', 'lastName', 'dateOfBirth', 'gender', 'phone', 'email',
  'address', 'sector', 'cell', 'village', 'maritalStatus', 'occupation', 'employer', 'membershipDate', 'status',
  'baptismDate', 'baptismParish', 'confirmationDate', 'confirmationParish', 'marriageDate', 'marriageParish',
  'parishId', 'communityId', 'consentGiven', 'consentDate', 'smsOptOut',
];

@Injectable()
export class SelfServiceService {
  constructor(
    @InjectRepository(Member) private readonly members: Repository<Member>,
    @InjectRepository(Sacrament) private readonly sacraments: Repository<Sacrament>,
    @InjectRepository(Contribution) private readonly gifts: Repository<Contribution>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly usersService: UsersService,
    private readonly scopes: AccessScopeService,
  ) {}

  private async ownMember(user: User) {
    const memberId = (await this.users.findOne({ where: { id: user.id }, select: ['id', 'memberId'] }))?.memberId;
    if (!memberId) throw new NotFoundException('No member record is linked to your account');
    const member = await this.members.findOne({ where: { id: memberId }, select: OWN_FIELDS, relations: ['parish', 'community'] });
    if (!member) throw new NotFoundException('No member record is linked to your account');
    return member;
  }

  async record(user: User) {
    const m = await this.ownMember(user);
    const sacraments = await this.sacraments.find({
      where: { memberId: m.id },
      select: ['id', 'certificateNumber', 'type', 'date', 'location', 'clergyName'],
      order: { date: 'DESC' },
    });
    const giving = await this.gifts
      .createQueryBuilder('c')
      .select("EXTRACT(YEAR FROM c.date)::int", 'year')
      .addSelect('SUM(c.amount)::float', 'total')
      .addSelect('COUNT(*)::int', 'count')
      .where('c.memberId = :id', { id: m.id })
      .groupBy('year')
      .orderBy('year', 'DESC')
      .getRawMany();
    return {
      member: { ...m, parish: m.parish ? { id: m.parish.id, name: m.parish.name } : null, community: m.community ? { id: m.community.id, name: m.community.name } : null },
      sacraments,
      giving,
    };
  }

  /** Gifts of one year, for the list and the printable statement. */
  async statement(user: User, year: number) {
    if (!Number.isInteger(year) || year < 1990 || year > 2100) throw new BadRequestException('Choose a valid year');
    const m = await this.ownMember(user);
    const items = await this.gifts.find({
      where: { memberId: m.id, date: Between(`${year}-01-01`, `${year}-12-31`) as any },
      select: ['id', 'receiptNumber', 'date', 'type', 'fund', 'amount', 'currency', 'paymentMethod', 'purpose'],
      order: { date: 'ASC' },
    });
    const total = items.reduce((s, g) => s + Number(g.amount), 0);
    return {
      year,
      member: { name: [m.firstName, m.middleName, m.lastName].filter(Boolean).join(' '), membershipNumber: m.membershipNumber, parish: m.parish?.name ?? null },
      items,
      total,
      issuedAt: new Date().toISOString(),
    };
  }

  /** One of the member's own gifts, with what a receipt needs. */
  async ownGift(user: User, id: string) {
    const m = await this.ownMember(user);
    const c = await this.gifts.findOne({ where: { id, memberId: m.id }, relations: ['parish', 'presbytery', 'member'] });
    if (!c) throw new NotFoundException('Contribution not found');
    return c;
  }

  async updateContact(user: User, dto: UpdateMyContactDto) {
    const m = await this.ownMember(user);
    const changes = Object.fromEntries(Object.entries(dto).filter(([, v]) => v !== undefined));
    if (Object.keys(changes).length) await this.members.update(m.id, changes);
    return this.record(user);
  }

  /** Staff give a member a sign-in to the self-service page. */
  async createAccount(memberId: string, dto: MemberAccountDto, actor: User, scope: AccessScope) {
    const m = await this.members.findOne({ where: { id: memberId } });
    if (!m || !this.scopes.covers(scope, { parishId: m.parishId, communityId: m.communityId })) throw new NotFoundException('Member not found');
    if (!m.email) throw new BadRequestException('Add the member’s email address first; the invitation is sent there');
    if (await this.users.findOne({ where: { memberId } })) throw new ConflictException('This member already has a sign-in');
    const user = await this.usersService.create(
      {
        email: m.email,
        firstName: m.firstName,
        lastName: m.lastName,
        role: UserRole.MEMBER,
        parishId: m.parishId,
        communityId: m.communityId ?? undefined,
        preferredLanguage: dto.preferredLanguage,
        memberId,
      } as any,
      actor,
      scope,
    );
    return { id: user.id, email: user.email };
  }
}
