#!/usr/bin/env node
/**
 * Puts starter content on an empty website: an About page, the seven presbyteries and the
 * departments, as drafts-turned-published so the site has a shape. The texts are short
 * factual outlines meant to be replaced by EPR's own words in the admin (Website section),
 * or by their real pages through scripts/import-wordpress.js.
 *
 *   ADMIN_EMAIL=… ADMIN_PASSWORD=… [API=http://localhost:4000/api] node scripts/seed-website.js
 *
 * Entries that already exist (same type and address) are left alone.
 */
const API = process.env.API || 'http://localhost:4000/api';

async function call(method, path, token, body) {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, data: text ? JSON.parse(text) : null };
}

const T = (en, fr, rw) => ({ en, fr, rw });

const ABOUT = {
  kind: 'page',
  sortOrder: 1,
  title: T('About us', 'À propos', 'Abo turi bo'),
  summary: T(
    'A Protestant church in the Reformed tradition, serving Rwanda since 1907.',
    'Une Église protestante de tradition réformée, au service du Rwanda depuis 1907.',
    'Itorero ry’Abaporotesitanti ryo mu muco w’Ivugurura, rikorera u Rwanda kuva mu 1907.',
  ),
  body: T(
    '## Our story\n\nThe church began in 1907, when missionaries of the German Bethel mission founded the first Protestant stations in Rwanda. Today the General Synod in Kigali leads seven presbyteries, their parishes and the basic ecclesial communities where members meet each week.\n\n## How the church is organised\n\n- **General Synod**: the highest body, led by the President and Legal Representative.\n- **Presbyteries**: seven regional bodies, each led by a moderator.\n- **Parishes and communities**: where worship, teaching and care happen.\n\n*Starter text: replace it with the church’s own words in the Website section of the EPR system.*',
    '## Notre histoire\n\nL’Église est née en 1907, lorsque des missionnaires de la mission allemande de Bethel ont fondé les premières stations protestantes au Rwanda. Aujourd’hui, le Synode général à Kigali dirige sept presbytères, leurs paroisses et les communautés ecclésiales de base où les membres se réunissent chaque semaine.\n\n## Organisation\n\n- **Synode général** : l’instance suprême, conduite par le Président et Représentant légal.\n- **Presbytères** : sept instances régionales, chacune conduite par un modérateur.\n- **Paroisses et communautés** : lieux du culte, de l’enseignement et de l’entraide.\n\n*Texte provisoire : à remplacer par les mots de l’Église dans la section Site web du système EPR.*',
    '## Amateka yacu\n\nItorero ryatangiye mu 1907, ubwo abamisiyoneri b’umuryango w’ivugabutumwa w’Abadage wa Bethel bashingaga sitasiyo za mbere z’Abaporotesitanti mu Rwanda. Uyu munsi Sinodi Nkuru i Kigali iyobora indembo zirindwi, paruwasi zazo n’amatorero y’ibanze abakristo bahuriramo buri cyumweru.\n\n## Imiterere y’Itorero\n\n- **Sinodi Nkuru**: urwego rukuru, ruyoborwa na Perezida akaba n’Umuvugizi w’amategeko.\n- **Indembo**: inzego zirindwi z’uturere, buri rumwe ruyoborwa na Moderateri.\n- **Paruwasi n’amatorero y’ibanze**: aho gusenga, kwigisha no gufashanya bibera.\n\n*Inyandiko y’agateganyo: isimbuze amagambo y’Itorero mu gice cy’Urubuga cya sisitemu ya EPR.*',
  ),
};

const PRESBYTERIES = ['Kigali', 'Remera', 'Rubengera', 'Gisenyi', 'Zinga', 'Kirinda', 'Gitarama'];

const DEPARTMENTS = [
  [T('Church Growth', 'Croissance de l’Église', 'Iterambere ry’Itorero'), T('Evangelism, mission and the life of the basic ecclesial communities.', 'Évangélisation, mission et vie des communautés ecclésiales de base.', 'Ivugabutumwa, ubutumwa n’ubuzima bw’amatorero y’ibanze.')],
  [T('Education', 'Éducation', 'Uburezi'), T('The church’s schools, from early childhood centres to secondary schools.', 'Les écoles de l’Église, des centres de la petite enfance aux écoles secondaires.', 'Amashuri y’Itorero, kuva ku marerero kugeza ku mashuri yisumbuye.')],
  [T('Health', 'Santé', 'Ubuzima'), T('Hospitals, health centres and community health work.', 'Hôpitaux, centres de santé et santé communautaire.', 'Ibitaro, ibigo nderabuzima n’ubuzima bw’abaturage.')],
  [T('Diakonia and Development', 'Diaconie et développement', 'Diyakoniya n’Iterambere'), T('Care for vulnerable families, livelihoods and community projects.', 'Soutien aux familles vulnérables, moyens de subsistance et projets communautaires.', 'Gufasha imiryango itishoboye, imibereho n’imishinga y’abaturage.')],
  [T('Administration and Finance', 'Administration et finances', 'Ubutegetsi n’Imari'), T('Staff, property and the church’s accounts.', 'Personnel, patrimoine et comptes de l’Église.', 'Abakozi, umutungo n’imari y’Itorero.')],
];

async function main() {
  const token = (await call('POST', '/auth/login', null, { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD })).data?.access_token;
  if (!token) throw new Error('Admin sign-in failed: set ADMIN_EMAIL and ADMIN_PASSWORD.');
  const existing = new Set();
  for (const kind of ['page', 'presbytery', 'department']) {
    const r = await call('GET', `/website/entries?kind=${kind}&limit=500`, token);
    for (const e of Array.isArray(r.data) ? r.data : r.data?.items ?? []) existing.add(`${kind}:${(e.title.en || '').toLowerCase()}`);
  }
  const register = (await call('GET', '/presbyteries', token)).data;
  const registerList = Array.isArray(register) ? register : register?.items ?? [];

  const entries = [
    ABOUT,
    ...PRESBYTERIES.map((name, i) => {
      const linked = registerList.find((p) => p.name.toLowerCase().includes(name.toLowerCase()));
      return {
        kind: 'presbytery',
        sortOrder: i + 1,
        title: T(`${name} Presbytery`, `Presbytère de ${name}`, `Ururembo rwa ${name}`),
        summary: T(`One of the seven presbyteries of the church.`, `L’un des sept presbytères de l’Église.`, `Rumwe mu ndembo zirindwi z’Itorero.`),
        presbyteryId: linked?.id,
      };
    }),
    ...DEPARTMENTS.map(([title, summary], i) => ({ kind: 'department', sortOrder: i + 1, title, summary })),
  ];

  let added = 0;
  for (const e of entries) {
    if (existing.has(`${e.kind}:${e.title.en.toLowerCase()}`)) continue;
    const r = await call('POST', '/website/entries', token, { ...e, published: true });
    if (r.status !== 201) throw new Error(`${e.title.en}: ${r.status} ${JSON.stringify(r.data)}`);
    added++;
  }
  console.log(`${added} entries added, ${entries.length - added} already there.`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
