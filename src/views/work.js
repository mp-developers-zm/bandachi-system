/* views/work */
(()=>{
/* Work: how many hours each person actively spends in the system and what they get done, by day, week or month */
const U = B.ui, E = B.esc, W = B.work;
let range = 'today';
const FROM = 24, TO = 80; // quarter-hours: 06:00 to 20:00
const ribbon = (w, att) => `<div class="ribbon" aria-hidden="true">${Array.from({ length: TO - FROM }, (_, i) => { const q = FROM + i, m = w?.slots?.[q] || 0; return `<i style="--a:${Math.min(1, m / 13).toFixed(2)}" class="${q % 4 === 0 ? 'h' : ''}"></i>`; }).join('')}${att ? `<b class="pin in" style="--x:${(((+att.in.slice(0, 2) * 60 + +att.in.slice(3)) / 15 - FROM) / (TO - FROM) * 100).toFixed(1)}%"></b>` : ''}${att?.out ? `<b class="pin out" style="--x:${(((+att.out.slice(0, 2) * 60 + +att.out.slice(3)) / 15 - FROM) / (TO - FROM) * 100).toFixed(1)}%"></b>` : ''}</div>`;
const bars = (user, dates) => { const max = 540; return `<div class="dbars" aria-hidden="true">${[...dates].reverse().map(d => { const w = B.D.work.find(x => x.user === user && x.date === d), m = w?.mins || 0; return `<i title="${B.d(d)}: ${W.hours(m)}" style="--h:${Math.max(3, Math.min(100, m / max * 100)).toFixed(0)}%" class="${B.att.workday(d) ? '' : 'off'}"></i>`; }).join('')}</div>`; };
const chips = s => W.KINDS.filter(k => s.n[k[0]]).map(k => `<span class="pill plain">${s.n[k[0]]} ${k[1].toLowerCase()}</span>`).join('');
const ring = (m, goal) => { const p = Math.min(1, m / goal), c = 2 * Math.PI * 22; return `<svg class="ring" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="22"/><circle cx="26" cy="26" r="22" class="v" style="stroke-dasharray:${(p * c).toFixed(1)} ${c.toFixed(1)}"/></svg>`; };

// each person's own card on their dashboard
W.myCard = () => {
  const u = B.me(); if (!u) return '';
  const w = B.D.work.find(x => x.user === u.id && x.date === B.today()), s = W.sum(u.id, [B.today()]), wk = W.sum(u.id, W.dates('week'));
  return `<div class="card"><header><h2>My work today</h2><span class="muted">${W.hours(s.mins)} active</span></header>${ribbon(w, B.att.rec(u.id))}<div class="rib-axis"><span>06:00</span><span>12:00</span><span>20:00</span></div>
  <div class="mini-figs"><div><b>${s.tasks}</b><span>tasks today</span></div><div><b>${W.hours(wk.mins)}</b><span>this week</span></div><div><b>${wk.tasks}</b><span>tasks this week</span></div></div>
  <p class="muted" style="font-size:12px;margin:10px 0 0">Your check-ins, time active in this system and the tasks you complete here are recorded so the admin can see the team's work. Nothing outside the system is recorded.</p></div>`;
};

B.views.work = root => {
  const again = () => B.views.work(root), dates = W.dates(range), goal = (range === 'today' ? 1 : dates.filter(d => B.att.workday(d)).length) * 480;
  const people = B.D.users.filter(u => u.staff && u.active).map(u => ({ u, s: W.sum(u.id, dates) })).sort((a, b) => b.s.mins - a.s.mins);
  const team = people.reduce((t, p) => t + p.s.mins, 0), tasks = people.reduce((t, p) => t + p.s.tasks, 0), top = people[0];
  root.innerHTML = U.band({ title: 'Work', sub: 'Hours each person is actively working in the system and the tasks they complete: enquiries, quotations, invoices, trips, tenders and more. Staff can see their own figures and know this is recorded.',
    figs: [{ l: 'Team hours active', v: W.hours(team) }, { l: 'Tasks done', v: String(tasks) }, { l: 'Most active', v: top ? E(top.u.name.split(' ')[0]) : '—', s: top ? W.hours(top.s.mins) : '' }] }) + `
  <div class="content"><div class="card"><div class="tools"><div class="chips">${[['today', 'Today'], ['week', 'Last 7 days'], ['month', 'Last 30 days']].map(([k, l]) => `<button class="chip ${k === range ? 'on' : ''}" data-r="${k}">${l}</button>`).join('')}</div><span class="sp"></span><span class="muted" style="font-size:12.5px">${range === 'today' ? 'Each strip runs from 06:00 to 20:00. Darker means busier. Pins mark check-in and check-out.' : 'Each bar is one day of active time.'}</span></div>
  <div class="work-list">${people.map(({ u, s }) => `<button class="wrow" data-u="${u.id}">${ring(s.mins, goal)}<span class="who"><b>${E(u.name)}</b><small>${E(B.role(u)?.name || '')} · ${W.hours(s.mins)} · ${s.tasks} tasks</small></span>
    <span class="vis">${range === 'today' ? ribbon(B.D.work.find(x => x.user === u.id && x.date === B.today()), B.att.rec(u.id)) : bars(u.id, dates)}</span><span class="cnt">${chips(s) || '<span class="muted">No tasks yet</span>'}</span></button>`).join('')}</div></div></div>`;
  U.$$('[data-r]', root).forEach(b => (b.onclick = () => { range = b.dataset.r; again(); }));
  U.$$('.wrow', root).forEach(b => (b.onclick = () => {
    const u = B.get('users', b.dataset.u), ds = W.dates('month').filter(d => B.D.work.some(w => w.user === u.id && w.date === d));
    const recent = B.D.activity.filter(a => a.user === u.id).slice(0, 12);
    U.sheet({ title: u.name, wide: true, body: U.table([{ l: 'Day', v: r => B.d(r.id) }, { l: 'In', v: r => E(B.att.rec(u.id, r.id)?.in || '—') }, { l: 'Out', v: r => E(B.att.rec(u.id, r.id)?.out || '—') }, { l: 'Active', r: 1, v: r => W.hours(r.s.mins) }, { l: 'Tasks', r: 1, v: r => String(r.s.tasks) }, { l: 'Pages opened', r: 1, v: r => String(r.s.pages) }], ds.map(d => ({ id: d, s: W.sum(u.id, [d]) })), 'No activity in the last 30 days.')
      + `<h3 style="margin-top:20px">Latest actions</h3><div class="list">${recent.map(a => `<div class="li"><span class="ic">${B.ic('check')}</span><span class="t"><b>${E(a.text)}</b><span>${new Date(a.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span></span></div>`).join('') || '<p class="muted">Actions show here from now on.</p>'}</div>` });
  }));
};

})();