// Checks the security fixes against a running API: managing users by rank, signed chat files.
//   ADMIN_EMAIL=… ADMIN_PASSWORD=… [API=http://localhost:4000/api] node scripts/check-security-fixes.js
const API = process.env.API || 'http://localhost:4000/api';
const ORIGIN = API.replace(/\/api$/, '');
let pass = 0, fail = 0;
const check = (name, ok, extra = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? `  (${extra})` : ''}`); };

async function call(method, path, token, body, raw) {
  const form = body instanceof FormData;
  const res = await fetch(API + path, {
    method,
    headers: { ...(form || !body ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? (form ? body : JSON.stringify(body)) : undefined,
  });
  if (raw) return res;
  const text = await res.text();
  let data = null; try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data };
}
const login = async (email, password) => (await call('POST', '/auth/login', null, { email, password })).data?.access_token;

(async () => {
  const admin = await login(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
  const stamp = Date.now();
  const pw = 'Test-' + stamp + '-Aa1!';
  const mk = async (role, tag) => (await call('POST', '/users', admin, { email: `${tag}.${stamp}@fix.test`, firstName: tag, lastName: 'Test', role, password: pw })).data;
  const created = [];
  try {
    const president = await mk('CHURCH_PRESIDENT', 'president'); created.push(president.id);
    const secretary = await mk('CHURCH_SECRETARY', 'secretary'); created.push(secretary.id);
    const sec = await login(`secretary.${stamp}@fix.test`, pw);
    const pres = await login(`president.${stamp}@fix.test`, pw);

    let r = await call('PATCH', `/users/${president.id}`, sec, { email: `stolen.${stamp}@fix.test` });
    check('Secretary cannot change the president\'s email', r.status === 403, r.status);
    r = await call('PATCH', `/users/${president.id}`, sec, { isActive: false });
    check('Secretary cannot deactivate the president', r.status === 403, r.status);
    r = await call('DELETE', `/users/${president.id}`, sec);
    check('Secretary cannot delete the president', r.status === 403, r.status);
    r = await call('POST', '/users', sec, { email: `p2.${stamp}@fix.test`, firstName: 'P2', lastName: 'Test', role: 'CHURCH_PRESIDENT', password: pw });
    check('Secretary cannot create another president', r.status === 403, r.status);
    if (r.data?.id) created.push(r.data.id);
    r = await call('POST', '/users', sec, { email: `w.${stamp}@fix.test`, firstName: 'Worker', lastName: 'Test', role: 'CHURCH_WORKER', password: pw });
    check('Secretary can create a church worker', r.status === 201, r.status);
    const worker = r.data; if (worker?.id) created.push(worker.id);
    r = await call('PATCH', `/users/${worker.id}`, sec, { email: `w2.${stamp}@fix.test` });
    check('Secretary can change a worker\'s email', r.status === 200, r.status);
    r = await call('PATCH', `/users/${secretary.id}`, pres, { email: `secretary2.${stamp}@fix.test` });
    check('President can change the secretary\'s email', r.status === 200, r.status);
    r = await call('GET', '/users?pageSize=5', sec);
    check('Secretary can still list users', r.status === 200, r.status);

    // Chat attachment: upload, send, read the signed link.
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    const form = new FormData(); form.append('file', new Blob([png], { type: 'image/png' }), 'dot.png');
    r = await call('POST', '/chat/upload', sec, form);
    check('Upload returns a reference and a signed link', r.status === 201 && /^\/uploads\/chats\//.test(r.data?.url) && /^\/api\/chat\/files\//.test(r.data?.link || ''), r.status);
    const ref = r.data.url;
    const conv = (await call('POST', '/chat/conversations', sec, { participantIds: [president.id] })).data;
    r = await call('POST', '/chat/messages', sec, { conversationId: conv.id, content: 'file', attachmentUrl: ref, attachmentType: 'image/png' });
    check('Sent message carries a signed link', r.status === 201 && !!r.data?.attachmentLink, r.status);
    const msgs = (await call('GET', `/chat/conversations/${conv.id}/messages`, pres)).data;
    const link = (Array.isArray(msgs) ? msgs : msgs.items ?? []).find((m) => m.attachmentUrl === ref)?.attachmentLink;
    check('The other participant gets a signed link', !!link);
    let f = await fetch(ORIGIN + link);
    check('Signed link serves the file', f.status === 200 && f.headers.get('content-type') === 'image/png', f.status);
    f = await fetch(ORIGIN + link.replace(/sig=[^&]+/, 'sig=AAAA' + 'B'.repeat(39)));
    check('A wrong signature is refused', f.status === 404, f.status);
    f = await fetch(ORIGIN + link.replace(/exp=\d+/, 'exp=1'));
    check('An expired link is refused', f.status === 404, f.status);
    f = await fetch(ORIGIN + ref);
    check('The old public path no longer serves it', f.status === 404, f.status);
    await call('DELETE', `/chat/conversations/${conv.id}`, sec);
  } finally {
    for (const id of created.reverse()) await call('DELETE', `/users/${id}`, admin);
  }
  console.log(`\n${pass}/${pass + fail} checks passed`);
  process.exit(fail ? 1 : 0);
})();
