/* app/pin-reset */
(()=>{
/* A staff member who forgot their PIN asks for a reset; the admin approves or turns it down.
   Only after the admin approves can that person set a new PIN, once, within a day.
   The request rides on the person's own record; the approval lives in the settings, which only the admin can change. */
const U = B.ui, E = B.esc, DAY = 24 * 3600e3;
const ok = () => (B.D.settings.pinOk ||= {});
const R = B.pinReset = {
  state(u) {
    const a = u?.pinAsk; if (!a?.id) return 'none';
    const g = ok()[u.id];
    if (g && g.ask === a.id) return Date.parse(g.until) > Date.now() ? 'approved' : 'expired';
    return 'asked';
  },
  pending: () => B.D.users.filter(u => u.active && u.id !== 'u_admin' && ['asked', 'expired'].includes(R.state(u))),
  ask(u) { u.pinAsk = { id: B.uid(), at: new Date().toISOString() }; B.put('users', u); B.log(`${u.name} asked the admin to reset their PIN`); },
  approve(u) { ok()[u.id] = { ask: u.pinAsk.id, until: new Date(Date.now() + DAY).toISOString(), by: B.session }; B.save(); B.log(`Admin approved a PIN reset for ${u.name}`); },
  reject(u) { delete ok()[u.id]; u.pinAsk = null; B.put('users', u); B.save(); B.log(`Admin turned down a PIN reset for ${u.name}`); },
  // the "Forgot your PIN?" button under a staff member's PIN pad
  button(host, u, p) {
    const st = R.state(u);
    host.insertAdjacentHTML('beforeend', `<button class="btn ghost sm forgot">${st === 'asked' ? 'Waiting for the admin to approve your reset' : 'Forgot your PIN?'}</button>`);
    const b = U.$('.forgot', host);
    if (st === 'asked') { b.disabled = true; p.say('Your PIN reset request is with the admin. Once they approve it, come back here to set a new PIN.'); return; }
    b.onclick = async () => {
      if (!(await U.dialog({ title: 'Ask the admin to reset your PIN?', text: 'The admin gets your request. Once they approve it, you set a new PIN here. It works once, within a day of the approval.', ok: 'Send request' }))) return;
      R.ask(u); b.disabled = true; b.textContent = 'Waiting for the admin to approve your reset';
      p.say(B.sync.backend ? 'Request sent to the admin.' : 'Request saved. It reaches the admin when this device is online.');
    };
  },
  // approved: set the new PIN, twice, then the approval is used up
  setNew(host, u, back, enter) {
    let first = '';
    const pp = B.pinPad(host, `${u.name.split(' ')[0]}, set your new PIN`, 'The admin approved your reset. Choose 5 new digits.', async d => {
      if (R.state(u) !== 'approved') return 'The approval has run out. Ask the admin again.';
      if (!first) { if (/^(\d)\1{4}$/.test(d) || '0123456789'.includes(d) || '9876543210'.includes(d)) return 'Too easy to guess. Pick another five digits.'; first = d; U.$('h1', host).textContent = 'Type it once more'; return ''; }
      if (d !== first) { first = ''; U.$('h1', host).textContent = `${u.name.split(' ')[0]}, set your new PIN`; return 'Those did not match. Start again.'; }
      u.pinHash = await B.crypto.pinMake(u.id, d); u.fails = 0; u.lockUntil = 0; u.pinAsk = null; B.put('users', u);
      B.log(`${u.name} set a new PIN after the admin approved it`); enter(u); return '';
    }, back);
    return pp;
  },
  panel() {
    const list = R.pending(); if (!list.length) return '';
    return `<div class="note warn pinreq" style="margin:0 0 16px"><b>PIN reset requests</b>${list.map(u => `<div class="li" style="margin-top:8px"><span class="t"><b>${E(u.name)}</b><span>Asked ${E(B.d(u.pinAsk.at))}${R.state(u) === 'expired' ? ' · your approval ran out' : ''}</span></span><button class="btn sm dark pr-ok" data-u="${E(u.id)}">Approve</button><button class="btn sm ghost pr-no" data-u="${E(u.id)}">Turn down</button></div>`).join('')}</div>`;
  },
  bindPanel(root, again) {
    U.$$('.pr-ok', root).forEach(b => (b.onclick = () => { const u = B.get('users', b.dataset.u); if (!u) return; R.approve(u); U.toast(`Approved. ${u.name} can set a new PIN within a day.`); again(); }));
    U.$$('.pr-no', root).forEach(b => (b.onclick = async () => { const u = B.get('users', b.dataset.u); if (!u) return; if (!(await U.dialog({ title: `Turn down ${u.name}'s request?`, text: 'Their PIN stays as it is. They can ask again.', ok: 'Turn down', danger: true }))) return; R.reject(u); again(); }));
  }
};
// with the server: the sign-in screen asks the server, and the admin approves there
const SBx = () => (B.supa?.config?.() ? B.supa : null);
R.serverButton = (host, p, pd) => {
  if (!SBx() || U.$('.forgot', host)) return;
  host.insertAdjacentHTML('beforeend', '<button class="btn ghost sm forgot" style="margin-top:12px">Forgot your PIN?</button>');
  const b = U.$('.forgot', host);
  b.onclick = async () => {
    if (!(await U.dialog({ title: 'Ask the admin for a new PIN?', text: 'The admin gets your request. Once they approve it, tap your name here again and choose a new PIN. It works once, within a day.', ok: 'Send request' }))) return;
    b.disabled = true; let r = null; try { await SBx().auto(); r = await SBx().pinAsk(p.id); } catch { r = null; }
    if (r === 'approved') { pd.say(''); U.toast('The admin already approved a new PIN. Go back and tap your name.'); b.textContent = 'Approved: go back and tap your name'; return; }
    if (r === 'asked') { b.textContent = 'Request sent to the admin'; U.toast('Request sent. Once the admin approves it, tap your name again.'); return; }
    b.disabled = false; pd.say('Could not send the request. Check the internet and try again.');
  };
};
// the admin resets a person's PIN on the server: the old one stops working and they choose a new one, within a day
R.adminReset = async (u, again) => {
  const sb = SBx();
  if (!sb) { u.pinHash = ''; u.fails = 0; u.lockUntil = 0; B.save(); B.log(`Admin reset ${u.name}'s PIN`); U.toast(`${u.name} sets a new PIN at the next sign-in`); again?.(); return; }
  if (!(await U.dialog({ title: `Reset ${u.name}'s PIN?`, text: `Their current PIN stops working now. Within the next day, ${u.name.split(' ')[0]} taps their name on the sign-in screen and chooses a new PIN. You never see it.`, ok: 'Reset PIN' }))) return;
  let r = null; try { r = await sb.pinReset(u.id); } catch { r = null; }
  if (r !== 'ok') return U.toast('Could not reset it. Check the internet and try again.');
  u.pinHash = ''; u.fails = 0; u.lockUntil = 0; u.pinAsk = null; B.put('users', u); B.log(`Admin reset ${u.name}'s PIN`);
  U.toast(`Done. ${u.name} can choose a new PIN within a day.`); again?.();
};
// requests waiting on the server, shown in Settings › Access
R.srvPanel = async (root, again) => {
  const box = U.$('.pinreq-srv', root), sb = SBx(); if (!box || !sb || !B.isAdmin()) return;
  let rows = []; try { rows = (await sb.pinResets()) || []; } catch { return; }
  const waiting = rows.filter(r => !r.until), open = rows.filter(r => r.until);
  if (!rows.length) { box.innerHTML = ''; return; }
  const nm = id => B.name('users', id);
  box.innerHTML = `<div class="note warn" style="margin:0 0 16px"><b>PIN resets</b>${waiting.map(r => `<div class="li" style="margin-top:8px"><span class="t"><b>${E(nm(r.app_user))}</b><span>Forgot their PIN · asked ${E(B.d(String(r.asked_at).slice(0, 10)))}</span></span><button class="btn sm dark ps-ok" data-u="${E(r.app_user)}">Approve</button><button class="btn sm ghost ps-no" data-u="${E(r.app_user)}">Turn down</button></div>`).join('')}${open.map(r => `<div class="li" style="margin-top:8px"><span class="t"><b>${E(nm(r.app_user))}</b><span>Approved. They can choose a new PIN until ${E(new Date(r.until).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }))}</span></span></div>`).join('')}</div>`;
  U.$$('.ps-ok', box).forEach(b => (b.onclick = async () => { const u = B.get('users', b.dataset.u); if (u) await R.adminReset(u, again); }));
  U.$$('.ps-no', box).forEach(b => (b.onclick = async () => { const u = B.get('users', b.dataset.u); if (!u || !(await U.dialog({ title: `Turn down ${u.name}'s request?`, text: 'Their PIN stays as it is. They can ask again.', ok: 'Turn down', danger: true }))) return; try { await sb.pinReject(u.id); } catch {} B.log(`Admin turned down a PIN reset for ${u.name}`); again(); }));
};
// the admin sees waiting requests in Needs attention
const base = B.calc.alerts;
B.calc.alerts = () => { const a = base(); if (B.isAdmin()) R.pending().forEach(u => a.unshift({ k: 'warn', ic: 'lock', t: `${u.name} forgot their PIN`, s: 'Approve or turn down the reset in Settings', go: '#settings/access' })); return a; };
})();
