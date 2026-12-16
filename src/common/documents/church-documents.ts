import { Response } from 'express';
import { Contribution } from '../../entities/contribution.entity';
import { Expense } from '../../entities/expense.entity';
import { Lang } from '../i18n/lang';
import { enumWord, fmtDate, fmtMoney, word } from './labels';
import { renderPdf } from './pdf';

/** Send a generated file; `inline` opens PDFs in the browser, otherwise they download. */
export function sendFile(res: Response, data: Buffer, filename: string, inline = false) {
  const type = filename.endsWith('.pdf')
    ? 'application/pdf'
    : filename.endsWith('.xlsx')
      ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      : 'application/octet-stream';
  res.set({
    'Content-Type': type,
    'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${filename.replace(/[^\w.-]/g, '_')}"`,
    'Cache-Control': 'private, no-store',
  });
  res.send(data);
}

export function giftReceipt(c: Contribution, lang: Lang) {
  const from = c.isAnonymous
    ? word(lang, 'anonymous')
    : c.member
      ? `${c.member.firstName} ${c.member.lastName} (${c.member.membershipNumber})`
      : c.contributorName;
  return renderPdf({
    lang,
    title: word(lang, 'giftReceipt'),
    subtitle: [c.parish?.name, c.presbytery?.name].filter(Boolean).join(', '),
    reference: c.receiptNumber,
    blocks: [
      {
        kind: 'pairs',
        rows: [
          [word(lang, 'number'), c.receiptNumber],
          [word(lang, 'date'), fmtDate(lang, c.date)],
          [word(lang, 'receivedFrom'), from],
          [word(lang, 'amount'), fmtMoney(lang, c.amount, c.currency)],
          [word(lang, 'kind'), enumWord(lang, 'contributionType', c.type)],
          [word(lang, 'fund'), c.fund],
          [word(lang, 'method'), enumWord(lang, 'paymentMethod', c.paymentMethod)],
          [word(lang, 'reference'), c.transactionReference],
          [word(lang, 'purpose'), c.purpose],
          [word(lang, 'receivedBy'), c.collectorName],
        ],
      },
      { kind: 'text', text: word(lang, 'thanks') },
      { kind: 'signatures', labels: [`${word(lang, 'receivedBy')}: ${word(lang, 'signature')}`] },
    ],
  });
}

export type StatementData = {
  member: { name: string; membershipNumber: string; parish?: string | null };
  period: string;
  items: { date: Date | string; receiptNumber: string; type: string; fund?: string | null; amount: number | string; currency?: string }[];
  total: number;
};

export function givingStatement(s: StatementData, lang: Lang) {
  return renderPdf({
    lang,
    title: `${word(lang, 'statement')} ${s.period}`,
    subtitle: [s.member.name, s.member.membershipNumber, s.member.parish].filter(Boolean).join(' · '),
    blocks: [
      {
        kind: 'table',
        columns: [
          { label: word(lang, 'date'), width: 1.2 },
          { label: word(lang, 'receipt'), width: 1.4 },
          { label: word(lang, 'kind'), width: 1.6 },
          { label: word(lang, 'amount'), align: 'right', width: 1.2 },
        ],
        rows: s.items.map((g) => [
          fmtDate(lang, g.date),
          g.receiptNumber,
          [enumWord(lang, 'contributionType', g.type), g.fund].filter(Boolean).join(', '),
          fmtMoney(lang, g.amount, g.currency),
        ]),
        total: [word(lang, 'total'), '', '', fmtMoney(lang, s.total)],
      },
      { kind: 'text', text: word(lang, 'thanks'), muted: true },
    ],
  });
}

export function paymentVoucher(e: Expense, lang: Lang) {
  return renderPdf({
    lang,
    title: word(lang, 'voucher'),
    subtitle: [e.parish?.name, e.presbytery?.name].filter(Boolean).join(', '),
    reference: e.voucherNumber,
    blocks: [
      {
        kind: 'pairs',
        rows: [
          [word(lang, 'number'), e.voucherNumber],
          [word(lang, 'date'), fmtDate(lang, e.date)],
          [word(lang, 'payee'), [e.payeeName, e.payeePhone].filter(Boolean).join(', ')],
          [word(lang, 'amount'), fmtMoney(lang, e.amount, e.currency)],
          [word(lang, 'category'), enumWord(lang, 'expenseCategory', e.category)],
          [word(lang, 'fund'), e.fund],
          [word(lang, 'description'), e.description],
          [word(lang, 'status'), enumWord(lang, 'expenseStatus', e.status)],
          [word(lang, 'method'), e.paymentMethod ? enumWord(lang, 'paymentMethod', e.paymentMethod) : null],
          [word(lang, 'reference'), e.transactionReference],
          [word(lang, 'requestedBy'), e.requestedByName],
          [word(lang, 'approvedBy'), e.approvedByName ? `${e.approvedByName}${e.approvedDate ? `, ${fmtDate(lang, e.approvedDate)}` : ''}` : null],
          [word(lang, 'paidBy'), e.paidByName ? `${e.paidByName}${e.paidDate ? `, ${fmtDate(lang, e.paidDate)}` : ''}` : null],
        ],
      },
      { kind: 'signatures', labels: [word(lang, 'requestedBy'), word(lang, 'approvedBy'), `${word(lang, 'payee')}: ${word(lang, 'signature')}`] },
    ],
  });
}
