import { Tri } from './lang';

/**
 * Church vocabulary, used by the API (errors, emails, PDFs, exports).
 * The frontend uses the same terms in lib/i18n/messages and lib/i18n/enums.ts.
 *
 * Kinyarwanda church terms must be confirmed by EPR (see docs/i18n-glossary.md):
 * they were chosen to match the meaning, not translated word by word.
 */
export const CHURCH: Record<string, Tri> = {
  church: { en: 'Presbyterian Church in Rwanda', fr: 'Église Presbytérienne au Rwanda', rw: 'Itorero Peresibiteriyeni mu Rwanda' },
  synod: { en: 'Synod', fr: 'Synode', rw: 'Sinodi' },
  presbytery: { en: 'presbytery', fr: 'presbytère', rw: 'ururembo' },
  parish: { en: 'parish', fr: 'paroisse', rw: 'paruwasi' },
  community: { en: 'community', fr: 'communauté', rw: 'itorero ry’ibanze' },
  member: { en: 'member', fr: 'membre', rw: 'umukirisitu' },
  event: { en: 'event', fr: 'activité', rw: 'igikorwa' },
  record: { en: 'record', fr: 'enregistrement', rw: 'inyandiko' },
  user: { en: 'user', fr: 'utilisateur', rw: 'ukoresha sisitemu' },
  clergy: { en: 'minister', fr: 'ministre du culte', rw: 'umukozi w’Imana' },
};

/** Values that may appear inside messages (statuses, actions, resources). */
export const VALUES: Record<string, Tri> = {
  pending: { en: 'pending', fr: 'en attente', rw: 'rigitegereje' },
  approved: { en: 'approved', fr: 'approuvée', rw: 'ryamaze kwemezwa' },
  paid: { en: 'paid', fr: 'payée', rw: 'ryamaze kwishyurwa' },
  rejected: { en: 'rejected', fr: 'refusée', rw: 'ryamaze kwangwa' },
  VIEW: { en: 'view', fr: 'consulter', rw: 'kureba' },
  CREATE: { en: 'create', fr: 'créer', rw: 'kongeramo' },
  UPDATE: { en: 'edit', fr: 'modifier', rw: 'guhindura' },
  DELETE: { en: 'delete', fr: 'supprimer', rw: 'gusiba' },
  DOWNLOAD: { en: 'download', fr: 'télécharger', rw: 'kumanura' },
  UPLOAD: { en: 'upload', fr: 'importer', rw: 'kohereza' },
  ASSIGN: { en: 'approve', fr: 'approuver', rw: 'kwemeza' },
  MEMBERS: { en: 'members', fr: 'les membres', rw: 'abakirisitu' },
  CLERGY: { en: 'clergy', fr: 'le clergé', rw: 'abakozi b’Imana' },
  EXPENSES: { en: 'expenses', fr: 'les dépenses', rw: 'ibyakoreshejwe' },
  EVENTS: { en: 'events', fr: 'les activités', rw: 'ibikorwa' },
  CONTRIBUTIONS: { en: 'contributions', fr: 'les offrandes et contributions', rw: 'amaturo n’imisanzu' },
  SACRAMENTS: { en: 'sacraments', fr: 'les sacrements', rw: 'amasakaramentu' },
  PRESBYTERIES: { en: 'presbyteries', fr: 'les presbytères', rw: 'indembo' },
  PARISHES: { en: 'parishes', fr: 'les paroisses', rw: 'paruwasi' },
  COMMUNITIES: { en: 'communities', fr: 'les communautés', rw: 'amatorero y’ibanze' },
  SETTINGS: { en: 'settings', fr: 'les paramètres', rw: 'igenamiterere' },
  AUDIT_LOGS: { en: 'the activity log', fr: 'le journal d’activité', rw: 'amateka y’ibikorwa' },
  USERS: { en: 'users', fr: 'les utilisateurs', rw: 'abakoresha sisitemu' },
  WEBSITE: { en: 'the website', fr: 'le site web', rw: 'urubuga' },
  MESSAGES: { en: 'messages to units', fr: 'les messages aux unités', rw: 'ubutumwa bugenewe inzego' },
  ...Object.fromEntries(Object.entries(CHURCH).map(([k, v]) => [k, v])),
};
