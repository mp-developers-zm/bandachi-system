/* views/dashboard */
(()=>{
/* Home: the day at a glance */
const U = B.ui, E = B.esc, C = B.calc;

const chart = () => {
  const ms = C.months(6), divs = ['Logistics', 'Supply', 'Projects'];
  const tot = ms.map(m => C.revenue(m)), max = Math.max(1, ...tot), cur = ms.length - 1;
  const W = 560, H = 230, bw = 54, gap = (W - bw * 6) / 5, top = 34;
  const bars = tot.map((v, i) => {
    const h = Math.max(bw, v / max * (H - top - 30)), x = i * (bw + gap), y = H - 26 - h, hot = i === cur;
    return `<g class="bar-g" style="animation-delay:${i * 60}ms"><rect x="${x}" y="${y}" width="${bw}" height="${h}" rx="${bw / 2}" class="${hot ? 'hot' : 'pb'}"><title>${B.monthName(ms[i])}: ${B.money(v, 0)}</title></rect>${hot ? `<rect x="${x}" y="${y}" width="${bw}" height="${h}" rx="${bw / 2}" fill="url(#hatch)"/><g class="tipg"><rect x="${x + bw / 2 - 38}" y="${y - 32}" width="76" height="24" rx="12"/><text x="${x + bw / 2}" y="${y - 16}" text-anchor="middle">${B.kshort(v)}</text></g>` : ''}<text x="${x + bw / 2}" y="${H - 6}" text-anchor="middle" class="axis">${B.MON[+ms[i].slice(5) - 1]}</text></g>`;
  }).join('');
  const m = ms[cur];
  return `<svg viewBox="0 0 ${W} ${H}" class="chart pills" role="img" aria-label="Sales for the last six months"><defs><pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3" height="8" fill="rgb(255 255 255/.22)"/></pattern></defs>${bars}</svg>
  <div class="div-split">${divs.map(d => `<div><small>${d}</small><b class="num">${B.kshort(C.revenue(m, d))}</b></div>`).join('')}</div>`;
};

const payHist = () => {
  const ps = [...B.D.payments].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  return ps.length ? `<div class="phist">${ps.map(p => { const inv = B.get('invoices', p.invoice) || {}; return `<a class="ph" href="#invoices/${E(inv.id || '')}"><span class="av">${E(B.initials(B.name('clients', inv.client)))}</span><span class="t"><b>${E(B.name('clients', inv.client))}</b><small>${E(p.no)} · ${E(p.method || '')}</small></span><span class="d">${B.d(p.date)}</span><b class="num">${B.money(p.amount, 0)}</b><span class="go" aria-hidden="true">${B.ic('out')}</span></a>`; }).join('')}</div>` : '<p class="muted">No payments yet.</p>';
};

const board = () => {
  const on = B.D.trips.filter(t => ['Loading', 'In transit'].includes(t.status));
  if (!on.length) return '<p class="muted">No trucks on the road right now.</p>';
  return `<div class="routes">${on.slice(0, 5).map(t => {
    const tr = B.get('trucks', t.truck) || {}, span = Math.max(1, B.daysTo(t.ret) - B.daysTo(t.depart));
    const p = t.status === 'Loading' ? 4 : Math.min(92, Math.max(10, (-B.daysTo(t.depart) + 0.5) / (span / 2) * 100));
    return `<a class="rt" href="#trips/${E(t.id)}"><div><b>${E(t.from)}</b><br><small>${E(tr.reg || '')}</small></div><div class="track" style="--p:${p.toFixed(0)}"><span class="truck">${B.truckSvg()}</span></div><div class="to"><b>${E(t.to)}</b><br><small>${E(t.status)}</small></div></a>`;
  }).join('')}</div>`;
};

B.views.dashboard = root => {
  const A2 = B.att;
  const me = B.me(), first = String(me?.name || '').split(' ')[0], h = new Date().getHours();
  const hi = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  const m = B.month(B.today()), fin = B.sees('finance');
  const items = [...C.alerts().filter(a => B.can(a.go.slice(1).split('/')[0]) || B.isAdmin()), ...B.checks().filter(c => c.k === 'bad').map(c => ({ ...c, ic: 'bolt' }))];
  const onRoad = B.D.trips.filter(t => ['Loading', 'In transit'].includes(t.status)).length;
  const figs = [];
  if (fin) figs.push({ l: 'Sales this month', v: B.kshort(C.revenue(m)) }, { l: 'Money received', v: B.kshort(C.cashIn(m)) }, { l: 'Owed to us', v: B.kshort(C.owed()), hot: true });
  if (B.can('trips')) figs.push({ l: 'Trucks on the road', v: String(onRoad), s: `of ${B.D.trucks.length} vehicles` });
  if (B.can('tenders')) figs.push({ l: 'Open tenders', v: String(B.D.tenders.filter(t => ['Found', 'Preparing', 'Submitted', 'Evaluation'].includes(t.status)).length) });

  const acts = [B.can('quotes') && `<a class="btn white" href="#quotes/new">${B.ic('plus')}New quotation</a>`, B.can('trips') && `<a class="btn light" href="#trips/new">${B.ic('truck')}New trip</a>`, `<button class="btn light dash-switch" title="Go back to the sign-in screen so someone else can sign in">${B.ic('lock')}Sign in as someone else</button>`].filter(Boolean).join('');
  const att = B.isAdmin() ? (() => {
    const us = B.D.users.filter(u => u.staff && u.active), st = us.map(u => A2.state(u.id)[1]);
    return `<div class="card"><header><h2>Who is at work</h2><a class="more" href="#attendance">See all<i></i></a></header><a class="btn dark sm kbtn" href="#clockin">${B.ic('id')}Open the check-in screen</a>
    <div class="mini-figs"><div><b>${st.filter(k => k === 'ok').length}</b>On time</div><div><b>${st.filter(k => k === 'warn').length}</b>Late</div><div><b>${st.filter(k => k === 'bad').length}</b>Absent</div><div><b>${st.filter(k => k === 'off').length}</b>Not in or left</div></div></div>`;
  })() : '';

  const ann = B.chat.announcement(), mj = B.isAdmin() ? B.D.jobs.filter(j => j.status === 'Done') : B.jobs.mine();
  const jobs = mj.length ? `<div class="card"><header><h2>${B.isAdmin() ? 'Tasks to review' : 'My tasks'}</h2><a class="more" href="#tasks">All tasks<i></i></a></header><div class="list">${mj.slice(0, 4).map(j => `<a class="li" href="#tasks/${j.id}"><span class="ic ${j.back ? 'bad' : ''}">${B.ic('check')}</span><span class="t"><b>${E(j.title)}</b><span>${B.isAdmin() ? E(B.name('users', j.to)) + ' says it is done' : j.back ? 'Sent back: ' + E(j.back) : j.due ? 'Due ' + B.d(j.due) : 'No date'}</span></span></a>`).join('')}</div></div>` : '';
  const due = B.allowed('payroll') ? B.D.payroll.flatMap(r => { const d = C.dues(r); return [...d.people, ...d.bodies.filter(b => !b.yearly)].filter(x => !(r.paid || {})[x.key]).map(x => ({ ...x, r })); }) : [];
  const pay = due.length ? `<div class="card"><header><h2>To pay</h2><a class="more" href="#payroll">Payroll<i></i></a></header><div class="list">${due.slice(0, 5).map(x => `<a class="li" href="#payroll"><span class="ic ${x.due && B.daysTo(x.due) < 0 ? 'bad' : 'warn'}">${B.ic('cash')}</span><span class="t"><b>${x.who ? E(x.who) : E(B.name('staff', x.staff))} · ${B.money(x.amount)}</b><span>${x.what ? E(x.what) + ', ' : 'Salary, '}${B.monthName(x.r.month)}${x.due ? ', due ' + B.d(x.due) : ''}</span></span></a>`).join('')}</div></div>` : '';
  const openT = B.can('tenders') ? B.D.tenders.filter(t => ['Found', 'Preparing', 'Submitted', 'Evaluation'].includes(t.status)).sort((a, b) => a.closing.localeCompare(b.closing)) : [];
  const tend = B.can('tenders') ? `<div class="card"><header><h2>Tenders</h2><a class="more" href="#tenders">All tenders<i></i></a></header>${openT.length ? `<div class="list tlist">${openT.slice(0, 5).map(t => `<a class="li" href="#tenders/${E(t.id)}"><span class="t"><b>${E(t.title)}</b><span>${E(t.entity)} · closes ${B.d(t.closing)}</span>${B.tenderBar(t)}</span></a>`).join('')}</div>` : `<p class="muted">No open tenders. <a href="#tenders">Add one</a> to track its papers, prices and closing date.</p>`}</div>` : '';
  root.innerHTML = U.band({ title: `${hi},`, title2: first, sub: `${B.dlong(B.today())}. ${items.length ? `${items.length} things need attention.` : 'Nothing needs attention.'}`, acts, figs }) + `
  <div class="content">${ann ? `<div class="note ann-bar"><b>${B.ic('bolt')} ${E(B.name('users', ann.from))}:</b> ${E(ann.text)}<button class="btn sm ghost seen">Got it</button></div>` : ''}<div class="dgrid">
    ${me?.staff || !B.isAdmin() ? A2.card() : ''}
    <div class="card"><header><h2>Needs attention</h2>${B.can('dashboard') ? '<a class="more" href="#checks">All checks<i></i></a>' : ''}</header>
    ${items.length ? `<div class="list">${items.slice(0, 7).map(a => `<a class="li" href="${a.go}"><span class="ic ${a.k}">${B.ic(a.ic || 'bolt')}</span><span class="t"><b>${E(a.t)}</b><span>${E(a.s)}</span></span>${B.ic('arrow', 'width="16" style="color:var(--ink3)"')}</a>`).join('')}</div>` : '<p class="muted">All clear.</p>'}</div>
  
    ${tend}${att}${jobs}${me?.staff ? B.work.myCard() : ''}${pay}
    ${B.can('trips') ? `<div class="card navy"><header><h2>Trucks on the road</h2><a class="more light" href="#trips">Trips<i></i></a></header>${board()}</div>` : ''}
    ${fin ? `<div class="card"><header><h2>Sales</h2><span class="muted">Last six months, before VAT</span></header>${chart()}</div><div class="card"><header><h2>Payment history</h2><a class="more" href="#receipts">All receipts<i></i></a></header>${payHist()}</div>` : ''}
    ${B.can('quotes') ? `<div class="card"><header><h2>Quick price for a trip</h2></header><p class="muted" style="margin:0 0 12px">Type two towns. I find the real road distance in kilometres and work out a price you can turn into a quotation.</p><a class="btn dark" href="#quotes/freight">${B.ic('calc')}Open the trip price calculator</a></div>` : ''}
  </div></div>`;
  A2.bind(root, () => B.views.dashboard(root));
  U.$('.seen', root)?.addEventListener('click', () => { me.annSeen = new Date().toISOString(); B.save(); B.views.dashboard(root); });
};

// the dashboard's sign-in button: back to the sign-in screen, where anyone can sign in with their own PIN
document.addEventListener('click', e => { if (e.target.closest('.dash-switch')) B.signOut(); });
})();