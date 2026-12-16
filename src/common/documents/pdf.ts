import { existsSync } from 'fs';
import { join } from 'path';
import { Lang } from '../i18n/lang';
import { fmtDate, word } from './labels';

export type Column = { label: string; align?: 'left' | 'right'; width?: number };
export type Block =
  | { kind: 'heading'; text: string }
  | { kind: 'pairs'; rows: [string, string | null | undefined][] }
  | { kind: 'table'; columns: Column[]; rows: string[][]; total?: string[] }
  | { kind: 'text'; text: string; muted?: boolean }
  | { kind: 'signatures'; labels: string[] };

export type DocumentSpec = {
  lang: Lang;
  title: string;
  /** Under the title: the parish or presbytery, a period... */
  subtitle?: string;
  /** Printed top right, e.g. the receipt number. */
  reference?: string;
  blocks: Block[];
  landscape?: boolean;
};

const GREEN = '#167A3A';
/** EPR's logo (map of Rwanda, cross and name); documents print without it if the file is missing. */
const LOGO = join(process.cwd(), 'public', 'brand', 'epr-logo.png');
const HAS_LOGO = existsSync(LOGO);
const INK = '#17201A';
const MUTED = '#5B665E';
const LINE = '#D9E0D8';

/**
 * One layout for every printed document: church name, title, reference, content, footer with
 * the date and page numbers. Helvetica covers French and Kinyarwanda letters.
 */
export function renderPdf(spec: DocumentSpec): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const PDFDocument = require('pdfkit');
    const doc = new PDFDocument({ size: 'A4', layout: spec.landscape ? 'landscape' : 'portrait', margin: 50, bufferPages: true, info: { Title: spec.title } });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const left = doc.page.margins.left;
    const width = doc.page.width - left - doc.page.margins.right;
    const bottom = () => doc.page.height - doc.page.margins.bottom - 30;
    const ensure = (h: number) => {
      if (doc.y + h > bottom()) doc.addPage();
    };

    // Header: logo, the church's name in the reader's language, the reference.
    const logoH = 36;
    const nameX = HAS_LOGO ? left + Math.round((logoH * 937) / 266) + 14 : left;
    if (HAS_LOGO) doc.image(LOGO, left, 40, { height: logoH });
    doc.fillColor(GREEN).font('Helvetica-Bold').fontSize(10.5).text(word(spec.lang, 'church').toUpperCase(), nameX, 53, { width: width - (nameX - left) - 140, characterSpacing: 0.4 });
    if (spec.reference) doc.fillColor(MUTED).font('Helvetica').fontSize(10).text(spec.reference, left, 54, { width, align: 'right' });
    doc.moveTo(left, 86).lineTo(left + width, 86).lineWidth(2).strokeColor(GREEN).stroke();
    doc.fillColor(INK).font('Helvetica-Bold').fontSize(20).text(spec.title, left, 102, { width });
    if (spec.subtitle) doc.fillColor(MUTED).font('Helvetica').fontSize(11).text(spec.subtitle, { width });
    doc.moveDown(1);

    for (const b of spec.blocks) {
      if (b.kind === 'heading') {
        ensure(40);
        doc.moveDown(0.6).fillColor(GREEN).font('Helvetica-Bold').fontSize(12).text(b.text, left, doc.y, { width });
        doc.moveDown(0.3);
      } else if (b.kind === 'text') {
        ensure(20);
        doc.fillColor(b.muted ? MUTED : INK).font('Helvetica').fontSize(10).text(b.text, left, doc.y, { width });
        doc.moveDown(0.5);
      } else if (b.kind === 'pairs') {
        const labelW = Math.min(170, width * 0.35);
        for (const [label, value] of b.rows) {
          if (value === null || value === undefined || value === '') continue;
          ensure(18);
          const y = doc.y;
          doc.fillColor(MUTED).font('Helvetica').fontSize(10).text(label, left, y, { width: labelW });
          doc.fillColor(INK).font('Helvetica').fontSize(11).text(value, left + labelW, y, { width: width - labelW });
          doc.moveDown(0.35);
        }
        doc.moveDown(0.4);
      } else if (b.kind === 'table') {
        const weights = b.columns.map((c) => c.width ?? 1);
        const sum = weights.reduce((a, w) => a + w, 0);
        const widths = weights.map((w) => (w / sum) * width);
        const drawRow = (cells: string[], opts: { bold?: boolean; head?: boolean; rule?: 'thin' | 'thick' }) => {
          const font = opts.bold || opts.head ? 'Helvetica-Bold' : 'Helvetica';
          doc.font(font).fontSize(opts.head ? 9 : 10);
          const h = Math.max(...cells.map((c, i) => doc.heightOfString(c ?? '', { width: widths[i] - 8 }))) + 8;
          if (doc.y + h > bottom()) {
            doc.addPage();
            if (!opts.head) drawRow(b.columns.map((c) => c.label), { head: true });
          }
          const y = doc.y;
          let x = left;
          cells.forEach((c, i) => {
            doc.fillColor(opts.head ? MUTED : INK).font(font).fontSize(opts.head ? 9 : 10).text(c ?? '', x + 4, y + 4, { width: widths[i] - 8, align: b.columns[i].align ?? 'left' });
            x += widths[i];
          });
          doc.y = y + h;
          doc.moveTo(left, doc.y).lineTo(left + width, doc.y).lineWidth(opts.rule === 'thick' ? 1.2 : 0.5).strokeColor(opts.rule === 'thick' ? INK : LINE).stroke();
        };
        ensure(50);
        drawRow(b.columns.map((c) => c.label), { head: true, rule: 'thick' });
        if (!b.rows.length) {
          doc.fillColor(MUTED).font('Helvetica').fontSize(10).text(word(spec.lang, 'noData'), left + 4, doc.y + 6, { width });
          doc.moveDown(0.5);
        }
        for (const r of b.rows) drawRow(r, {});
        if (b.total) drawRow(b.total, { bold: true, rule: 'thick' });
        doc.moveDown(0.8);
      } else if (b.kind === 'signatures') {
        ensure(90);
        doc.moveDown(2);
        const y = doc.y;
        const w = width / b.labels.length;
        b.labels.forEach((l, i) => {
          doc.moveTo(left + i * w + 10, y + 30).lineTo(left + (i + 1) * w - 20, y + 30).lineWidth(0.5).strokeColor(MUTED).stroke();
          doc.fillColor(MUTED).font('Helvetica').fontSize(9).text(l, left + i * w + 10, y + 36, { width: w - 30 });
        });
        doc.y = y + 60;
      }
    }

    // Footer on every page
    const range = doc.bufferedPageRange();
    const issued = word(spec.lang, 'issued', fmtDate(spec.lang, new Date()));
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      const y = doc.page.height - doc.page.margins.bottom - 10;
      doc.fillColor(MUTED).font('Helvetica').fontSize(8);
      doc.text(issued, left, y, { width: width - 80, lineBreak: false });
      doc.text(word(spec.lang, 'page', i + 1, range.count), left + width - 80, y, { width: 80, align: 'right', lineBreak: false });
    }
    doc.end();
  });
}
