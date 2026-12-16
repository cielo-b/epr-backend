#!/usr/bin/env node
/**
 * Checks, against a running API, that each built-in role sees and does only what it should.
 *
 *   ADMIN_EMAIL=… ADMIN_PASSWORD=… [API=http://localhost:4000/api] node scripts/check-roles.js
 *
 * It needs at least two presbyteries, each with a parish, and a community in the first
 * parish (the dev seed has them). It creates throw-away accounts (…@roles.test) and test
 * records, and removes them at the end, except one paid test expense of 1,000 RWF: paid
 * expenses can never be deleted. Run it on development data only, never on the real register.
 * Sign-in is limited to 10 tries per 15 minutes: set AUTH_RATE_LIMIT on the dev API.
 * Exit code 1 if any check fails.
 */
const crypto = require('crypto');

const API = process.env.API || 'http://localhost:4000/api';
const results = [];
const cleanup = [];
let adminToken = null;

async function call(method, path, token, body) {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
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

const login = async (email, password) => (await call('POST', '/auth/login', null, { email, password })).data?.access_token;
const items = (d) => (Array.isArray(d) ? d : d?.items ?? []);
const check = (name, ok, detail = '') => results.push({ name, ok: !!ok, detail });
const denied = (s) => s === 403 || s === 404;

async function main() {
  const admin = await login(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
  if (!admin) throw new Error('Admin sign-in failed: set ADMIN_EMAIL and ADMIN_PASSWORD.');
  adminToken = admin;

  // Two presbyteries, a parish in each, a community in the first parish.
  // On an empty database (CI) they are created first and kept for later runs.
  let presbyteries = items((await call('GET', '/presbyteries', admin)).data);
  let parishes = items((await call('GET', '/parishes', admin)).data);
  const withParish = presbyteries.filter((p) => parishes.some((x) => x.presbyteryId === p.id));
  for (let i = withParish.length; i < 2; i++) {
    const pr = await call('POST', '/presbyteries', admin, { name: `Test presbytery ${i + 1}` });
    if (pr.status !== 201) throw new Error(`Could not create a test presbytery: ${pr.status}`);
    const pa = await call('POST', '/parishes', admin, { name: `Test parish ${i + 1}`, presbyteryId: pr.data.id });
    if (pa.status !== 201) throw new Error(`Could not create a test parish: ${pa.status}`);
    if (i === 0) await call('POST', '/communities', admin, { name: 'Test community', parishId: pa.data.id });
  }
  if (withParish.length < 2) {
    presbyteries = items((await call('GET', '/presbyteries', admin)).data);
    parishes = items((await call('GET', '/parishes', admin)).data);
  }
  const P1 = presbyteries.find((p) => parishes.some((x) => x.presbyteryId === p.id));
  const P2 = presbyteries.find((p) => p.id !== P1?.id && parishes.some((x) => x.presbyteryId === p.id));
  if (!P1 || !P2) throw new Error('Need two presbyteries that each have a parish.');
  const A = parishes.find((x) => x.presbyteryId === P1.id);
  const B = parishes.find((x) => x.presbyteryId === P2.id);
  const C = items((await call('GET', `/communities?parishId=${A.id}`, admin)).data)[0];
  if (!C) throw new Error(`Parish ${A.name} needs a community.`);
  // Scope checks compare what each level sees, so both parishes need someone in them.
  for (const [parish, community] of [[A, C], [B, null]]) {
    const has = items((await call('GET', `/members?parishId=${parish.id}`, admin)).data).length;
    if (!has) {
      const r = await call('POST', '/members', admin, {
        firstName: 'Test', lastName: `Member ${parish.name}`, gender: 'female', status: 'active',
        dateOfBirth: '1985-05-05', membershipDate: '2015-01-01', baptismDate: '1986-01-01',
        phone: '+250788000001', parishId: parish.id, ...(community ? { communityId: community.id } : {}),
      });
      if (r.status !== 201) throw new Error(`Could not create a test member: ${r.status} ${JSON.stringify(r.data)}`);
    }
  }

  // One throw-away account per role under test.
  const password = crypto.randomBytes(12).toString('base64url') + 'a1';
  const accounts = {
    president: { role: 'CHURCH_PRESIDENT' },
    synodAccountant: { role: 'CHURCH_ACCOUNTANT' },
    moderator: { role: 'PRESBYTERY_MODERATOR', presbyteryId: P1.id },
    presbyteryAccountant: { role: 'PRESBYTERY_ACCOUNTANT', presbyteryId: P1.id },
    pastor: { role: 'PARISH_PASTOR', parishId: A.id },
    secretary: { role: 'PARISH_SECRETARY', parishId: A.id },
    accountant: { role: 'PARISH_ACCOUNTANT', parishId: A.id },
    reverend: { role: 'REVEREND', parishId: A.id },
    elder: { role: 'ELDER', parishId: A.id },
    leader: { role: 'COMMUNITY_LEADER', communityId: C.id },
    member: { role: 'MEMBER', communityId: C.id },
  };
  const tag = Date.now().toString(36);
  const tok = {};
  for (const [key, a] of Object.entries(accounts)) {
    const r = await call('POST', '/users', admin, { ...a, email: `${key}.${tag}@roles.test`, password, firstName: 'Role', lastName: key });
    if (r.status !== 201) throw new Error(`Could not create ${key}: ${r.status} ${JSON.stringify(r.data)}`);
    a.id = r.data.id;
    cleanup.push(['DELETE', `/users/${a.id}`]);
    tok[key] = await login(`${key}.${tag}@roles.test`, password);
  }

  // ---- Seeing records: each level sees its own part of the church only ----
  const allMembers = items((await call('GET', '/members', admin)).data);
  const inP1 = allMembers.filter((m) => parishes.find((p) => p.id === m.parishId)?.presbyteryId === P1.id);
  const seen = async (who) => items((await call('GET', '/members', tok[who])).data);

  const pres = await seen('president');
  check('Church president sees every member', pres.length === allMembers.length, `${pres.length}/${allMembers.length}`);
  const mod = await seen('moderator');
  check('Moderator sees only their presbytery', mod.length === inP1.length && mod.every((m) => inP1.some((x) => x.id === m.id)), `${mod.length} of ${inP1.length}`);
  const past = await seen('pastor');
  check('Pastor sees only their parish', past.length > 0 && past.every((m) => m.parishId === A.id), `${past.length} members`);
  const lead = await seen('leader');
  check('Community leader sees only their community', lead.every((m) => m.communityId === C.id), `${lead.length} members`);
  check('Plain member cannot open the member register', denied((await call('GET', '/members', tok.member)).status));

  const other = allMembers.find((m) => m.parishId === B.id);
  if (other) {
    check('Pastor cannot open a member of another parish', denied((await call('GET', `/members/${other.id}`, tok.pastor)).status));
    check('Moderator cannot open a member of another presbytery', denied((await call('GET', `/members/${other.id}`, tok.moderator)).status));
    check('Pastor cannot edit a member of another parish', denied((await call('PATCH', `/members/${other.id}`, tok.pastor, { occupation: 'x' })).status));
  }
  const pastorParishes = items((await call('GET', '/parishes', tok.pastor)).data);
  check('Pastor sees their own parish in lists', pastorParishes.some((p) => p.id === A.id));
  const pastorContribs = items((await call('GET', '/contributions', tok.pastor)).data);
  check('Pastor sees only their parish gifts', pastorContribs.every((c) => c.parishId === A.id), `${pastorContribs.length} gifts`);

  // ---- Writing records inside and outside one's unit ----
  const newMember = { firstName: 'Scope', lastName: `Check ${tag}`, gender: 'male', status: 'active', dateOfBirth: '1990-01-01', membershipDate: '2020-01-01' };
  const inside = await call('POST', '/members', tok.pastor, { ...newMember, parishId: A.id });
  check('Pastor can register a member in their parish', inside.status === 201, inside.status);
  if (inside.status === 201) cleanup.push(['DELETE', `/members/${inside.data.id}`]);
  const outside = await call('POST', '/members', tok.pastor, { ...newMember, parishId: B.id });
  check('Pastor cannot register a member in another parish', denied(outside.status) || outside.status === 400, outside.status);
  if (outside.status === 201) cleanup.push(['DELETE', `/members/${outside.data.id}`]);
  const byLeader = await call('POST', '/members', tok.leader, { ...newMember, parishId: A.id, communityId: C.id });
  check('Community leader can register a member in their community', byLeader.status === 201, byLeader.status);
  if (byLeader.status === 201) cleanup.push(['DELETE', `/members/${byLeader.data.id}`]);
  check('Community leader cannot delete members', denied((await call('DELETE', `/members/${byLeader.data?.id ?? inside.data?.id}`, tok.leader)).status));
  check('Reverend cannot register members', denied((await call('POST', '/members', tok.reverend, { ...newMember, parishId: A.id })).status));

  // ---- Accounts and roles: nobody hands out more than they have ----
  const esc = await call('POST', '/users', tok.pastor, { email: `esc.${tag}@roles.test`, password, firstName: 'E', lastName: 'Sc', role: 'CHURCH_PRESIDENT' });
  check('Pastor cannot create a church president', denied(esc.status) || esc.status === 400, esc.status);
  if (esc.status === 201) cleanup.push(['DELETE', `/users/${esc.data.id}`]);
  const foreign = await call('POST', '/users', tok.pastor, { email: `for.${tag}@roles.test`, password, firstName: 'F', lastName: 'Or', role: 'PARISH_SECRETARY', parishId: B.id });
  check('Pastor cannot create an account in another parish', denied(foreign.status) || foreign.status === 400, foreign.status);
  if (foreign.status === 201) cleanup.push(['DELETE', `/users/${foreign.data.id}`]);
  const self = await call('PATCH', '/users/me', tok.member, { role: 'SUPERADMIN' });
  check('Member cannot change their own role', self.status === 400 || denied(self.status), self.status);
  const promote = await call('PATCH', `/users/${accounts.member.id}`, tok.leader, { role: 'PARISH_PASTOR' });
  check('Community leader cannot promote someone to pastor', denied(promote.status) || promote.status === 400, promote.status);
  const modUsers = items((await call('GET', '/users', tok.moderator)).data);
  check('Moderator sees accounts of their presbytery only', !modUsers.some((u) => u.parishId === B.id || u.presbyteryId === P2.id));
  const anyUser = items((await call('GET', '/users', admin)).data)[0];
  check('Account lists never include password hashes', anyUser && !('password' in anyUser) && !('resetToken' in anyUser));
  check('Only the system administrator grants extra permissions', denied((await call('POST', '/permissions', tok.president, { userId: accounts.member.id, resource: 'MEMBERS', action: 'VIEW' })).status));
  check('Only the system administrator manages custom roles', denied((await call('GET', '/roles', tok.president)).status));
  check('Pastor cannot change church settings', denied((await call('POST', '/settings', tok.pastor, { CURRENCY: 'USD' })).status));
  check('Pastor cannot read the activity log', denied((await call('GET', '/audit-logs', tok.pastor)).status));
  const modLog = items((await call('GET', '/audit-logs', tok.moderator)).data);
  check('Moderator reads only their presbytery activity', modLog.every((l) => !l.parishId || parishes.find((p) => p.id === l.parishId)?.presbyteryId === P1.id));

  // ---- Elders, sub-parishes and local churches ----
  if (inside.status === 201) {
    const mid = inside.data.id;
    check('Elder can update a member of their parish', (await call('PATCH', `/members/${mid}`, tok.elder, { occupation: 'Teacher' })).status === 200);
    check('Elder cannot delete members', denied((await call('DELETE', `/members/${mid}`, tok.elder)).status));
  }
  check('Elder cannot see gifts', denied((await call('GET', '/contributions', tok.elder)).status));
  check('Elder cannot create accounts', denied((await call('POST', '/users', tok.elder, { email: `el.${tag}@roles.test`, password, firstName: 'E', lastName: 'L', role: 'MEMBER', communityId: C.id })).status));

  const sub = await call('POST', '/parishes', admin, { name: `Sub-parish ${tag}`, presbyteryId: P1.id, kind: 'sub_parish', parentParishId: A.id });
  check('A sub-parish can be attached to a parish of the same presbytery', sub.status === 201, sub.status);
  if (sub.status === 201) {
    cleanup.push(['DELETE', `/parishes/${sub.data.id}`]);
    check('A sub-parish cannot depend on a parish of another presbytery', (await call('PATCH', `/parishes/${sub.data.id}`, admin, { parentParishId: B.id })).status === 400);
    check('Pastor cannot detach a sub-parish (presbytery decision)', denied((await call('PATCH', `/parishes/${sub.data.id}`, tok.pastor, { kind: 'parish' })).status));
    // A fresh sign-in picks up the new sub-parish in the pastor's part of the church.
    const pastorAgain = await login(`pastor.${tag}@roles.test`, password);
    const subMember = await call('POST', '/members', pastorAgain, { ...newMember, parishId: sub.data.id });
    check('Pastor can register members in their sub-parish', subMember.status === 201, subMember.status);
    if (subMember.status === 201) cleanup.push(['DELETE', `/members/${subMember.data.id}`]);
    const other2 = allMembers.find((m) => m.parishId === B.id);
    check('Sub-parish does not widen the pastor beyond it', !other2 || denied((await call('GET', `/members/${other2.id}`, pastorAgain)).status));
  }

  const lc = await call('POST', '/local-churches', tok.pastor, { name: `Chapel ${tag}`, parishId: A.id });
  check('Pastor can add a local church to their parish', lc.status === 201 && /-L\d\d$/.test(lc.data?.code ?? ''), `${lc.status} ${lc.data?.code ?? ''}`);
  if (lc.status === 201) cleanup.push(['DELETE', `/local-churches/${lc.data.id}`]);
  check('Pastor cannot add a local church to another parish', denied((await call('POST', '/local-churches', tok.pastor, { name: 'X', parishId: B.id })).status));
  check('Community leader cannot add local churches', denied((await call('POST', '/local-churches', tok.leader, { name: 'X', parishId: A.id })).status));
  if (lc.status === 201) {
    const otherLc = await call('POST', '/local-churches', admin, { name: `Far chapel ${tag}`, parishId: B.id });
    if (otherLc.status === 201) cleanup.push(['DELETE', `/local-churches/${otherLc.data.id}`]);
    check('A community cannot join a local church of another parish', (await call('PATCH', `/communities/${C.id}`, admin, { localChurchId: otherLc.data?.id })).status === 400);
  }

  // ---- Member self-service ----
  if (inside.status === 201) {
    const mid = inside.data.id;
    const link = await call('PATCH', `/users/${accounts.member.id}`, admin, { memberId: mid });
    check('Staff can link an account to its member record', link.status === 200, link.status);
    const mine = await call('GET', '/me/member', tok.member);
    check('Member sees their own record', mine.status === 200 && mine.data?.member?.membershipNumber === inside.data.membershipNumber, mine.status);
    check('Own record hides internal notes and national ID', mine.status === 200 && !('notes' in mine.data.member) && !('nationalId' in mine.data.member));
    check('Member can correct their phone', (await call('PATCH', '/me/member', tok.member, { phone: '+250788000000' })).status === 200);
    const audience = { targetType: 'parish', targetId: A.id, audience: 'members' };
    const before = (await call('POST', '/broadcasts/preview', tok.pastor, audience)).data?.optedOut ?? 0;
    check('Member can stop text messages from the church', (await call('PATCH', '/me/member', tok.member, { smsOptOut: true })).status === 200);
    const after = (await call('POST', '/broadcasts/preview', tok.pastor, audience)).data?.optedOut ?? 0;
    check('Messages to the parish skip a member who opted out', after === before + 1, `${before} → ${after}`);
    check('Member cannot change their own name or status', (await call('PATCH', '/me/member', tok.member, { firstName: 'X', status: 'deceased' })).status === 400);
    check('Member can open a giving statement', (await call('GET', `/me/member/statement?year=${new Date().getFullYear()}`, tok.member)).status === 200);
    check('An account without a member link gets no record', (await call('GET', '/me/member', tok.pastor)).status === 404);
    check('A member record cannot have two sign-ins', (await call('PATCH', `/users/${accounts.leader.id}`, admin, { memberId: mid })).status === 409);
    check('A member without email cannot be invited', (await call('POST', `/members/${mid}/account`, tok.pastor, {})).status === 400);
    check('Elder cannot give sign-ins', denied((await call('POST', `/members/${mid}/account`, tok.elder, {})).status));
    const far = allMembers.find((m) => m.parishId === B.id);
    if (far) check('Pastor cannot give a sign-in to a member of another parish', [403, 404].includes((await call('POST', `/members/${far.id}/account`, tok.pastor, {})).status));
    // Personal data rights.
    const myData = await call('GET', '/me/data', tok.member);
    check('Member can download everything held about them', myData.status === 200 && myData.data?.member?.id === mid && !('password' in (myData.data?.account || {})), myData.status);
    const dr = await call('POST', '/me/data-requests', tok.member, { type: 'correction', details: 'My date of baptism is wrong.' });
    check('Member can make a data-protection request', dr.status === 201 && !!dr.data?.dueDate, dr.status);
    check('A second open request of the same kind is refused', (await call('POST', '/me/data-requests', tok.member, { type: 'correction', details: 'Again please.' })).status === 400);
    if (dr.data?.id) {
      const open = await call('GET', '/data-requests?status=open&page=1', tok.pastor);
      check('The pastor sees the request', (open.data?.items || []).some((r) => r.id === dr.data.id));
      check('Elders cannot handle data requests', denied((await call('GET', '/data-requests?page=1', tok.elder)).status));
      check('A request cannot be closed without an answer', (await call('PATCH', `/data-requests/${dr.data.id}`, tok.pastor, { status: 'completed' })).status === 400);
      check('The pastor answers and closes it', (await call('PATCH', `/data-requests/${dr.data.id}`, tok.pastor, { status: 'completed', response: 'Corrected from the baptism register.' })).status === 200);
      const back = await call('GET', '/me/data-requests', tok.member);
      check('The member sees the answer', (back.data || []).some((r) => r.id === dr.data.id && r.status === 'completed' && r.response));
    }

    // Giving by phone (test provider: numbers ending in 9 are declined).
    const wait = async (id) => {
      for (let i = 0; i < 20; i++) {
        const s = await call('GET', `/me/member/give/${id}`, tok.member);
        if (s.data?.status !== 'pending') return s.data;
        await new Promise((r) => setTimeout(r, 750));
      }
      return null;
    };
    const give = await call('POST', '/me/member/give', tok.member, { amount: 1500, type: 'offering', phone: '0788 123 456' });
    check('Member can give from their phone', give.status === 201 && give.data?.status === 'pending', give.status);
    if (give.data?.id) {
      const done = await wait(give.data.id);
      check('An approved payment becomes a gift with a receipt', done?.status === 'succeeded' && !!done?.receiptNumber, done?.status);
      if (done?.contributionId) {
        cleanup.push(['DELETE', `/contributions/${done.contributionId}`]);
        const g = await call('GET', `/contributions/${done.contributionId}`, tok.accountant);
        check('The gift lands in the member’s parish books as mobile money', g.status === 200 && g.data.paymentMethod === 'mobile_money' && g.data.parishId === A.id && g.data.memberId === mid);
      }
      check('Others cannot follow someone’s payment', (await call('GET', `/me/member/give/${give.data.id}`, tok.pastor)).status === 404);
    }
    const declined = await call('POST', '/me/member/give', tok.member, { amount: 1500, type: 'offering', phone: '0788123459' });
    if (declined.data?.id) check('A declined payment records no gift', (await wait(declined.data.id))?.status === 'failed');
    check('A wrong phone number is refused', (await call('POST', '/me/member/give', tok.member, { amount: 1500, type: 'offering', phone: '12345' })).status === 400);
    check('Elder cannot see mobile money payments', denied((await call('GET', '/payments', tok.elder)).status));
    await call('PATCH', `/users/${accounts.member.id}`, admin, { memberId: null });
  }
  check('Accounts without a member link cannot give from My church', (await call('POST', '/me/member/give', tok.pastor, { amount: 1500, type: 'offering', phone: '0788123456' })).status === 400);

  // ---- Annual report for RGB ----
  {
    const y = new Date().getFullYear();
    const all = await call('GET', `/reports/annual?year=${y}`, admin);
    check('The Synod gets the full annual report', all.status === 200 && (all.data?.tables || []).length >= 9, all.status);
    const pr = await call('GET', `/reports/annual?year=${y}`, tok.pastor);
    const org = Object.fromEntries((pr.data?.tables?.[0]?.rows || []).map((r) => [r[0], r[1]]));
    check('A pastor’s annual report covers their parish only', pr.status === 200 && org['Presbyteries'] === 1 && org['Parishes'] >= 1 && org['Parishes'] <= 3, JSON.stringify(org));
    check('Elders cannot produce the annual report', denied((await call('GET', `/reports/annual?year=${y}`, tok.elder)).status));
    check('Community leaders cannot produce the annual report', denied((await call('GET', `/reports/annual?year=${y}`, tok.leader)).status));
    const pdf = await fetch(`${API}/reports/annual?year=${y}&format=pdf`, { headers: { Authorization: `Bearer ${tok.moderator}` } });
    check('The annual report downloads as PDF', pdf.status === 200 && pdf.headers.get('content-type') === 'application/pdf');
    check('A bad year is refused', (await call('GET', '/reports/annual?year=12', admin)).status === 400);
  }

  // ---- Messages to whole units ----
  {
    const text = `Role check ${tag}: choir practice moves to Saturday 3 pm.`;
    const pv = await call('POST', '/broadcasts/preview', tok.pastor, { targetType: 'parish', targetId: A.id, audience: 'both', text });
    check('Pastor sees how many people a parish message reaches', pv.status === 201 && typeof pv.data?.phones === 'number' && pv.data.segments === 1, pv.status);
    check('Pastor cannot message another parish', denied((await call('POST', '/broadcasts', tok.pastor, { targetType: 'parish', targetId: B.id, audience: 'members', text })).status));
    check('Pastor cannot message the whole presbytery', denied((await call('POST', '/broadcasts', tok.pastor, { targetType: 'presbytery', targetId: P1.id, audience: 'members', text })).status));
    check('Community leader cannot message the parish', denied((await call('POST', '/broadcasts', tok.leader, { targetType: 'parish', targetId: A.id, audience: 'members', text })).status));
    check('Parish accountant cannot send messages', denied((await call('POST', '/broadcasts/preview', tok.accountant, { targetType: 'parish', targetId: A.id, audience: 'members' })).status));
    check('Elder cannot send messages', denied((await call('POST', '/broadcasts/preview', tok.elder, { targetType: 'parish', targetId: A.id, audience: 'members' })).status));
    check('Only accounts can be told in the app', (await call('POST', '/broadcasts', tok.moderator, { targetType: 'presbytery', targetId: P1.id, audience: 'members', sms: false, inApp: true, text })).status === 400);
    const sent = await call('POST', '/broadcasts', tok.moderator, { targetType: 'presbytery', targetId: P1.id, audience: 'accounts', sms: false, inApp: true, text });
    check('Moderator can tell every account in the presbytery in the app', sent.status === 201, sent.status);
    if (sent.data?.id) {
      cleanup.push(['DELETE', `/broadcasts/${sent.data.id}`]);
      await new Promise((r) => setTimeout(r, 1500));
      const got = await call('GET', '/notifications', tok.pastor);
      const items = Array.isArray(got.data) ? got.data : got.data?.items || [];
      check('People in the presbytery receive it', items.some((n) => String(n.message).includes(tag)));
      const hist = await call('GET', '/broadcasts?page=1', tok.moderator);
      check('The message is in the presbytery’s history', (hist.data?.items || []).some((m) => m.id === sent.data.id));
      check('A parish does not see the presbytery office’s message history', (await call('GET', `/broadcasts/${sent.data.id}`, tok.pastor)).status === 404);
    }
  }

  // ---- Budgets ----
  {
    const year = new Date().getFullYear() + 1;
    const lines = [
      { direction: 'income', category: 'tithe', amount: 2000000 },
      { direction: 'expense', category: 'salaries', amount: 1200000 },
    ];
    const saved = await call('PUT', '/budgets', tok.accountant, { year, parishId: A.id, lines });
    check('Parish accountant can draft the parish budget', saved.status === 200 && saved.data?.budget?.status === 'draft', saved.status);
    const bid = saved.data?.budget?.id;
    if (bid) cleanup.push(['DELETE', `/budgets/${bid}`]);
    check('A budget line must be a known kind', (await call('PUT', '/budgets', tok.accountant, { year, parishId: A.id, lines: [{ direction: 'income', category: 'salaries', amount: 1 }] })).status === 400);
    check('Parish accountant cannot budget another parish', denied((await call('PUT', '/budgets', tok.accountant, { year, parishId: B.id, lines })).status));
    check('Parish accountant cannot budget the presbytery office', denied((await call('PUT', '/budgets', tok.accountant, { year, presbyteryId: P1.id, lines })).status));
    if (bid) {
      check('Parish accountant cannot approve a budget', denied((await call('POST', `/budgets/${bid}/approve`, tok.accountant)).status));
      const ok = await call('POST', `/budgets/${bid}/approve`, tok.pastor);
      check('Pastor approves the parish budget', ok.status === 201 && ok.data?.budget?.status === 'approved', ok.status);
      check('Parish accountant cannot delete an approved budget', denied((await call('DELETE', `/budgets/${bid}`, tok.accountant)).status));
    }
    const ov = await call('GET', `/budgets/overview?year=${year}`, tok.moderator);
    const rows = ov.data || [];
    check('Moderator sees the budgets of their presbytery only', ov.status === 200 && rows.some((r) => r.parishId === A.id && r.status === 'approved') && !rows.some((r) => r.parishId === B.id) && !rows.some((r) => r.kind === 'synod'));
    check('Elder cannot see budgets', denied((await call('GET', `/budgets/overview?year=${year}`, tok.elder)).status));
  }

  // ---- Remittances ----
  {
    const now = new Date();
    const rem = { parishId: A.id, year: now.getFullYear(), month: now.getMonth() + 1, amount: 5000, method: 'mobile_money', sentDate: now.toISOString().slice(0, 10) };
    const sent = await call('POST', '/remittances', tok.accountant, rem);
    check('Parish accountant records the share sent to the presbytery', sent.status === 201, sent.status);
    const rid = sent.data?.id;
    if (rid) cleanup.push(['DELETE', `/remittances/${rid}`]);
    check('Parish accountant cannot record for another parish', denied((await call('POST', '/remittances', tok.accountant, { ...rem, parishId: B.id })).status));
    check('Pastor cannot record a presbytery’s remittance', denied((await call('POST', '/remittances', tok.pastor, { ...rem, parishId: undefined, presbyteryId: P1.id })).status));
    if (rid) {
      check('The sending parish cannot confirm its own remittance', denied((await call('POST', `/remittances/${rid}/confirm`, tok.accountant)).status));
      const st = await call('GET', `/remittances?year=${rem.year}&month=${rem.month}`, tok.presbyteryAccountant);
      const rowA = (st.data?.parishes || []).find((p) => p.id === A.id);
      check('The presbytery sees what each parish owes and sent', st.status === 200 && rowA && rowA.sent >= 5000 && rowA.waiting >= 1);
      check('The presbytery confirms it received the money', (await call('POST', `/remittances/${rid}/confirm`, tok.presbyteryAccountant)).status === 201);
      check('A confirmed remittance cannot be withdrawn by the parish', denied((await call('DELETE', `/remittances/${rid}`, tok.accountant)).status));
    }
    check('Only the Synod sets the shares', denied((await call('PUT', '/remittances/rates', tok.presbyteryAccountant, { parishRate: 50, presbyteryRate: 50, kinds: ['tithe'] })).status));
  }

  // ---- Leaders are accounts ----
  {
    const before = (await call('GET', `/presbyteries/${P1.id}`, admin)).data;
    const comm = (await call('GET', `/communities/${C.id}`, admin)).data;
    const setP = await call('PATCH', `/presbyteries/${P1.id}`, admin, { leaderId: accounts.moderator.id });
    check('Presbytery leader can be chosen from its accounts', setP.status === 200 && setP.data?.leaderName === 'Role moderator', `${setP.status} ${setP.data?.leaderName}`);
    check('A Synod account is not a presbytery leader', (await call('PATCH', `/presbyteries/${P1.id}`, admin, { leaderId: accounts.president.id })).status === 400);
    const setC = await call('PATCH', `/communities/${C.id}`, tok.pastor, { leaderId: accounts.leader.id });
    check('Pastor can make a community leader of an account', setC.status === 200 && setC.data?.leaderName === 'Role leader', `${setC.status}`);
    check('Pastor cannot pick an account outside their part of the church', (await call('PATCH', `/communities/${C.id}`, tok.pastor, { leaderId: accounts.moderator.id })).status === 400);
    const people = await call('GET', `/users/people?presbyteryId=${P1.id}`, tok.pastor);
    const ids = (people.data || []).map((p) => p.id);
    check('People list shows the pastor only their own part', people.status === 200 && ids.includes(accounts.leader.id) && !ids.includes(accounts.moderator.id), people.status);
    check('Plain member cannot list people', denied((await call('GET', `/users/people?presbyteryId=${P1.id}`, tok.member)).status));
    await call('PATCH', `/presbyteries/${P1.id}`, admin, { leaderId: null, leaderName: before.leaderName ?? '', leaderEmail: before.leaderEmail ?? null, leaderPhone: before.leaderPhone ?? '' });
    await call('PATCH', `/communities/${C.id}`, admin, { leaderId: null, leaderName: comm.leaderName ?? '', leaderEmail: comm.leaderEmail ?? null, leaderPhone: comm.leaderPhone ?? '' });
  }

  // ---- Reports and downloads ----
  {
    const y = new Date().getFullYear();
    const q = `from=${y}-01-01&to=${y}-12-31`;
    check('Plain member cannot read the finance report', denied((await call('GET', `/reports/finance?${q}`, tok.member)).status));
    check('Elder cannot read the finance report', denied((await call('GET', `/reports/finance?${q}`, tok.elder)).status));
    const pf = await call('GET', `/reports/membership?${q}`, tok.pastor);
    const names = (pf.data?.tables?.[0]?.rows || []).map((r) => r[0]);
    check('Pastor’s membership report covers only their parish', pf.status === 200 && names.length >= 1 && names.every((n) => n === A.name || n.startsWith('Sub-parish')), names.join(', '));
    const pdf = await fetch(`${API}/reports/membership?${q}&format=pdf`, { headers: { Authorization: `Bearer ${tok.pastor}` } });
    check('Reports download as PDF', pdf.status === 200 && pdf.headers.get('content-type') === 'application/pdf');
    check('A reversed period is refused', (await call('GET', `/reports/sacraments?from=${y}-12-31&to=${y}-01-01`, admin)).status === 400);
    const anyGift = items((await call('GET', '/contributions', admin)).data)[0];
    if (anyGift) check('Plain member cannot download someone’s receipt', denied((await call('GET', `/contributions/${anyGift.id}/receipt.pdf`, tok.member)).status));
  }

  // ---- Document drive ----
  {
    const up = async (token, name, body, parentId) => {
      const fd = new FormData();
      fd.append('file', new Blob([body], { type: 'application/pdf' }), name);
      if (parentId) fd.append('parentId', parentId);
      const r = await fetch(`${API}/drive/files`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: fd });
      return { status: r.status, data: await r.json().catch(() => null) };
    };
    const file = await up(tok.pastor, `Minutes ${tag}.pdf`, '%PDF-1.4 test');
    check('Anyone can keep a file in their own drive', file.status === 201, file.status);
    const fid = file.data?.id;
    if (fid) {
      check('Others cannot open a file that is not shared', (await call('GET', `/drive/items/${fid}/download`, tok.member)).status === 404);
      check('A web page cannot be uploaded', (await up(tok.pastor, 'page.html', '<script>1</script>')).status === 400);
      check('Pastor cannot share with another presbytery', (await call('POST', `/drive/items/${fid}/shares`, tok.pastor, { targetType: 'presbytery', targetId: B.presbyteryId })).status === 400);
      const sh = await call('POST', `/drive/items/${fid}/shares`, tok.pastor, { targetType: 'parish', targetId: A.id });
      check('Pastor can share a file with their whole parish', sh.status === 201, sh.status);
      const seen = await call('GET', '/drive/items?view=shared', tok.member);
      check('Everyone in the parish sees it under Shared with me', (seen.data?.items || []).some((i) => i.id === fid));
      check('They can download it', (await call('GET', `/drive/items/${fid}/download`, tok.member)).status === 200);
      check('Viewers cannot delete it', [403, 404].includes((await call('DELETE', `/drive/items/${fid}`, tok.member)).status));
      check('Viewers cannot rename it', (await call('PATCH', `/drive/items/${fid}`, tok.member, { name: 'x.pdf' })).status === 403);
      const far = await call('GET', '/drive/items?view=shared', tok.moderator);
      check('People outside the parish do not see it', !(far.data?.items || []).some((i) => i.id === fid));
      const folder = await call('POST', '/drive/folders', tok.pastor, { name: `Council ${tag}` });
      await call('POST', `/drive/items/${folder.data.id}/shares`, tok.pastor, { targetType: 'user', targetId: accounts.leader.id, role: 'edit' });
      const inside = await up(tok.leader, 'Report.pdf', '%PDF-1.4 x', folder.data.id);
      check('An editor can add files to a shared folder; the folder owner keeps them', inside.status === 201 && inside.data?.ownerId === accounts.pastor.id, inside.status);
      check('A person outside the folder cannot add to it', (await up(tok.member, 'x.pdf', '%PDF', folder.data.id)).status === 404);
      check('Deleting a folder removes what is inside', (await call('DELETE', `/drive/items/${folder.data.id}`, tok.pastor)).data?.removed === 2);
      await call('DELETE', `/drive/items/${fid}`, tok.pastor);
    }
  }

  // ---- Money: who records, who approves ----
  const exp = { category: 'supplies', description: `Role check ${tag}`, amount: 1000, date: new Date().toISOString().slice(0, 10), parishId: A.id };
  const byAccountant = await call('POST', '/expenses', tok.accountant, exp);
  check('Parish accountant can request an expense', byAccountant.status === 201, byAccountant.status);
  if (byAccountant.status === 201) {
    const id = byAccountant.data.id;
    cleanup.push(['DELETE', `/expenses/${id}`]);
    check('Parish accountant cannot approve expenses', denied((await call('PATCH', `/expenses/${id}/approve`, tok.accountant)).status));
    check('Parish secretary cannot approve expenses', denied((await call('PATCH', `/expenses/${id}/approve`, tok.secretary)).status));
    const ok = await call('PATCH', `/expenses/${id}/approve`, tok.pastor);
    check('Pastor can approve a parish expense', ok.status === 200, ok.status);
    check('Pastor cannot mark it paid (no payment right)', denied((await call('PATCH', `/expenses/${id}/pay`, tok.pastor, { method: 'cash' })).status));
    const paid = await call('PATCH', `/expenses/${id}/pay`, tok.accountant, { method: 'cash' });
    check('Parish accountant can record the payment', paid.status === 200, paid.status);
    check('A paid expense cannot be deleted', (await call('DELETE', `/expenses/${id}`, admin)).status >= 400);
  }
  const own = await call('POST', '/expenses', tok.pastor, exp);
  if (own.status === 201) {
    cleanup.push(['DELETE', `/expenses/${own.data.id}`]);
    check('Pastor cannot approve their own request', denied((await call('PATCH', `/expenses/${own.data.id}/approve`, tok.pastor)).status) || (await call('PATCH', `/expenses/${own.data.id}/approve`, tok.pastor)).status === 400);
  }
  check('Plain member cannot see gifts', denied((await call('GET', '/contributions', tok.member)).status));
  check('Plain member cannot see expenses', denied((await call('GET', '/expenses', tok.member)).status));
  check('Presbytery accountant cannot approve expenses', denied((await call('PATCH', `/expenses/${own.data?.id ?? '00000000-0000-0000-0000-000000000000'}/approve`, tok.presbyteryAccountant)).status));
  check('Church accountant cannot create accounts', denied((await call('POST', '/users', tok.synodAccountant, { email: `acc.${tag}@roles.test`, password, firstName: 'A', lastName: 'C', role: 'MEMBER', communityId: C.id })).status));

  // ---- Sacraments ----
  const target = past[0];
  if (target) {
    const sac = await call('POST', '/sacraments', tok.reverend, { type: 'baptism', memberId: target.id, parishId: A.id, date: new Date().toISOString().slice(0, 10), location: 'Role check' });
    check('Reverend can record a sacrament in their parish', sac.status === 201, sac.status);
    if (sac.status === 201) cleanup.push(['DELETE', `/sacraments/${sac.data.id}`]);
    check('Community leader cannot record sacraments', denied((await call('POST', '/sacraments', tok.leader, { type: 'baptism', memberId: target.id, parishId: A.id, date: '2026-01-01' })).status));
  }
}

main()
  .catch((err) => check('Test run', false, err.message))
  .finally(async () => {
    const admin = adminToken;
    for (const [m, p] of cleanup.reverse()) if (admin) await call(m, p, admin).catch(() => undefined);
    const failed = results.filter((r) => !r.ok);
    for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail !== '' ? `  (${r.detail})` : ''}`);
    console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
    process.exit(failed.length ? 1 : 0);
  });
