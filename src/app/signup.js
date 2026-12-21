/* app/signup */
(()=>{
/* New staff create an account from the sign-in page. People who already have an account use Sign in
   on a new phone, and the admin confirms it is them the same way. Their device is already signed in to the
   server on its own (no email code), so the request goes straight to the admin. On the Staff page
   the admin links each new account to a staff record, a role and access; from then on that device
   shares its work with the server whenever it has internet, and the person sets their own PIN. */
const U = B.ui, E = B.esc, SB = B.supa, KEY = 'bandachi-signup';
const ls = { get: () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } }, set: v => { try { v == null ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, JSON.stringify(v)); } catch {} } };
const wait = ms => new Promise(r => setTimeout(r, ms));
const first = n => String(n || '').trim().split(/\s+/)[0] || '';
const S = (B.signup = { waiting: [] });
S.mine = () => ls.get();

// ---- on the sign-in page ----------------------------------------------------------------
S.entry = () => {
  if (!SB.config()) return '';
  const m = S.mine();
  return m ? `<div class="su-entry"><p class="muted" style="margin:0 0 8px">${m.kind === 'existing' ? 'Sign-in' : 'Account'} request for <b>${E(m.name)}</b> is with the admin.</p><button class="btn dark sm su-open">See my request</button></div>`
    : `<div class="su-entry"><p class="muted" style="margin:0 0 8px">New at Bandachi and not on the list?</p><button class="btn dark su-new">${B.ic('plus')}Create an account</button>
      <p class="muted" style="margin:14px 0 8px">Already have an account?</p><button class="btn ghost su-in">${B.ic('lock')}Sign in</button></div>`;
};

let timer = null, gen = 0;
const stop = () => { clearTimeout(timer); timer = null; gen++; };

S.bind = (host, pick, who) => {
  const back = () => { stop(); pick(); };
  const page = html => { stop(); host.onkey = null; host.innerHTML = `<button class="btn ghost sm back">${B.ic('arrow')}Back</button>${html}`; U.$('.back', host).onclick = back; };

  const form = (m = {}, kind = m.kind || 'new') => {
    const old = kind === 'existing', label = old ? 'Ask the admin to let me in' : 'Send to the admin';
    const head = old ? `<h1>Sign in on this phone</h1><p class="muted">Type your name and phone number as the admin has them. The admin confirms it is you, then your work comes to this phone and you sign in with your usual PIN.</p>`
      : `<h1>Create your account</h1><p class="muted">Type your details and send them to the admin. The admin links your account to your staff record, then you choose your own PIN.</p>`;
    page(`${head}
      <div class="form su-form" style="text-align:left;margin-top:14px"><div class="f wide"><label for="su-name">Full name</label><input id="su-name" autocomplete="name" maxlength="80" value="${E(m.name || '')}"></div>
      <div class="f wide"><label for="su-phone">Phone number</label><input id="su-phone" inputmode="tel" autocomplete="tel" maxlength="30" value="${E(m.phone || '')}" placeholder="e.g. 097 000 0000"></div>
      ${old ? '' : `<div class="f wide"><label for="su-job">Job title</label><input id="su-job" maxlength="60" value="${E(m.job || '')}" placeholder="e.g. Driver"></div>`}</div>
      <p class="msg" aria-live="polite" style="min-height:20px;color:var(--bad);margin:8px 0 0"></p>
      <button class="btn dark su-send" style="margin-top:6px">${label}</button>
      ${old ? `<p class="muted" style="margin:14px 0 0;font-size:13px">New at Bandachi? <a href="#" class="su-swap">Create an account</a></p>` : `<p class="muted" style="margin:14px 0 0;font-size:13px">Already have an account? <a href="#" class="su-swap">Sign in</a></p>`}`);
    const msg = U.$('.msg', host), go = U.$('.su-send', host);
    U.$('.su-swap', host).onclick = e => { e.preventDefault(); form({ name: U.$('#su-name', host).value, phone: U.$('#su-phone', host).value }, old ? 'new' : 'existing'); };
    U.$('#su-name', host).focus();
    go.onclick = async () => {
      const name = U.$('#su-name', host).value.trim().replace(/\s+/g, ' '), phone = U.$('#su-phone', host).value.trim(), job = old ? '' : U.$('#su-job', host).value.trim();
      if (name.length < 2) { msg.textContent = 'Type your full name.'; return U.shake(U.$('#su-name', host)); }
      if (old && phone.replace(/\D/g, '').length < 6) { msg.textContent = 'Type your phone number, so the admin knows it is you.'; return U.shake(U.$('#su-phone', host)); }
      if (navigator.onLine === false) { msg.textContent = 'Connect to the internet, then send again.'; return; }
      go.disabled = true; go.textContent = 'Sending…'; msg.textContent = '';
      try {
        if (!(await SB.auto())) throw Object.assign(new Error('no session'), { code: 'unavailable' });
        const r = await SB.signup(name, phone, job, kind);
        if (r === 'linked') return approved();
        if (r !== 'ok') throw new Error(r);
        ls.set({ name, phone, job, kind, at: new Date().toISOString() });
        B.log?.(old ? `${name} asked to sign in on a new phone` : `${name} asked for an account`);
        waiting();
      } catch (e) {
        go.disabled = false; go.textContent = label;
        msg.textContent = e.code === 'unavailable' || e.code === 'auth' || e.name === 'TypeError' ? 'Could not reach the Bandachi server. Check the internet and try again.' : (e.message || 'Something went wrong. Try again.');
      }
    };
  };

  const waiting = (note = '') => {
    const m = S.mine() || {};
    page(`<h1>Request sent</h1><p class="muted">Thanks${m.name ? ', ' + E(first(m.name)) : ''}. ${m.kind === 'existing' ? 'The admin will confirm it is you and let this phone in. Then you sign in with your usual PIN.' : 'The admin will link your account to your staff record.'} This page checks by itself, so you can leave it open or come back later.</p>
      <div class="note" style="margin:16px 0 0;text-align:left"><b>${E(m.name || '')}</b><span class="muted" style="display:block">${E([m.kind === 'existing' ? 'Sign in on a new phone' : m.job, m.phone].filter(Boolean).join(' · ') || 'No phone or job title given')}</span></div>
      <p class="msg" aria-live="polite" style="min-height:20px;margin:12px 0 0">${E(note || 'Waiting for the admin…')}</p>
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:8px"><button class="btn dark su-check">Check now</button><button class="btn ghost su-edit">Change my details</button></div>`);
    U.$('.su-check', host).onclick = () => check(true);
    U.$('.su-edit', host).onclick = () => form(S.mine() || {});
    const my = gen, loop = async () => { if (my !== gen) return; if (!document.hidden) await check(false); if (my === gen) timer = setTimeout(loop, 20000); };
    timer = setTimeout(loop, 20000);
  };

  // ask the server whether the admin has answered
  const check = async loud => {
    const msg = U.$('.msg', host), my = gen;
    if (loud && msg) msg.textContent = 'Checking…';
    let st;
    try { if (!(await SB.auto())) throw new Error('offline'); st = await SB.signupStatus(); }
    catch { if (msg && my === gen) msg.textContent = navigator.onLine === false ? 'No internet just now. It checks again when you are back online.' : 'Could not reach the server just now. It tries again by itself.'; return; }
    if (my !== gen) return;
    if (st?.linked) return approved(st.app_user);
    if (st?.status === 'declined') {
      const kind = S.mine()?.kind || 'new';
      stop(); ls.set(null);
      page(`<h1>Request turned down</h1><p class="muted">The admin turned down this request. Speak to the admin, then send a new request if they ask you to.</p><button class="btn dark su-again" style="margin-top:14px">Send a new request</button>`);
      U.$('.su-again', host).onclick = () => form({}, kind);
      return;
    }
    if (!st?.status) { ls.set(null); return form({}); }
    if (msg) msg.textContent = loud ? (S.mine()?.kind === 'existing' ? 'Not yet. The admin has not let this phone in yet.' : 'Not yet. The admin has not linked your account yet.') : 'Waiting for the admin…';
  };

  // approved: connect to the shared system, wait for this person's details, then set the PIN
  const approved = async appUser => {
    ls.set(null);
    page(`<h1>You're approved</h1><p class="muted">Getting your details from the Bandachi server…</p><div class="su-spin" aria-hidden="true"></div>`);
    const my = gen;
    try { await B.syncUI.connect(); } catch {}
    let id = appUser;
    for (let i = 0; i < 45 && my === gen; i++) {
      if (!id) { try { id = (await SB.signupStatus())?.app_user; } catch {} }
      const u = id && B.get('users', id);
      if (u && u.active) { B.log?.(`${u.name}'s device is linked to the server`); return who(u); }
      if (i % 5 === 4) { try { await B.sync.flush(); } catch {} }
      await wait(1500);
    }
    if (my !== gen) return;
    page(`<h1>Almost there</h1><p class="muted">The admin approved you, but your details have not reached this device yet. Check the internet, then try again.</p><button class="btn dark su-retry" style="margin-top:14px">Try again</button>`);
    U.$('.su-retry', host).onclick = () => approved(id);
  };

  U.$('.su-new', host)?.addEventListener('click', () => form({}));
  U.$('.su-in', host)?.addEventListener('click', () => form({}, 'existing'));
  U.$('.su-open', host)?.addEventListener('click', () => { waiting(); check(true); });
  // a device with a request out: quietly check once, so an approved person goes straight to their PIN
  if (S.mine() && navigator.onLine !== false) {
    const my = gen;
    (async () => { try { if (!(await SB.auto())) return; const st = await SB.signupStatus(); if (my !== gen || !host.isConnected || B.session) return; if (st?.linked) approved(st.app_user); else if (st?.status === 'declined' || !st?.status) { ls.set(null); if (!st?.status || st.status === 'declined') pick(); } } catch {} })();
  }
};

// ---- for the admin: link new accounts to staff records -----------------------------------
const serverAdmin = () => !!(SB.session() && SB.linked()?.admin);
S.load = async () => {
  if (!B.isAdmin?.() || !serverAdmin() || navigator.onLine === false) return S.waiting;
  try { S.waiting = (await SB.signups()) || []; } catch {}
  return S.waiting;
};

const linkSheet = (r, again) => {
  const staff = B.D.staff.filter(s => !s.left).sort((a, b) => a.name.localeCompare(b.name));
  const norm = s => String(s || '').toLowerCase().replace(/[^a-z]/g, '');
  const digits = v => String(v || '').replace(/\D/g, '').slice(-9);
  const match = (r.kind === 'existing' && digits(r.phone).length >= 6 && staff.find(s => digits(s.phone) === digits(r.phone))) || staff.find(s => norm(s.name) === norm(r.name)) || staff.find(s => norm(s.name).includes(norm(first(r.name))) && norm(first(r.name)).length > 2);
  const userOf = id => B.D.users.find(u => u.staff === id);
  const roles = B.D.roles.filter(x => !x.admin);
  let dept = B.org.names().find(n => B.org.positions(n).some(p => p.toLowerCase() === String(r.job || '').toLowerCase())) || B.org.names()[0] || '', pos = r.job || '';
  const draw = sel => {
    const u = sel && sel !== '__new' ? userOf(sel) : null, role = u?.role || (sel === '__new' ? B.org.roleFor(dept) : '') || (roles.find(x => x.id === 'r_log') || roles[0])?.id, sens = u?.sens || [];
    return `${r.kind === 'existing' ? `<div class="note" style="margin:0 0 12px">Check it is really ${E(first(r.name))}, for example by calling ${r.phone ? E(r.phone) : 'them'}. Linking moves their account to this new phone; any older phone of theirs stops getting work from the server.</div>` : ''}<p class="muted" style="margin-top:0"><b>${E(r.name)}</b>${r.job ? ' · ' + E(r.job) : ''}${r.phone ? ' · ' + E(r.phone) : ''}<br>Asked ${E(B.d(String(r.asked_at || '').slice(0, 10)))}</p>
      <div class="form"><div class="f wide"><label for="lk-st">Which staff member is this?</label><select id="lk-st">
        <option value="__new" ${sel === '__new' ? 'selected' : ''}>New staff record for ${E(r.name)}</option>
        ${staff.map(s => `<option value="${E(s.id)}" ${s.id === sel ? 'selected' : ''}>${E(s.name)}${s.role ? ' · ' + E(s.role) : ''}</option>`).join('')}</select>
        <span class="hint">They get this person's work: their attendance, tasks, messages and pay record.</span></div>
      ${sel === '__new' ? `<div class="f"><label for="lk-dept">Department</label><select id="lk-dept">${B.org.names().map(n => `<option ${n === dept ? 'selected' : ''}>${E(n)}</option>`).join('')}</select></div>
      <div class="f"><label for="lk-pos">Position</label><input id="lk-pos" list="lk-pos-dl" value="${E(pos)}" maxlength="60"><datalist id="lk-pos-dl">${B.org.positions(dept).map(p => `<option value="${E(p)}">`).join('')}</datalist></div>` : ''}
      <div class="f wide"><label for="lk-role">Role</label><select id="lk-role">${roles.map(x => `<option value="${E(x.id)}" ${x.id === role ? 'selected' : ''}>${E(x.name)}</option>`).join('')}</select><span class="hint">The role decides which parts of the system they can open.</span></div></div>
      <h3 style="margin:16px 0 6px">Sensitive information</h3><p class="muted" style="margin-top:0">Hidden unless you tick it.</p>
      ${B.SENS.map(([k, l]) => `<label class="check" style="display:flex;padding:6px 0"><input type="checkbox" class="lk-sn" value="${k}" ${sens.includes(k) ? 'checked' : ''}><span class="box"><svg viewBox="0 0 16 16"><path d="M3 8.5l3 3 7-7"/></svg></span>${E(l)}</label>`).join('')}`;
  };
  const sh = U.sheet({ title: r.kind === 'existing' ? `${r.name} wants to sign in on a new phone` : `Link ${r.name}'s account`, body: `<div class="lk-body">${draw(match ? match.id : '__new')}</div>`, foot: `<span class="sp"></span><button class="btn cancel">Cancel</button><button class="btn dark lk-go">Link account</button>` });
  const body = U.$('.lk-body', sh.el);
  const rebind = () => {
    U.$('#lk-st', body).onchange = e => { body.innerHTML = draw(e.target.value); rebind(); };
    const dp = U.$('#lk-dept', body); if (dp) dp.onchange = () => { pos = U.$('#lk-pos', body).value; dept = dp.value; body.innerHTML = draw('__new'); rebind(); };
  };
  rebind();
  U.$('.cancel', sh.el).onclick = sh.close;
  U.$('.lk-go', sh.el).onclick = async e => {
    const b = e.currentTarget, sel = U.$('#lk-st', body).value, role = U.$('#lk-role', body).value, sens = U.$$('.lk-sn:checked', body).map(i => i.value);
    if (!role) return U.toast('Make a role first, in Settings');
    if (navigator.onLine === false) return U.toast('Connect to the internet to link the account');
    b.disabled = true; b.textContent = 'Linking…';
    try {
      const nd = U.$('#lk-dept', body)?.value || '', np = (U.$('#lk-pos', body)?.value || r.job || 'Staff').trim() || 'Staff';
      const st = sel === '__new' ? B.put('staff', { name: r.name, role: np, dept: nd, phone: r.phone || '', start: B.today() }) : B.get('staff', sel);
      if (sel === '__new') B.org.learn(nd, np);
      if (!st) throw new Error('That staff record is gone');
      let u = userOf(st.id);
      if (u) { u.role = role; u.sens = sens; u.active = true; B.put('users', u); }
      else u = B.put('users', { name: st.name, staff: st.id, role, sens, pinHash: '', active: true });
      const res = await SB.decide(r.id, u.id, true);
      if (res !== 'ok') throw new Error(res || 'The server did not link the account');
      try { await B.sync.flush(); } catch {}
      B.log(`Linked ${r.name}'s new account to ${st.name} (${B.role(u)?.name || 'role'})`);
      S.waiting = S.waiting.filter(x => x.id !== r.id);
      sh.close(); again();
      U.success('Account linked', `${st.name} can now open Bandachi on their phone and ${u.pinHash ? 'sign in with their usual PIN' : 'set a PIN'}. They get the ${B.role(u)?.name || ''} role and their work, and their phone shares work with the server whenever it is online.`);
    } catch (err) { b.disabled = false; b.textContent = 'Link account'; U.toast(err.message || 'Could not link. Check the internet.'); }
  };
};

S.mount = async (root, again) => {
  const host = U.$('.content', root); if (!host || !B.isAdmin()) return;
  let box = U.$('.su-admin', host); if (!box) { box = document.createElement('div'); box.className = 'su-admin'; host.prepend(box); }
  if (!serverAdmin()) {
    if (SB.config()) box.innerHTML = `<div class="note warn" style="margin:0 0 16px"><b>New accounts</b><span style="display:block">Staff who create an account on the sign-in page show here, ready to link. First set this device up as the admin in Settings › Online sync.</span><a class="btn sm dark" href="#settings/sync" style="margin-top:8px">Open Online sync</a></div>`;
    return;
  }
  const list = await S.load();
  if (!box.isConnected) return;
  box.innerHTML = list.length ? `<div class="card su-card" style="margin-bottom:16px"><header><h2>New accounts to link</h2></header><p class="muted" style="margin-top:0">These people created an account, or want to sign in on a new phone. Link each one to their staff record, so they get their role and their work.</p>
    <div class="list">${list.map(r => `<div class="li"><span class="av">${E(B.initials(r.name))}</span><span class="t"><b>${E(r.name)}</b><span>${r.kind === 'existing' ? '<span class="pill warn">New phone</span> ' : ''}${E([r.job, r.phone].filter(Boolean).join(' · ') || 'No details')} · asked ${E(B.d(String(r.asked_at || '').slice(0, 10)))}</span></span><button class="btn sm dark su-link" data-id="${E(r.id)}">Link</button><button class="btn sm ghost su-no" data-id="${E(r.id)}">Turn down</button></div>`).join('')}</div></div>` : '';
  U.$$('.su-link', box).forEach(b => (b.onclick = () => { const r = list.find(x => x.id === b.dataset.id); if (r) linkSheet(r, again); }));
  U.$$('.su-no', box).forEach(b => (b.onclick = async () => {
    const r = list.find(x => x.id === b.dataset.id); if (!r) return;
    if (!(await U.dialog({ title: `Turn down ${r.name}'s request?`, text: 'Their device stays unlinked and gets nothing from the system. They can send a new request.', ok: 'Turn down', danger: true }))) return;
    try { const res = await SB.decide(r.id, null, false); if (res !== 'ok') return U.toast(res); B.log(`Turned down an account request from ${r.name}`); S.waiting = S.waiting.filter(x => x.id !== r.id); again(); } catch { U.toast('Could not reach the server. Check the internet.'); }
  }));
};

// the Staff page shows the waiting accounts at the top for the admin
const basePeople = B.views.people;
B.views.people = (root, arg) => { basePeople(root, arg); if (B.isAdmin()) S.mount(root, () => B.views.people(root)); };
// and Needs attention counts them
const baseAlerts = B.calc.alerts;
B.calc.alerts = () => { const a = baseAlerts(); if (B.isAdmin() && S.waiting.length) a.unshift({ k: 'warn', ic: 'people', t: `${S.waiting.length} new ${S.waiting.length === 1 ? 'account' : 'accounts'} to link`, s: 'Link them to their staff record on the Staff page', go: '#people' }); return a; };
// keep the count fresh for the admin
setInterval(() => { if (B.session && B.isAdmin() && !document.hidden) S.load(); }, 120000);
})();
