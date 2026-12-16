import { UserRole } from '../../entities/user.entity';
import { PermissionAction, PermissionResource } from '../../entities/user-permission.entity';

/**
 * Level of the EPR hierarchy a user's data access is limited to.
 * SYSTEM and SYNOD see the whole church; the others see only their own unit
 * (and everything beneath it).
 */
export enum AccessLevel {
  SYSTEM = 'SYSTEM',
  SYNOD = 'SYNOD',
  PRESBYTERY = 'PRESBYTERY',
  PARISH = 'PARISH',
  COMMUNITY = 'COMMUNITY',
}

export const ROLE_LEVEL: Record<UserRole, AccessLevel> = {
  [UserRole.SUPERADMIN]: AccessLevel.SYSTEM,

  [UserRole.CHURCH_PRESIDENT]: AccessLevel.SYNOD,
  [UserRole.CHURCH_VICE_PRESIDENT]: AccessLevel.SYNOD,
  [UserRole.CHURCH_SECRETARY]: AccessLevel.SYNOD,
  [UserRole.CHURCH_ACCOUNTANT]: AccessLevel.SYNOD,
  [UserRole.CHURCH_WORKER]: AccessLevel.SYNOD,

  [UserRole.PRESBYTERY_MODERATOR]: AccessLevel.PRESBYTERY,
  [UserRole.PRESBYTERY_VICE_MODERATOR]: AccessLevel.PRESBYTERY,
  [UserRole.PRESBYTERY_SECRETARY]: AccessLevel.PRESBYTERY,
  [UserRole.PRESBYTERY_ACCOUNTANT]: AccessLevel.PRESBYTERY,
  [UserRole.PRESBYTERY_WORKER]: AccessLevel.PRESBYTERY,

  [UserRole.PARISH_PASTOR]: AccessLevel.PARISH,
  [UserRole.PARISH_VICE_PASTOR]: AccessLevel.PARISH,
  [UserRole.PARISH_SECRETARY]: AccessLevel.PARISH,
  [UserRole.PARISH_ACCOUNTANT]: AccessLevel.PARISH,
  [UserRole.PARISH_WORKER]: AccessLevel.PARISH,
  [UserRole.REVEREND]: AccessLevel.PARISH,
  [UserRole.DEACON]: AccessLevel.PARISH,
  [UserRole.EVANGELIST]: AccessLevel.PARISH,
  [UserRole.ELDER]: AccessLevel.PARISH,

  [UserRole.COMMUNITY_LEADER]: AccessLevel.COMMUNITY,
  [UserRole.COMMUNITY_ASSISTANT]: AccessLevel.COMMUNITY,
  [UserRole.MEMBER]: AccessLevel.COMMUNITY,
};

const R = PermissionResource;
const A = PermissionAction;
type Grants = Partial<Record<PermissionResource, PermissionAction[]>>;

const VIEW = [A.VIEW];
const VIEW_DL = [A.VIEW, A.DOWNLOAD];
const EDIT = [A.VIEW, A.CREATE, A.UPDATE, A.DOWNLOAD];
const FULL = [A.VIEW, A.CREATE, A.UPDATE, A.DELETE, A.DOWNLOAD, A.UPLOAD];
/** ASSIGN on EXPENSES means "may approve / reject / mark paid". */
const FINANCE_OFFICER = [...FULL];
const APPROVER = [A.VIEW, A.DOWNLOAD, A.ASSIGN];

const ALL_RESOURCES = Object.values(PermissionResource);
const everything = (actions: PermissionAction[]): Grants =>
  Object.fromEntries(ALL_RESOURCES.map((r) => [r, actions])) as Grants;

/** Read-only access to the church registers of one's own unit. */
const REGISTER_VIEW: Grants = {
  [R.PRESBYTERIES]: VIEW,
  [R.PARISHES]: VIEW,
  [R.COMMUNITIES]: VIEW,
  [R.MEMBERS]: VIEW_DL,
  [R.CLERGY]: VIEW,
  [R.SACRAMENTS]: VIEW_DL,
  [R.EVENTS]: VIEW,
};

const SYNOD_LEADER: Grants = {
  ...everything(FULL),
  [R.EXPENSES]: [...FULL, A.ASSIGN],
  [R.USERS]: [...FULL, A.ASSIGN],
  [R.AUDIT_LOGS]: VIEW_DL,
};

const PRESBYTERY_LEADER: Grants = {
  [R.PRESBYTERIES]: [A.VIEW, A.UPDATE],
  [R.PARISHES]: FULL,
  [R.COMMUNITIES]: FULL,
  [R.MEMBERS]: FULL,
  [R.CLERGY]: FULL,
  [R.SACRAMENTS]: FULL,
  [R.EVENTS]: FULL,
  [R.CONTRIBUTIONS]: VIEW_DL,
  [R.EXPENSES]: [...APPROVER, A.CREATE],
  [R.USERS]: [A.VIEW, A.CREATE, A.UPDATE, A.ASSIGN],
  [R.AUDIT_LOGS]: VIEW,
  [R.MESSAGES]: [A.VIEW, A.CREATE],
};

const PARISH_LEADER: Grants = {
  [R.PRESBYTERIES]: VIEW,
  [R.PARISHES]: [A.VIEW, A.UPDATE],
  [R.COMMUNITIES]: FULL,
  [R.MEMBERS]: FULL,
  [R.CLERGY]: VIEW,
  [R.SACRAMENTS]: FULL,
  [R.EVENTS]: FULL,
  [R.CONTRIBUTIONS]: [A.VIEW, A.CREATE, A.DOWNLOAD],
  [R.EXPENSES]: [...APPROVER, A.CREATE],
  [R.USERS]: [A.VIEW, A.CREATE, A.UPDATE, A.ASSIGN],
  [R.MESSAGES]: [A.VIEW, A.CREATE],
};

const accountant = (base: Grants): Grants => ({
  ...base,
  [R.CONTRIBUTIONS]: FULL,
  [R.EXPENSES]: [A.VIEW, A.CREATE, A.UPDATE, A.DOWNLOAD, A.UPLOAD],
});

/**
 * Default permissions of each built-in role. Custom roles (CustomRole) replace
 * this table for the users they are assigned to; direct UserPermission grants
 * are added on top.
 *
 * Accountants record money but cannot approve expenses (ASSIGN): payment
 * approval stays with the pastor / moderator / synod leadership, so the person
 * who records an expense is never the one who approves it.
 */
export const ROLE_GRANTS: Record<UserRole, Grants> = {
  [UserRole.SUPERADMIN]: { ...everything([...FULL, A.ASSIGN]) },

  [UserRole.CHURCH_PRESIDENT]: SYNOD_LEADER,
  [UserRole.CHURCH_VICE_PRESIDENT]: SYNOD_LEADER,
  [UserRole.CHURCH_SECRETARY]: { ...SYNOD_LEADER, [R.EXPENSES]: [...FULL, A.ASSIGN] },
  [UserRole.CHURCH_ACCOUNTANT]: accountant({ ...REGISTER_VIEW, [R.AUDIT_LOGS]: VIEW }),
  // A Synod worker may be the communications officer: they keep the public website.
  [UserRole.CHURCH_WORKER]: { ...REGISTER_VIEW, [R.CONTRIBUTIONS]: VIEW, [R.EXPENSES]: VIEW, [R.WEBSITE]: [...EDIT, A.UPLOAD], [R.MESSAGES]: [A.VIEW, A.CREATE] },

  [UserRole.PRESBYTERY_MODERATOR]: PRESBYTERY_LEADER,
  [UserRole.PRESBYTERY_VICE_MODERATOR]: PRESBYTERY_LEADER,
  [UserRole.PRESBYTERY_SECRETARY]: { ...PRESBYTERY_LEADER, [R.EXPENSES]: [A.VIEW, A.CREATE, A.DOWNLOAD] },
  [UserRole.PRESBYTERY_ACCOUNTANT]: accountant(REGISTER_VIEW),
  [UserRole.PRESBYTERY_WORKER]: REGISTER_VIEW,

  [UserRole.PARISH_PASTOR]: PARISH_LEADER,
  [UserRole.PARISH_VICE_PASTOR]: PARISH_LEADER,
  [UserRole.PARISH_SECRETARY]: { ...PARISH_LEADER, [R.EXPENSES]: [A.VIEW, A.CREATE, A.DOWNLOAD], [R.USERS]: VIEW },
  [UserRole.PARISH_ACCOUNTANT]: accountant(REGISTER_VIEW),
  [UserRole.PARISH_WORKER]: REGISTER_VIEW,
  [UserRole.REVEREND]: { ...REGISTER_VIEW, [R.SACRAMENTS]: EDIT, [R.EVENTS]: EDIT },
  [UserRole.DEACON]: REGISTER_VIEW,
  [UserRole.EVANGELIST]: { ...REGISTER_VIEW, [R.EVENTS]: EDIT },
  // Elders sit on the parish council and visit members: they keep member records up to date,
  // but do not delete them, handle money or manage accounts.
  [UserRole.ELDER]: { ...REGISTER_VIEW, [R.MEMBERS]: [A.VIEW, A.CREATE, A.UPDATE, A.DOWNLOAD], [R.EVENTS]: EDIT },

  [UserRole.COMMUNITY_LEADER]: {
    [R.PARISHES]: VIEW,
    [R.COMMUNITIES]: [A.VIEW, A.UPDATE],
    [R.MEMBERS]: EDIT,
    [R.EVENTS]: EDIT,
    [R.SACRAMENTS]: VIEW,
    [R.MESSAGES]: [A.VIEW, A.CREATE],
  },
  [UserRole.COMMUNITY_ASSISTANT]: {
    [R.PARISHES]: VIEW,
    [R.COMMUNITIES]: VIEW,
    [R.MEMBERS]: [A.VIEW, A.CREATE, A.UPDATE],
    [R.EVENTS]: VIEW,
  },
  [UserRole.MEMBER]: {
    [R.EVENTS]: VIEW,
  },
};

export function roleAllows(
  role: UserRole,
  resource: PermissionResource,
  action: PermissionAction,
): boolean {
  return ROLE_GRANTS[role]?.[resource]?.includes(action) ?? false;
}

/** Roles a user may hand out: never above their own level, never SUPERADMIN. */
/**
 * Rank of an office within its level: the head of a unit above the deputies and secretaries,
 * and they above everyone else. Used so that nobody can manage a peer or a superior at the
 * same level (a secretary cannot change the president's email and reset their password).
 */
const OFFICE_RANK: Partial<Record<UserRole, number>> = {
  [UserRole.CHURCH_PRESIDENT]: 3,
  [UserRole.PRESBYTERY_MODERATOR]: 3,
  [UserRole.PARISH_PASTOR]: 3,
  [UserRole.COMMUNITY_LEADER]: 3,
  [UserRole.CHURCH_VICE_PRESIDENT]: 2,
  [UserRole.CHURCH_SECRETARY]: 2,
  [UserRole.PRESBYTERY_VICE_MODERATOR]: 2,
  [UserRole.PRESBYTERY_SECRETARY]: 2,
  [UserRole.PARISH_VICE_PASTOR]: 2,
  [UserRole.PARISH_SECRETARY]: 2,
  [UserRole.COMMUNITY_ASSISTANT]: 2,
  [UserRole.MEMBER]: 0,
};
const rankOf = (role: UserRole) => OFFICE_RANK[role] ?? 1;

/**
 * Whether someone in `actorRole` may give `targetRole`, or manage (edit, deactivate, delete)
 * an account that has it: a higher level of the church, or a higher office at the same level.
 */
export function canAssignRole(actorRole: UserRole, targetRole: UserRole): boolean {
  if (targetRole === UserRole.SUPERADMIN) return false;
  if (actorRole === UserRole.SUPERADMIN) return true;
  const order = [
    AccessLevel.SYSTEM,
    AccessLevel.SYNOD,
    AccessLevel.PRESBYTERY,
    AccessLevel.PARISH,
    AccessLevel.COMMUNITY,
  ];
  const actorLevel = order.indexOf(ROLE_LEVEL[actorRole]);
  const targetLevel = order.indexOf(ROLE_LEVEL[targetRole]);
  if (targetLevel !== actorLevel) return targetLevel > actorLevel;
  return rankOf(actorRole) > rankOf(targetRole);
}
