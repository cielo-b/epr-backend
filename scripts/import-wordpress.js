#!/usr/bin/env node
/**
 * Moves the content of the old WordPress site (epr.rw) into the website section of the EPR system.
 *
 * 1. In the old site's WordPress admin: Tools → Export → All content → Download Export File.
 * 2. Run, with an account that holds the WEBSITE permission:
 *
 *      ADMIN_EMAIL=… ADMIN_PASSWORD=… node scripts/import-wordpress.js export.xml [--publish] [--dry-run] [--no-images]
 *
 * Posts become news stories, pages become pages. Each one's language is guessed from its words
 * (Kinyarwanda, French or English) and its text is converted to the Markdown the new site uses.
 * Pictures are downloaded from the old site and stored in the new system, and links to them are
 * rewritten. Everything comes in as a draft unless --publish is given, so editors can check it first.
 * Running it again skips what was already imported (matched by the old address).
 */
const fs = require('fs');

const API = process.env.API || 'http://localhost:4000/api';
const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--'));
const PUBLISH = args.includes('--publish');
const DRY = args.includes('--dry-run');
const IMAGES = !args.includes('--no-images');

// ----------------------------------------------------------------------------- reading the export

const cdata = (s) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
function tag(xml, name) {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`));
  return m ? cdata(m[1]).trim() : '';
}
function tags(xml, name) {
  return [...xml.matchAll(new RegExp(`<${name}(\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'g'))].map((m) => ({ attrs: m[1] || '', value: cdata(m[2]).trim() }));
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…', eacute: 'é', egrave: 'è', agrave: 'à', ccedil: 'ç', ecirc: 'ê', ocirc: 'ô', icirc: 'î', ucirc: 'û' };
const decode = (s) =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);

function readExport(xml) {
  const items = tags(xml, 'item').map(({ value }) => value);
  const attachments = new Map();
  const posts = [];
  for (const item of items) {
    const type = tag(item, 'wp:post_type');
    const id = tag(item, 'wp:post_id');
    if (type === 'attachment') {
      attachments.set(id, tag(item, 'wp:attachment_url'));
      continue;
    }
    if (type !== 'post' && type !== 'page') continue;
    if (tag(item, 'wp:status') !== 'publish') continue;
    const meta = tags(item, 'wp:postmeta').map(({ value }) => ({ key: tag(value, 'wp:meta_key'), value: tag(value, 'wp:meta_value') }));
    posts.push({
      type,
      title: decode(tag(item, 'title')),
      link: tag(item, 'link'),
      date: tag(item, 'wp:post_date_gmt') || tag(item, 'wp:post_date'),
      html: tag(item, 'content:encoded'),
      excerpt: decode(tag(item, 'excerpt:encoded').replace(/<[^>]+>/g, '')),
      thumbnailId: meta.find((m) => m.key === '_thumbnail_id')?.value,
      categories: tags(item, 'category').filter((c) => c.attrs.includes('domain="category"')).map((c) => decode(c.value)),
    });
  }
  return { posts, attachments };
}

// ----------------------------------------------------------------------------- HTML to Markdown

function toMarkdown(html) {
  let s = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\[\/?(caption|gallery|vc_[a-z_]+|et_pb_[a-z_]+)[^\]]*\]/g, '')
    .replace(/<(script|style|iframe|form)[\s\S]*?<\/\1>/gi, '')
    .replace(/\r/g, '');
  const inline = (x) =>
    x
      .replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, __, t) => (t.trim() ? `**${t.trim()}**` : ''))
      .replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, __, t) => (t.trim() ? `*${t.trim()}*` : ''))
      .replace(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, (_, href, t) => {
        const text = t.replace(/<[^>]+>/g, '').trim();
        return text ? `[${text}](${href})` : '';
      })
      .replace(/<img\b[^>]*src="([^"]+)"[^>]*>/gi, (m, src) => `\n\n![${(m.match(/alt="([^"]*)"/) || [])[1] || ''}](${src})\n\n`)
      .replace(/<br\s*\/?>/gi, '\n');
  s = inline(s);
  s = s
    .replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (_, n, t) => `\n\n${'#'.repeat(Math.max(2, Number(n)))} ${t.replace(/<[^>]+>/g, '').trim()}\n\n`)
    .replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, (_, t) => `\n- ${t.replace(/<[^>]+>/g, '').trim()}`)
    .replace(/<\/?(ul|ol)\b[^>]*>/gi, '\n\n')
    .replace(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/gi, (_, t) => `\n\n> ${t.replace(/<[^>]+>/g, '').trim()}\n\n`)
    .replace(/<\/(p|div|figure|section|table|tr)>/gi, '\n\n')
    .replace(/<\/(td|th)>/gi, ' ')
    .replace(/<[^>]+>/g, '');
  return decode(s)
    .split('\n')
    .map((l) => l.replace(/[ \t ]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// ----------------------------------------------------------------------------- language

const WORDS = {
  rw: ['ku', 'mu', 'na', 'kandi', 'ndetse', 'itorero', 'abakristo', 'iki', 'uyu', 'ubwo', 'cyane', 'kugira', 'ngo', 'umunsi', 'imana', 'bose', 'iyi', 'rya', 'cya', 'bya'],
  fr: ['le', 'la', 'les', 'des', 'du', 'et', 'pour', 'dans', 'une', 'est', 'sur', 'avec', 'au', 'aux', 'qui', 'que', 'église'],
  en: ['the', 'and', 'of', 'to', 'in', 'for', 'with', 'is', 'was', 'on', 'church', 'this', 'that', 'by', 'from'],
};
function guessLang(text) {
  const words = text.toLowerCase().split(/[^a-zà-ÿ’']+/).filter(Boolean).slice(0, 400);
  const score = Object.fromEntries(Object.entries(WORDS).map(([l, list]) => [l, words.filter((w) => list.includes(w)).length]));
  return Object.entries(score).sort((a, b) => b[1] - a[1])[0][0];
}

// ----------------------------------------------------------------------------- the new system

async function call(method, path, token, body) {
  const res = await fetch(API + path, {
    method,
    headers: { ...(body instanceof FormData ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

const TYPES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.pdf': 'application/pdf' };
const uploaded = new Map();

/** Copies one file of the old site into the new system; returns its new address, or the old one if it cannot. */
async function copyFile(url, token, oldHost) {
  if (!IMAGES || DRY) return url;
  if (uploaded.has(url)) return uploaded.get(url);
  let result = url;
  try {
    const u = new URL(url);
    const ext = (u.pathname.match(/\.[a-z0-9]+$/i) || [''])[0].toLowerCase();
    if (u.host === oldHost && TYPES[ext]) {
      const r = await fetch(url);
      if (r.ok) {
        const form = new FormData();
        form.append('file', new Blob([await r.arrayBuffer()], { type: TYPES[ext] }), `file${ext}`);
        const up = await call('POST', '/website/uploads', token, form);
        if (up.status === 201) result = up.data.url;
        else console.warn(`  picture not stored (${up.status}): ${url}`);
      }
    }
  } catch (e) {
    console.warn(`  picture not copied: ${url} (${e.message})`);
  }
  uploaded.set(url, result);
  return result;
}

async function main() {
  if (!file) throw new Error('Give the WordPress export file: node scripts/import-wordpress.js export.xml');
  const xml = fs.readFileSync(file, 'utf8');
  const siteLink = tag(xml.split('<item>')[0], 'link');
  const oldHost = siteLink ? new URL(siteLink).host : '';
  const { posts, attachments } = readExport(xml);
  console.log(`${posts.length} published posts and pages found${oldHost ? ` on ${oldHost}` : ''}.`);

  const token = DRY ? null : (await call('POST', '/auth/login', null, { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD })).data?.access_token;
  if (!DRY && !token) throw new Error('Sign-in failed: set ADMIN_EMAIL and ADMIN_PASSWORD.');

  let added = 0, skipped = 0, failed = 0;
  for (const p of posts) {
    let body = toMarkdown(p.html);
    const lang = guessLang(`${p.title} ${body}`);
    // Pictures inside the text.
    for (const m of [...body.matchAll(/!\[[^\]]*\]\((https?:[^)\s]+)\)/g)]) body = body.split(m[1]).join(await copyFile(m[1], token, oldHost));
    const thumb = p.thumbnailId && attachments.get(p.thumbnailId);
    const imageUrl = thumb ? await copyFile(thumb, token, oldHost) : undefined;
    const summary = (p.excerpt || body.replace(/[#*>![\]()-]/g, '').split('\n').find((l) => l.trim().length > 40) || '').slice(0, 280);
    const entry = {
      kind: p.type === 'post' ? 'news' : 'page',
      title: { [lang]: p.title.slice(0, 300) },
      summary: summary ? { [lang]: summary } : undefined,
      body: body ? { [lang]: body } : undefined,
      imageUrl: imageUrl && imageUrl.startsWith('/uploads/') ? imageUrl : imageUrl?.startsWith('https://') ? imageUrl : undefined,
      published: PUBLISH,
      publishedAt: p.date && !p.date.startsWith('0000') ? new Date(p.date.replace(' ', 'T') + 'Z').toISOString() : undefined,
      sourceUrl: p.link || undefined,
    };
    if (DRY) {
      console.log(`  [${entry.kind}, ${lang}] ${p.title}`);
      continue;
    }
    const r = await call('POST', '/website/entries', token, entry);
    if (r.status === 201) added++;
    else if (r.status === 400 && JSON.stringify(r.data).includes('already')) skipped++;
    else {
      failed++;
      console.warn(`  not imported (${r.status}): ${p.title}: ${JSON.stringify(r.data?.message ?? r.data)}`);
    }
  }
  if (!DRY) console.log(`${added} imported, ${skipped} already there, ${failed} failed. ${PUBLISH ? '' : 'They are drafts: check and publish them in the Website section.'}`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
