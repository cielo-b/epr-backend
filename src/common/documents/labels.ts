import { ENUMS } from '../i18n/enums';
import { Lang, Tri } from '../i18n/lang';

/** Words printed on receipts, statements, vouchers and reports. */
const WORDS = {
  church: { en: 'Presbyterian Church in Rwanda', fr: 'Église Presbytérienne au Rwanda', rw: 'Itorero Perezibiteriyeni mu Rwanda' },
  receipt: { en: 'Receipt', fr: 'Reçu', rw: 'Inyemezabwishyu' },
  giftReceipt: { en: 'Gift receipt', fr: 'Reçu de don', rw: 'Inyemezabwishyu y’ituro' },
  statement: { en: 'Giving statement', fr: 'Relevé des dons', rw: 'Inyandiko y’amaturo' },
  voucher: { en: 'Payment voucher', fr: 'Bon de paiement', rw: 'Urupapuro rwo kwishyura' },
  number: { en: 'Number', fr: 'Numéro', rw: 'Nimero' },
  date: { en: 'Date', fr: 'Date', rw: 'Itariki' },
  receivedFrom: { en: 'Received from', fr: 'Reçu de', rw: 'Byakiriwe kwa' },
  anonymous: { en: 'Anonymous', fr: 'Anonyme', rw: 'Utavuze izina' },
  amount: { en: 'Amount', fr: 'Montant', rw: 'Amafaranga' },
  kind: { en: 'Kind', fr: 'Nature', rw: 'Ubwoko' },
  fund: { en: 'Fund', fr: 'Fonds', rw: 'Ikigega' },
  method: { en: 'Paid by', fr: 'Mode de paiement', rw: 'Uburyo bwo kwishyura' },
  reference: { en: 'Reference', fr: 'Référence', rw: 'Indango' },
  purpose: { en: 'Purpose', fr: 'Objet', rw: 'Icyo agenewe' },
  parish: { en: 'Parish', fr: 'Paroisse', rw: 'Paruwasi' },
  presbytery: { en: 'Presbytery', fr: 'Presbytère', rw: 'Ururembo' },
  member: { en: 'Member', fr: 'Membre', rw: 'Umukristo' },
  memberNo: { en: 'Member number', fr: 'N° de membre', rw: 'Nimero y’umukristo' },
  period: { en: 'Period', fr: 'Période', rw: 'Igihe' },
  total: { en: 'Total', fr: 'Total', rw: 'Igiteranyo' },
  receivedBy: { en: 'Received by', fr: 'Reçu par', rw: 'Byakiriwe na' },
  payee: { en: 'Payee', fr: 'Bénéficiaire', rw: 'Uwishyurwa' },
  category: { en: 'Category', fr: 'Catégorie', rw: 'Icyiciro' },
  description: { en: 'Description', fr: 'Description', rw: 'Ibisobanuro' },
  status: { en: 'Status', fr: 'Statut', rw: 'Uko bihagaze' },
  requestedBy: { en: 'Requested by', fr: 'Demandé par', rw: 'Byasabwe na' },
  approvedBy: { en: 'Approved by', fr: 'Approuvé par', rw: 'Byemejwe na' },
  paidBy: { en: 'Paid by', fr: 'Payé par', rw: 'Byishyuwe na' },
  signature: { en: 'Signature', fr: 'Signature', rw: 'Umukono' },
  issued: { en: 'Issued on {0} from the church register.', fr: 'Établi le {0} à partir du registre de l’Église.', rw: 'Byatanzwe ku wa {0} bivuye mu gitabo cy’itorero.' },
  thanks: { en: 'Thank you for your gift.', fr: 'Merci pour votre don.', rw: 'Murakoze ku ituro ryanyu.' },
  allChurch: { en: 'Whole church', fr: 'Toute l’Église', rw: 'Itorero ryose' },
  noData: { en: 'Nothing recorded for this period.', fr: 'Rien d’enregistré pour cette période.', rw: 'Nta kintu cyanditswe muri iki gihe.' },
  page: { en: 'Page {0} of {1}', fr: 'Page {0} sur {1}', rw: 'Urupapuro {0} kuri {1}' },
} satisfies Record<string, Tri>;

export type Word = keyof typeof WORDS;

export function word(lang: Lang, key: Word, ...vars: (string | number)[]) {
  return vars.reduce<string>((s, v, i) => s.replace(`{${i}}`, String(v)), WORDS[key][lang]);
}

/** Label of an enum value (contribution type, expense category...). */
export function enumWord(lang: Lang, group: string, value?: string | null) {
  if (!value) return '';
  return ENUMS[group]?.[value]?.[lang] ?? ENUMS[group]?.[value.toUpperCase()]?.[lang] ?? value;
}

const LOCALE: Record<Lang, string> = { en: 'en-GB', fr: 'fr-FR', rw: 'en-GB' };
export const fmtDate = (lang: Lang, d?: Date | string | null) => (d ? new Date(d).toLocaleDateString(LOCALE[lang], { day: 'numeric', month: 'long', year: 'numeric' }) : '');
export const fmtMoney = (lang: Lang, n: number | string | null | undefined, currency = 'RWF') =>
  `${currency} ${Number(n ?? 0).toLocaleString(LOCALE[lang], { maximumFractionDigits: 2 })}`;
export const fmtNum = (lang: Lang, n: number | string | null | undefined) => Number(n ?? 0).toLocaleString(LOCALE[lang]);
