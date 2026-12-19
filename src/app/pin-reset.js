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
// the admin sees waiting requests in Needs attention
const base = B.calc.alerts;
B.calc.alerts = () => { const a = base(); if (B.isAdmin()) R.pending().forEach(u => a.unshift({ k: 'warn', ic: 'lock', t: `${u.name} forgot their PIN`, s: 'Approve or turn down the reset in Settings', go: '#settings/access' })); return a; };
})();
