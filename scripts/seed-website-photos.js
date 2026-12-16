#!/usr/bin/env node
/**
 * Puts EPR's own pictures (taken from epr.rw with the church's permission) on the website:
 * the logo, the home-page slides, a "Church life" album, the partners' logos, the two church
 * businesses, and a picture for each department that has none. Run it after seed-website.js.
 *
 *   ADMIN_EMAIL=… ADMIN_PASSWORD=… [API=http://localhost:4000/api] \
 *     node scripts/seed-website-photos.js [../epr-website/public/epr] [--replace-logo]
 *
 * Pictures are uploaded like any editor's upload, so they can be changed in the admin.
 * Entries that already exist (same type and English title) are left alone, and the logo in
 * Site details is only set when there is none, unless --replace-logo is given.
 */
const fs = require('fs');
const path = require('path');

const API = process.env.API || 'http://localhost:4000/api';
const args = process.argv.slice(2);
const DIR = path.resolve(args.find((a) => !a.startsWith('--')) || path.join(__dirname, '../../epr-website/public/epr'));
const REPLACE_LOGO = args.includes('--replace-logo');

let token;
async function call(method, p, body) {
  const form = body instanceof FormData;
  const res = await fetch(API + p, {
    method,
    headers: { ...(form ? {} : { 'Content-Type': 'application/json' }), Authorization: `Bearer ${token}` },
    body: body ? (form ? body : JSON.stringify(body)) : undefined,
  });
  const text = await res.text();
  return { status: res.status, data: text ? JSON.parse(text) : null };
}

const uploaded = new Map();
async function upload(file) {
  if (uploaded.has(file)) return uploaded.get(file);
  const full = path.join(DIR, file);
  const type = file.endsWith('.png') ? 'image/png' : 'image/jpeg';
  const form = new FormData();
  form.append('file', new Blob([fs.readFileSync(full)], { type }), path.basename(file));
  const r = await call('POST', '/website/uploads', form);
  if (r.status !== 201) throw new Error(`Upload of ${file} failed: ${r.status} ${JSON.stringify(r.data)}`);
  uploaded.set(file, r.data.url);
  return r.data.url;
}

const T = (en, fr, rw) => ({ en, fr, rw });
const same = (name) => T(name, name, name);

// Captions are the titles of the stories these photos illustrate on epr.rw.
const SLIDES = [
  ['photos/news-ecd-classrooms.jpg', T('Three new early childhood classrooms open their doors', 'Trois nouvelles classes pour la petite enfance ouvrent leurs portes', 'Ibyumba bitatu bishya by’amashuri y’incuke byafunguwe')],
  ['photos/news-pplm-kabadana.jpg', T('Empowering young people and promoting self-reliance', 'Accompagner les jeunes vers l’autonomie', 'Guha urubyiruko ubushobozi no kwigira')],
  ['photos/news-aacc-youth.jpg', T('AACC regional training of young trainers on democracy, governance and human rights', 'Formation régionale AACC de jeunes formateurs : démocratie, gouvernance et droits humains', 'Amahugurwa ya AACC y’urubyiruko ku buvugizi bwa demokarasi, imiyoborere myiza n’uburenganzira bwa muntu')],
  ['photos/news-bugesera-childcare.jpg', T('Bugesera District learns from community childcare in Rwamagana', 'Le district de Bugesera s’inspire de la garde d’enfants communautaire à Rwamagana', 'Akarere ka Bugesera kigira ku kwita ku bana mu muryango i Rwamagana')],
];

const ALBUM = {
  title: T('Church life', 'La vie de l’Église', 'Ubuzima bw’Itorero'),
  summary: T('Schools, young people, communities and gatherings across the church.', 'Écoles, jeunes, communautés et rencontres dans toute l’Église.', 'Amashuri, urubyiruko, imiryango n’amateraniro mu Itorero hose.'),
  images: [
    'photos/news-ecd-classrooms.jpg',
    'photos/news-pplm-kabadana.jpg',
    'photos/news-wheels.jpg',
    'photos/news-bugesera-childcare.jpg',
    'photos/news-aacc-youth.jpg',
    'photos/news-school-leaders.jpg',
    'photos/slide-4.jpg',
    'photos/slide-1.jpg',
  ],
};

const BUSINESSES = [
  ['photos/slide-5.jpg', same('Bethany Hotel'), T('The church’s hotel on the shore of Lake Kivu.', 'L’hôtel de l’Église au bord du lac Kivu.', 'Hoteli y’Itorero iri ku nkombe z’ikiyaga cya Kivu.')],
  ['photos/slide-3.jpg', same('Kicukiro Apartments'), T('Apartments of the church in Kicukiro, Kigali.', 'Appartements de l’Église à Kicukiro, Kigali.', 'Inzu zo guturamo z’Itorero i Kicukiro, Kigali.')],
];

const PARTNERS = [
  ['AACC-CETA', 'All Africa Conference of Churches'],
  ['World-Council-of-Churches', 'World Council of Churches'],
  ['World-Communion-of-Reformed-Churches', 'World Communion of Reformed Churches'],
  ['Cevaa', 'Cevaa'],
  ['VEM', 'United Evangelical Mission (VEM)'],
  ['EMW', 'EMW'],
  ['Presbyterian-Church-USA', 'Presbyterian Church (USA)'],
  ['Kerk-Inactie', 'Kerk in Actie'],
  ['Eglise-Protestante-Unie-de-Belgique', 'Église Protestante Unie de Belgique'],
  ['RHineland-palatinate', 'Rhineland-Palatinate'],
  ['Brot', 'Brot für die Welt'],
  ['Tearfund', 'Tearfund'],
  ['The-Outreach-Foundation', 'The Outreach Foundation'],
  ['Solidarite-Protestante', 'Solidarité Protestante'],
  ['Dynamique-dans-lechange', 'Dynamique dans l’échange'],
  ['Help-Child-RW', 'Help a Child Rwanda'],
  ['Better-World', 'Better World'],
  ['Hope', 'Hope'],
  ['Nudore', 'Nudore'],
  ['APRED', 'APRED'],
  ['CorrectBook', 'CorrectBook'],
];

// Departments (English titles from seed-website.js) and the picture that suits each.
const DEPARTMENT_PHOTOS = {
  education: 'photos/news-ecd-classrooms.jpg',
  'church growth': 'photos/news-pplm-kabadana.jpg',
  'diakonia and development': 'photos/news-wheels.jpg',
  'administration and finance': 'photos/slide-1.jpg',
};

async function entries(kind) {
  const r = await call('GET', `/website/entries?kind=${kind}&limit=500`);
  return Array.isArray(r.data) ? r.data : r.data?.items ?? [];
}

async function main() {
  if (!fs.existsSync(path.join(DIR, 'logo.png'))) throw new Error(`No pictures in ${DIR}: give the folder with logo.png and photos/.`);
  token = (await (await fetch(API + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD }) })).json()).access_token;
  if (!token) throw new Error('Admin sign-in failed: set ADMIN_EMAIL and ADMIN_PASSWORD.');

  const done = [];
  const create = async (kind, have, e) => {
    if (have.has(e.title.en.toLowerCase())) return;
    const r = await call('POST', '/website/entries', { kind, published: true, ...e });
    if (r.status !== 201) throw new Error(`${e.title.en}: ${r.status} ${JSON.stringify(r.data)}`);
    done.push(`${kind}: ${e.title.en}`);
  };
  const titles = async (kind) => new Set((await entries(kind)).map((e) => (e.title?.en || '').toLowerCase()));

  // Logo in Site details.
  const settings = (await call('GET', '/website/settings')).data ?? {};
  const site = settings.site ?? settings;
  if (!site.logoUrl || REPLACE_LOGO) {
    const r = await call('PUT', '/website/settings', { logoUrl: await upload('logo.png') });
    if (r.status !== 200) throw new Error(`Logo not saved: ${r.status} ${JSON.stringify(r.data)}`);
    done.push('logo');
  } else console.log('A logo is already set; pass --replace-logo to use EPR’s.');

  const slides = await titles('slide');
  for (const [i, [file, title]] of SLIDES.entries()) await create('slide', slides, { title, imageUrl: await upload(file), sortOrder: i + 1 });

  if (!(await titles('gallery')).has(ALBUM.title.en.toLowerCase())) {
    const images = [];
    for (const f of ALBUM.images) images.push(await upload(f));
    await create('gallery', new Set(), { title: ALBUM.title, summary: ALBUM.summary, imageUrl: images[0], images });
  }

  const businesses = await titles('business');
  for (const [i, [file, title, summary]] of BUSINESSES.entries()) await create('business', businesses, { title, summary, imageUrl: await upload(file), sortOrder: i + 1 });

  const partners = await titles('partner');
  for (const [i, [file, name]] of PARTNERS.entries()) await create('partner', partners, { title: same(name), imageUrl: await upload(`partners/${file}.jpg`), sortOrder: i + 1 });

  for (const d of await entries('department')) {
    const file = DEPARTMENT_PHOTOS[(d.title?.en || '').toLowerCase()];
    if (!file || d.imageUrl) continue;
    const r = await call('PATCH', `/website/entries/${d.id}`, { imageUrl: await upload(file) });
    if (r.status !== 200) throw new Error(`${d.title.en}: ${r.status} ${JSON.stringify(r.data)}`);
    done.push(`department picture: ${d.title.en}`);
  }

  console.log(done.length ? `Added:\n  ${done.join('\n  ')}` : 'Nothing to add: the pictures are already there.');
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
