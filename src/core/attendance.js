/* core/attendance */
(()=>{
/* Daily check-in and check-out. Work starts at inBy (08:30) and ends at outAt (17:30); both are in Settings. */
B.att = {};
const A = B.att;
const hm = () => { const d = new Date(); return B.pad(d.getHours(), 2) + ':' + B.pad(d.getMinutes(), 2); };
const mins = t => { const [h, m] = String(t || '0:0').split(':').map(Number); return h * 60 + (m || 0); };
A.now = hm;
A.mins = mins;
A.workday = date => B.D.settings.workDays.includes(B.date(date).getDay());
A.rec = (user, date = B.today()) => B.D.attendance.find(a => a.user === user && a.date === date);
A.checkIn = user => {
  if (A.rec(user)) return null;
  const t = hm(), late = mins(t) > mins(B.D.settings.inBy);
  // one record per person per day, so a check-in made offline on two devices joins up instead of doubling
  const off = navigator.onLine === false, r = { id: `at-${user}-${B.today()}`, user, date: B.today(), in: t, late, ...(off ? { offline: true } : {}) };
  B.D.attendance.push(r); B.save(); B.log(`${B.name('users', user)} checked in at ${t}${late ? ' (late)' : ''}${off ? ' (offline, device clock)' : ''}`);
  return r;
};
A.checkOut = (user, note = '') => {
  const r = A.rec(user); if (!r || r.out) return null;
  r.out = hm(); r.early = mins(r.out) < mins(B.D.settings.outAt); if (note) r.note = note; if (navigator.onLine === false) r.offOut = true;
  B.save(); B.log(`${B.name('users', user)} checked out at ${r.out}${r.early ? ' (early)' : ''}`);
  return r;
};
// state of one person today: [label, dotKind]
A.state = (user, date = B.today()) => {
  const r = A.rec(user, date), s = B.D.settings, isToday = date === B.today();
  if (!A.workday(date)) return ['Day off', 'off'];
  if (!r) return isToday && mins(hm()) < mins(s.inBy) ? ['Not in yet', 'off'] : ['Absent', 'bad'];
  if (r.out) return [`Left ${r.out}${r.early ? ', early' : ''}`, r.early ? 'warn' : 'off'];
  return [r.late ? `In ${r.in}, late` : `In ${r.in}`, r.late ? 'warn' : 'ok'];
};
// days present, late, absent and left early for a person over a month (YYYY-MM)
A.month = (user, m) => {
  const out = { present: 0, late: 0, absent: 0, early: 0, days: 0 };
  const [y, mo] = m.split('-').map(Number), last = new Date(y, mo, 0).getDate();
  for (let d = 1; d <= last; d++) {
    const date = `${m}-${B.pad(d, 2)}`;
    if (B.daysTo(date) > 0 || !A.workday(date)) continue;
    if (date === B.today() && mins(hm()) < mins(B.D.settings.inBy)) continue;
    out.days++;
    const r = A.rec(user, date);
    if (!r) { out.absent++; continue; }
    out.present++; if (r.late) out.late++; if (r.early) out.early++;
  }
  return out;
};
// the small check-in card for the signed-in person
A.card = () => {
  const u = B.me(); if (!u) return '';
  const s = B.D.settings, r = A.rec(u.id), [st, k] = A.state(u.id), t = hm();
  let btn = '';
  if (!A.workday(B.today())) btn = '<span class="muted">No work today.</span>';
  else if (!r) btn = mins(t) < mins(s.inFrom) ? `<span class="muted">Check-in opens at ${s.inFrom}.</span>` : `<button class="btn pri" data-att="in">${B.ic('check')}<span>Check in</span></button>`;
  else if (!r.out) btn = `<button class="btn dark" data-att="out">${B.ic('arrow')}<span>Check out</span></button>`;
  else btn = '<span class="muted">Done for today.</span>';
  return `<div class="card att"><header><h2>My day</h2><span class="dot ${k}" style="margin-left:0"></span></header>
  <div class="clock"><div><div class="time num" data-clock>${t}</div><div class="muted">${E2(st)} · work hours ${s.inBy} to ${s.outAt}</div></div><div style="margin-left:auto">${btn}</div></div></div>`;
};
const E2 = B.esc;
A.bind = (root, after) => {
  root.querySelectorAll('[data-att]').forEach(b => (b.onclick = async () => {
    const u = B.me();
    if (b.dataset.att === 'in') {
      const r = A.checkIn(u.id);
      if (r) { B.ui.toast(r.late ? `Checked in at ${r.in}. That is after ${B.D.settings.inBy}, so it shows as late.` : `Checked in at ${r.in}`); if (!r.late) B.ui.confetti(b); }
    } else {
      const early = mins(hm()) < mins(B.D.settings.outAt);
      if (early && !(await B.ui.dialog({ title: 'Check out early?', text: `Work ends at ${B.D.settings.outAt}. This will show as leaving early.`, ok: 'Check out' }))) return;
      const r = A.checkOut(u.id); if (r) B.ui.toast(`Checked out at ${r.out}`);
    }
    after();
  }));
  const c = root.querySelector('[data-clock]');
  if (c) { clearInterval(A._t); A._t = setInterval(() => { if (!document.contains(c)) return clearInterval(A._t); c.textContent = hm(); }, 15000); }
};

})();