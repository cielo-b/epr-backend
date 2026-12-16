/**
 * The HTML of every email. Tables and inline styles only, because that is what Outlook,
 * Gmail and phone mail apps all lay out the same way. Colours are EPR's (see the app's
 * design tokens): logo green, the imigongo gold, dark ink on white.
 */
export const MAIL = {
  green: '#167A3A',
  gold: '#B07D1C',
  ink: '#18211C',
  muted: '#525F57',
  line: '#DCE1DD',
  paper: '#F4F6F3',
  font: "-apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
};

export function esc(v: string | undefined | null): string {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

export const heading = (text: string) =>
  `<h1 style="margin:0 0 20px;font-family:${MAIL.serif};font-size:24px;line-height:1.3;font-weight:bold;color:${MAIL.ink};">${text}</h1>`;

export const para = (html: string, muted = false) =>
  `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:${muted ? MAIL.muted : MAIL.ink};">${html}</p>`;

export const small = (html: string) =>
  `<p style="margin:0 0 8px;font-size:14px;line-height:1.5;color:${MAIL.muted};">${html}</p>`;

/** A button that survives Outlook: the colour sits on the table cell, not only on the link. */
export const button = (href: string, label: string) => `
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 28px;">
  <tr><td align="center" bgcolor="${MAIL.green}" style="border-radius:6px;">
    <a href="${esc(href)}" target="_blank" style="display:inline-block;padding:14px 28px;font-family:${MAIL.font};font-size:16px;font-weight:bold;line-height:1;color:#FFFFFF;text-decoration:none;border-radius:6px;">${label}</a>
  </td></tr>
</table>`;

/** The link written out, for mail apps that hide buttons. */
export const fallbackLink = (intro: string, href: string) => `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:8px;border-top:1px solid ${MAIL.line};">
  <tr><td style="padding-top:20px;">
    ${small(intro)}
    <p style="margin:0;font-size:13px;line-height:1.5;word-break:break-all;"><a href="${esc(href)}" style="color:${MAIL.green};">${esc(href)}</a></p>
  </td></tr>
</table>`;

export type Frame = {
  lang: string;
  title: string;
  /** The grey line mail apps show after the subject. */
  preview: string;
  body: string;
  logoUrl: string;
  churchName: string;
  appUrl: string;
  footer: { address: string; automated: string };
};

export function frame(f: Frame): string {
  const year = new Date().getFullYear();
  return `<!DOCTYPE html>
<html lang="${esc(f.lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${esc(f.title)}</title>
<style>
  @media (max-width: 620px) {
    .card { width: 100% !important; border-radius: 0 !important; border-left: 0 !important; border-right: 0 !important; }
    .pad { padding-left: 24px !important; padding-right: 24px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:${MAIL.paper};font-family:${MAIL.font};color:${MAIL.ink};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${esc(f.preview)}&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${MAIL.paper}" style="background:${MAIL.paper};">
  <tr><td align="center" style="padding:32px 12px;">
    <table role="presentation" class="card" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="#FFFFFF" style="width:600px;max-width:600px;background:#FFFFFF;border:1px solid ${MAIL.line};border-radius:8px;overflow:hidden;">
      <tr><td height="6" bgcolor="${MAIL.green}" style="height:6px;line-height:6px;font-size:0;background:${MAIL.green};">&nbsp;</td></tr>
      <tr><td height="2" bgcolor="${MAIL.gold}" style="height:2px;line-height:2px;font-size:0;background:${MAIL.gold};">&nbsp;</td></tr>
      <tr><td class="pad" style="padding:28px 40px 4px;">
        <a href="${esc(f.appUrl)}" target="_blank" style="text-decoration:none;">
          <img src="${esc(f.logoUrl)}" width="190" height="54" alt="${esc(f.churchName)}" style="display:block;width:190px;height:54px;border:0;outline:none;font-family:${MAIL.serif};font-size:16px;font-weight:bold;color:${MAIL.green};">
        </a>
      </td></tr>
      <tr><td class="pad" style="padding:24px 40px 32px;font-family:${MAIL.font};">
        ${f.body}
      </td></tr>
      <tr><td class="pad" bgcolor="${MAIL.paper}" style="padding:20px 40px 24px;background:${MAIL.paper};border-top:1px solid ${MAIL.line};font-family:${MAIL.font};">
        <p style="margin:0 0 4px;font-size:13px;line-height:1.5;font-weight:bold;color:${MAIL.ink};">${esc(f.churchName)} (EPR)</p>
        <p style="margin:0 0 4px;font-size:13px;line-height:1.5;color:${MAIL.muted};">${esc(f.footer.address)}</p>
        <p style="margin:0;font-size:13px;line-height:1.5;color:${MAIL.muted};">${esc(f.footer.automated)} &copy; ${year}</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
}
