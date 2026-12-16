#!/usr/bin/env node
/**
 * Writes every email, in every language, as HTML files to look at in a browser:
 *   npx nest build && node scripts/preview-emails.js [out-dir]
 * No email server needed. The logo loads from FRONTEND_URL (default http://localhost:4001).
 */
const fs = require('fs');
const path = require('path');
const { EmailService } = require('../dist/email/email.service');

const out = path.resolve(process.argv[2] || 'email-previews');
fs.mkdirSync(out, { recursive: true });
const cfg = { get: (k) => process.env[k] };
const mail = new EmailService(cfg);
const link = `${(process.env.FRONTEND_URL || 'http://localhost:4001').replace(/\/$/, '')}/auth/set-password?token=${'0'.repeat(64)}`;
const names = { en: 'Grace', fr: 'Olivier', rw: 'Innocent' };
const sample = {
  en: ['Expense approved', 'Your expense EXP-2026-00012 (RWF 45,000) was approved.'],
  fr: ['Dépense approuvée', 'Votre dépense EXP-2026-00012 (45 000 RWF) a été approuvée.'],
  rw: ['Ikoreshwa ry’amafaranga ryemejwe', 'Ikoreshwa EXP-2026-00012 (RWF 45,000) ryemejwe.'],
};
const files = [];
for (const lang of ['en', 'fr', 'rw']) {
  const write = (kind, title, body) => {
    const f = path.join(out, `${kind}-${lang}.html`);
    fs.writeFileSync(f, mail.render(title, body, lang, title));
    files.push(f);
  };
  write('invitation', 'Invitation', mail.invitationBody(link, lang, names[lang]));
  write('password-reset', 'Reset', mail.resetBody(link, lang, names[lang]));
  write('notification', sample[lang][0], mail.notificationBody(sample[lang][0], sample[lang][1], lang));
}
console.log(files.join('\n'));
