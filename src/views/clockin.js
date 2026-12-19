/* views/clockin */
(()=>{
/* Check in and out: a screen for a shared office computer or tablet. Each worker taps their name and types their own PIN.
   Below it, today at a glance for the admin: who is in, times in and out, hours, late and early. */
const U = B.ui, E = B.esc, A = B.att;
const hrs = r => { if (!r?.in) return 0; const end = r.out || (r.date === B.today() ? A.now() : r.in); return Math.max(0, A.mins(end) - A.mins(r.in)); };
const hm = m => `${Math.floor(m / 60)} h ${B.pad(m % 60, 2)}`;

const punch = (u, again) => {
  const host = document.createElement('div'); host.className = 'step kpad';
  const sh = U.sheet({ title: u.name, body: '' }); U.$('.body', sh.el).append(host);
  const onKey = e => host.onkey?.(e); document.addEventListener('keydown', onKey);
  const close = () => { document.removeEventListener('keydown', onKey); sh.close(); };
  U.$('.x', sh.el).onclick = close; U.$('.dim', sh.el).onclick = close;
  const first = u.name.split(' ')[0];
  if (!u.pinHash) { host.innerHTML = `<p class="muted">${E(first)} has no PIN yet. They set one the first time they sign in on the sign-in screen, then they can check in here.</p>`; return; }
  const r = A.rec(u.id), going = r && !r.out;
  if (r?.out) { host.innerHTML = `<p class="muted">${E(first)} already checked out today at ${E(r.out)}.</p>`; return; }
  if (!A.workday(B.today())) { host.innerHTML = '<p class="muted">Today is not a work day.</p>'; return; }
  B.pinPad(host, going ? `Check out, ${first}?` : `Check in, ${first}`, going ? 'Type your PIN to check out.' : 'Type your PIN to check in.', async d => {
    const wait = B.pinLockFor(u); if (wait) return `Too many wrong tries. Wait ${Math.ceil(wait / 1000)} seconds.`;
    const ck = await B.crypto.pinCheck(u.id, d, u.pinHash); if (ck.ok && ck.upgrade) u.pinHash = await B.crypto.pinMake(u.id, d);
    if (!ck.ok) { u.fails = (u.fails || 0) + 1; if (u.fails % 5 === 0) u.lockUntil = Date.now() + 60e3 * 2 ** (u.fails / 5 - 1); B.save(); return 'That PIN is not right.'; }
    u.fails = 0; B.save();
    const x = going ? A.checkOut(u.id) : A.checkIn(u.id);
    close(); again();
    U.success(going ? `Bye, ${first}` : `Welcome, ${first}`, going ? `Checked out at ${x?.out}${x?.early ? ', before ' + B.D.settings.outAt : ''}.` : `Checked in at ${x?.in}${x?.late ? ', after ' + B.D.settings.inBy : ''}.`);
    return '';
  }, close);
};

B.views.clockin = root => {
  const again = () => B.views.clockin(root), s = B.D.settings;
  const us = B.D.users.filter(u => u.staff && u.active).sort((a, b) => a.name.localeCompare(b.name));
  const today = us.map(u => ({ u, id: u.id, r: A.rec(u.id), st: A.state(u.id) }));
  const inNow = today.filter(x => x.r && !x.r.out).length, late = today.filter(x => x.r?.late).length, gone = today.filter(x => x.r?.out).length;
  const person = ({ u, r, st }) => { const sf = B.get('staff', u.staff) || {}; return `<button class="kperson ${r && !r.out ? 'in' : ''}" data-u="${E(u.id)}">${sf.photo ? U.thumb(sf.photo, u.name, 'kav') : `<span class="kav">${E(B.initials(u.name))}</span>`}<b>${E(u.name)}</b><small><i class="dot ${st[1]}"></i>${E(st[0])}</small><em>${r && !r.out ? 'Check out' : r?.out ? 'Done today' : 'Check in'}</em></button>`; };
  const table = U.table([
    { l: 'Name', v: x => `<b>${E(x.u.name)}</b>` },
    { l: 'In', v: x => (x.r ? `${E(x.r.in)}${x.r.late ? ' ' + U.pill('Late', 'warn') : ''}` : '—') },
    { l: 'Out', v: x => (x.r?.out ? `${E(x.r.out)}${x.r.early ? ' ' + U.pill('Early', 'warn') : ''}` : '—') },
    { l: 'Hours', r: 1, v: x => (x.r ? hm(hrs(x.r)) : '—') },
    { l: 'Now', v: x => `<span class="att"><i class="dot ${x.st[1]}"></i>${E(x.st[0])}</span>` }
  ], today, '');
  root.innerHTML = U.band({ title: 'Check in and out', sub: `Tap your name and type your PIN when you arrive and when you knock off. Work hours ${s.inBy} to ${s.outAt}.`, acts: B.isAdmin() ? `<a class="btn light" href="#attendance">${B.ic('id')}Monthly attendance</a>` : '',
    figs: [{ l: 'In now', v: String(inNow), s: `of ${us.length} staff` }, { l: 'Late today', v: String(late), hot: late > 0 }, { l: 'Knocked off', v: String(gone) }, { l: 'Time now', v: A.now() }] }) + `
  <div class="content"><div class="card"><header><h2>Who are you?</h2><span class="muted">${B.dlong(B.today())}</span></header>
  ${us.length ? `<div class="kgrid">${today.map(person).join('')}</div>` : '<div class="empty">No staff accounts yet. Add people in People › Staff, and each one gets a sign-in to set their PIN.</div>'}</div>
  ${B.isAdmin() && us.length ? `<div class="card"><header><h2>Today</h2><a class="more" href="#attendance">This month<i></i></a></header>${table}</div>` : ''}</div>`;
  U.$$('.kperson', root).forEach(b => (b.onclick = () => punch(B.get('users', b.dataset.u), again)));
};
})();
