#!/usr/bin/env node
/**
 * Fails if any message the API can send, or any form field name, has no French or Kinyarwanda text.
 * Run after `nest build`: node scripts/check-i18n.js
 */
const fs = require('fs');
const path = require('path');
const { translateKnown } = require('../dist/common/i18n/translate');
const { FIELDS } = require('../dist/common/i18n/fields');
const { MESSAGES, VALIDATION } = require('../dist/common/i18n/messages');

const files = [];
(function walk(dir) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (p.endsWith('.ts')) files.push(p);
  }
})(path.join(__dirname, '..', 'src'));

const problems = [];
for (const t of [...MESSAGES, ...VALIDATION]) {
  for (const l of ['fr', 'rw']) if (!t[l] || !t[l].trim()) problems.push(`missing ${l} for "${t.en}"`);
}

const thrown = /(?:Exception\(|message:)\s*(['`])((?:(?!\1).)*)\1/g;
const dtoField = /(?:^\s+|\)\s+)(?:readonly\s+)?([a-zA-Z]+)[?!]?:\s*[A-Za-z{[]/gm;
for (const file of files) {
  const src = fs.readFileSync(file, 'utf8');
  for (const m of src.matchAll(thrown)) {
    const sample = m[2].replace(/\$\{[^}]+\}/g, 'X');
    for (const l of ['fr', 'rw']) {
      if (translateKnown(sample, l) === null) problems.push(`${path.relative(process.cwd(), file)}: no ${l} translation for "${m[2]}"`);
    }
  }
  if (file.endsWith('.dto.ts')) {
    for (const m of src.matchAll(dtoField)) {
      if (!FIELDS[m[1]]) problems.push(`${path.relative(process.cwd(), file)}: field "${m[1]}" has no translated label`);
    }
  }
}

if (problems.length) {
  console.error([...new Set(problems)].join('\n'));
  process.exit(1);
}
console.log('i18n: all API messages and field names have French and Kinyarwanda text');
