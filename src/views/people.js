/* views/people */
(()=>{
/* Staff list and the attendance board. Pay and bank details show only to the admin and people the admin approves. */
const U = B.ui, E = B.esc;
let deptF = '';
const fields = () => [
  { t: 'h', l: 'Person' }, { k: 'photo', l: 'Photo, so people can be recognised', t: 'photo', wide: true, max: 600 },
  { k: 'name', l: 'Full name', req: true }, { k: 'role', l: 'Position (job title)', req: true, list: () => B.org.positions(), hint: 'Pick from the list or type a new one' }, { k: 'dept', l: 'Department', t: 'sel', o: () => B.org.names() }, { k: 'phone', l: 'Phone' },
  { k: 'email', l: 'Email', inputmode: 'email' }, { k: 'start', l: 'Start date', t: 'date' }, { k: 'kin', l: 'Next of kin and phone' },
  { t: 'h', l: 'Driving' }, { k: 'lic', l: 'Driving licence class' }, { k: 'licExp', l: 'Licence expires', t: 'date' },
  ...(B.sees('payroll') ? [{ t: 'h', l: 'Pay and bank', sub: 'Only the admin and people approved for payroll see this' }, { k: 'basic', l: 'Basic pay (K)', t: 'num' }, { k: 'housing', l: 'Housing allowance (K)', t: 'num' }, { k: 'transport', l: 'Transport allowance (K)', t: 'num' }, { k: 'other', l: 'Other allowances (K)', t: 'num' },
    { k: 'bank', l: 'Bank', ph: 'e.g. Zanaco' }, { k: 'branch', l: 'Branch' }, { k: 'accName', l: 'Account name' }, { k: 'accNo', l: 'Account number', inputmode: 'numeric' }, { k: 'napsaNo', l: 'NAPSA number' }, { k: 'nhimaNo', l: 'NHIMA number' }] : []),
  { k: 'left', l: 'No longer works here', t: 'check', wide: true }
];
const card = s => { const u = B.D.users.find(x => x.staff === s.id), st = u ? B.att.state(u.id) : ['No account', 'off'];
  return `<button class="fcard" data-id="${s.id}"><span class="fh">${s.photo ? U.thumb(s.photo, s.name, 'av') : `<span class="av">${E(B.initials(s.name))}</span>`}<span><b>${E(s.name)}</b><small>${E(s.role)} · ${E(s.dept)}</small></span></span>
  <span class="att"><i class="dot ${st[1]}"></i>${E(st[0])}</span>${B.sees('payroll') ? `<span class="papers">${s.accNo ? U.pill('Bank added', 'ok') : U.pill('No bank details', 'warn')}<b>${B.money(B.calc.pay(s).net, 0)} take-home</b></span>` : ''}</button>`; };

B.views.people = (root, arg) => {
  const again = () => B.views.people(root), staffAll = B.D.staff.filter(s => !s.left), depts = B.org.names();
  if (deptF && !depts.includes(deptF)) deptF = '';
  const st = deptF ? staffAll.filter(s => s.dept === deptF) : staffAll;
  root.innerHTML = U.band({ title: 'Staff', sub: 'Everyone at Bandachi, who is at work today, and whose papers need renewing.', acts: B.isAdmin() ? `<a class="btn white" href="#settings/org">${B.ic('people')}Departments and positions</a><a class="btn white" href="#settings/access">${B.ic('lock')}Roles</a><button class="btn white add">${B.ic('plus')}Add a person</button>` : '',
    figs: [{ l: deptF ? `Staff in ${deptF}` : 'Staff', v: String(st.length) }, { l: 'At work now', v: String(st.filter(s => { const u = B.D.users.find(x => x.staff === s.id); return u && ['ok', 'warn'].includes(B.att.state(u.id)[1]) && !B.att.rec(u.id)?.out; }).length) }, { l: 'Monthly pay', v: B.mask('payroll', B.kshort(st.reduce((t, s) => t + B.calc.pay(s).cost, 0))) }] }) + `
  <div class="content"><div class="card"><div class="tools">${U.searchBox('pq', '', 'Find a person')}</div><div class="chips" style="margin:0 0 14px">${[['', 'All'], ...depts.map(d => [d, d])].map(([k, l]) => `<button class="chip dpf ${k === deptF ? 'on' : ''}" data-d="${E(k)}">${E(l)} <small>${k ? staffAll.filter(s => s.dept === k).length : staffAll.length}</small></button>`).join('')}</div><div class="fgrid">${st.map(card).join('')}</div></div>
  ${B.D.staff.some(s => s.left) ? `<p class="muted">Former staff: ${B.D.staff.filter(s => s.left).map(s => E(s.name)).join(', ')}</p>` : ''}</div>`;
  U.bindSearch(root, 'pq', v => U.filterRows(root, v));
  U.$$('.dpf', root).forEach(b => (b.onclick = () => { deptF = b.dataset.d; again(); }));
  const edit = s => U.edit({ title: s.id ? s.name : 'New person', fields: fields(), rec: s, coll: 'staff', wide: true, del: false, onSave: (o, isNew) => {
    if (o) B.org.learn(o.dept, o.role);
    if (o && isNew) { const role = B.org.roleFor(o.dept); B.put('users', { name: o.name, staff: o.id, role, sens: [], pinHash: '', active: true }); U.toast(`${o.name} can now sign in and set a PIN. They start with the ${B.D.roles.find(r => r.id === role)?.name || ''} role.`); }
    again(); } });
  U.$$('.fcard', root).forEach(c => (c.onclick = () => { const s = B.get('staff', c.dataset.id); B.isAdmin() || B.sees('payroll') ? edit(s) : U.sheet({ title: s.name, body: U.dl([['Job', E(s.role)], ['Department', E(s.dept)], ['Phone', E(s.phone || '—')], ['Licence', s.lic ? `${E(s.lic)}, to ${B.d(s.licExp)}` : '—']]) }); }));
  U.$('.add', root)?.addEventListener('click', () => edit({ dept: deptF || B.org.names()[0] || '', start: B.today(), transport: 600 }));
  if (arg) { const s = B.get('staff', arg); if (s) edit(s); }
};

// admin only: who is in today, and the month's record for each person
let attMonth = '';
B.views.attendance = root => {
  const again = () => B.views.attendance(root), S = B.D.settings, us = B.D.users.filter(u => u.staff && u.active);
  attMonth = attMonth || B.month(B.today());
  const today = us.map(u => ({ u, s: B.att.state(u.id), r: B.att.rec(u.id) })), cnt = k => today.filter(x => x.s[1] === k).length;
  const rows = us.map(u => ({ id: u.id, u, m: B.att.month(u.id, attMonth) }));
  root.innerHTML = U.band({ title: 'Attendance', sub: `Work starts at ${S.inBy} and ends at ${S.outAt}. Anyone who checks in after ${S.inBy} shows as late. Change the times in Settings.`,
    figs: [{ l: 'In now', v: String(cnt('ok') + cnt('warn')) }, { l: 'Late today', v: String(today.filter(x => x.r?.late).length), hot: today.some(x => x.r?.late) }, { l: 'Not in', v: String(cnt('bad') + today.filter(x => x.s[0] === 'Not in yet').length) }] }) + `
  <div class="content"><div class="card"><header><h2>Today</h2></header><div class="who-grid">${today.map(x => `<div class="p"><i class="dot ${x.s[1]}"></i><b>${E(x.u.name)}</b><small>${E(x.s[0])}</small></div>`).join('')}</div></div>
  <div class="card"><div class="tools"><h2 style="margin:0">Month record</h2><span class="sp"></span><div class="chips">${B.calc.months(3).map(m => `<button class="chip ${m === attMonth ? 'on' : ''}" data-m="${m}">${B.monthName(m)}</button>`).join('')}</div></div>
  ${U.table([{ l: 'Name', v: r => `<b>${E(r.u.name)}</b>` }, { l: 'Days in', r: 1, v: r => `${r.m.present} of ${r.m.days}` }, { l: 'Late', r: 1, v: r => r.m.late ? U.pill(String(r.m.late), r.m.late > 3 ? 'bad' : 'warn') : '0' }, { l: 'Absent', r: 1, v: r => r.m.absent ? U.pill(String(r.m.absent), 'bad') : '0' }, { l: 'Left early', r: 1, v: r => String(r.m.early) }], rows)}</div></div>`;
  U.$$('[data-m]', root).forEach(b => (b.onclick = () => { attMonth = b.dataset.m; again(); }));
  U.rowClicks(root, id => {
    const recs = B.D.attendance.filter(a => a.user === id && a.date.startsWith(attMonth)).sort((a, b) => b.date.localeCompare(a.date));
    const sh = U.sheet({ title: B.name('users', id), body: U.table([{ l: 'Day', v: a => B.d(a.date) }, { l: 'In', v: a => a.late ? U.pill(a.in, 'warn') : E(a.in) }, { l: 'Out', v: a => a.out ? (a.early ? U.pill(a.out, 'warn') : E(a.out)) : '—' }, { l: '', v: () => `<span class="more">Fix</span>` }], recs, 'No check-ins this month.') });
    U.rowClicks(sh.el, aid => { const a = B.get('attendance', aid); sh.close(); U.edit({ title: `${B.name('users', id)}, ${B.d(a.date)}`, coll: 'attendance', rec: a, fields: [{ k: 'in', l: 'Checked in (HH:MM)', req: true }, { k: 'out', l: 'Checked out (HH:MM)' }, { k: 'note', l: 'Reason for the change', wide: true, req: true }], onSave: o => { if (o) { o.late = B.att.mins(o.in) > B.att.mins(S.inBy); o.early = !!o.out && B.att.mins(o.out) < B.att.mins(S.outAt); B.save(); } again(); } }); });
  });
};

})();