import * as ExcelJS from 'exceljs';

export type Sheet = {
  name: string;
  title?: string;
  subtitle?: string;
  columns: { label: string; numeric?: boolean; width?: number }[];
  rows: (string | number | null)[][];
  total?: (string | number | null)[];
};

/** Reports as a workbook: one sheet per table, numbers kept as numbers so they can be summed. */
export async function renderXlsx(sheets: Sheet[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'EPR';
  for (const s of sheets) {
    const ws = wb.addWorksheet(s.name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || 'Sheet');
    let r = 1;
    if (s.title) {
      ws.getCell(r, 1).value = s.title;
      ws.getCell(r, 1).font = { bold: true, size: 14, color: { argb: 'FF1F5B3A' } };
      r++;
    }
    if (s.subtitle) {
      ws.getCell(r, 1).value = s.subtitle;
      ws.getCell(r, 1).font = { color: { argb: 'FF5B665E' } };
      r++;
    }
    if (s.title || s.subtitle) r++;
    const head = ws.getRow(r);
    s.columns.forEach((c, i) => {
      head.getCell(i + 1).value = c.label;
      head.getCell(i + 1).font = { bold: true };
      head.getCell(i + 1).border = { bottom: { style: 'medium' } };
      ws.getColumn(i + 1).width = c.width ?? Math.max(12, c.label.length + 4);
      if (c.numeric) ws.getColumn(i + 1).numFmt = '#,##0';
    });
    ws.views = [{ state: 'frozen', ySplit: r }];
    for (const row of s.rows) ws.addRow(row);
    if (s.total) {
      const t = ws.addRow(s.total);
      t.font = { bold: true };
      t.eachCell((c) => (c.border = { top: { style: 'medium' } }));
    }
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}
