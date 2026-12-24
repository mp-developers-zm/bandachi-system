/* app/shell */
(()=>{
/* The app frame: top bar with the section's page tabs, a floating icon rail for the sections, quick search, router with permission checks */
const U = B.ui, E = B.esc;
// sections: [name, icon, pages]; page: [route, label, icon, module ('*' = everyone, 'a|b' = either one, 'admin' = admin only, 'mod:sens' needs that sensitive key), short tab label]
const NAV = [
  ['Today', 'grid', [['dashboard', 'Dashboard', 'home', 'dashboard'], ['tasks', 'Tasks', 'check', '*'], ['weekly', 'Weekly reports', 'doc', '*', 'Weekly'], ['chat', 'Team chat', 'whats', '*', 'Chat'], ['checks', 'Checks', 'flag', '*'], ['files', 'Files', 'doc', '*'], ['approvals', 'Approvals', 'check', 'approver']]],
  ['Sales', 'quote', [['enquiries', 'Enquiries', 'search', 'enquiries'], ['clients', 'Clients', 'client', '*'], ['quotes', 'Quotations', 'quote', 'quotes'], ['orders', 'Orders', 'cart', 'quotes|stock'], ['suppliers', 'Suppliers and buying', 'box', 'quotes', 'Suppliers'], ['invoices', 'Invoices and receipts', 'invoice', 'invoices', 'Invoices'], ['credit', 'Credit and statements', 'client', 'invoices', 'Credit'], ['letters', 'Letters', 'doc', 'letters']]],
  ['Logistics', 'truck', [['trips', 'Trips', 'route', 'trips'], ['waybills', 'Delivery notes', 'note', 'trips'], ['fleet', 'Fleet and fuel', 'truck', 'fleet', 'Fleet'], ['tracking', 'Client tracking', 'pin', 'trips', 'Tracking'], ['inspections', 'Truck checks', 'check', 'fleet', 'Checks'], ['incidents', 'Incidents', 'flag', 'fleet'], ['parts', 'Parts store', 'wrench', 'fleet', 'Parts'], ['treports', 'Transport reports', 'chart', 'trips', 'Reports']]],
  ['Supply and tenders', 'box', [['stock', 'Stock and buying', 'box', 'stock', 'Stock'], ['rfq', 'Supplier prices', 'cart', 'stock', 'Prices'], ['equipment', 'Equipment', 'wrench', 'stock'], ['tenders', 'Tenders', 'star', 'tenders'], ['projects', 'Projects', 'hard', 'projects'], ['compliance', 'Compliance papers', 'shield', '*', 'Papers']]],
  ['People', 'people', [['people', 'Staff', 'people', 'people'], ['attendance', 'Attendance', 'id', 'admin'], ['work', 'Work', 'bolt', 'admin'], ['payroll', 'Payroll', 'cash', 'payroll']]],
  ['Money', 'cash', [['expenses', 'Expenses', 'receipt', 'expenses'], ['reports', 'Reports', 'chart', 'reports'], ['books', 'Books', 'doc', 'reports:finance'], ['cashflow', 'Cash forecast', 'chart', 'reports:finance', 'Forecast'], ['bank', 'Bank matching', 'bank', 'expenses:finance', 'Bank'], ['claims', 'Claims and petty cash', 'receipt', '*', 'Claims'], ['loans', 'Loans', 'bank', 'expenses:finance']]],
  ['Settings', 'gear', [['settings', 'Settings', 'gear', 'admin']]]
];
const ALIAS = { receipts: 'invoices' };
const ROUTES = Object.fromEntries(NAV.flatMap(g => g[2].map(r => [r[0], { r, g }])));
B.allowed = route => { const x = ROUTES[route]; if (!x) return false; const [m, sens] = x.r[3].split(':'); if (m === 'approver') return B.isAdmin() || !!B.approve?.isSigner?.(); return m === '*' || (m === 'admin' ? B.isAdmin() : m.split('|').some(B.can) && (m !== 'payroll' || B.sees('payroll')) && (!sens || B.sees(sens))); };
B.theme = () => { const t = B.D.settings.theme, dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches); document.documentElement.dataset.theme = dark ? 'dark' : 'light'; document.documentElement.style.colorScheme = dark ? 'dark' : 'light'; };

const badge = k => (k === 'checks' ? B.checks().filter(c => c.k === 'bad').length : k === 'tasks' ? B.jobs.badge() : k === 'weekly' ? B.wr.badge() : k === 'chat' ? B.chat.unread() : k === 'approvals' ? (B.isAdmin() ? B.approve.waiting().length + B.jobcost.waiting().length : B.approve.isSigner?.() ? B.approve.coWaiting().length : 0) : k === 'orders' ? (B.isAdmin() ? 0 : B.jobcost.badge()) : 0);
const secPages = g => g[2].filter(r => B.allowed(r[0]));
const secBadge = g => g[2].reduce((s, r) => s + (B.allowed(r[0]) && r[0] !== 'checks' ? badge(r[0]) : 0), 0);
const railBtn = g => { const p = secPages(g); return p.length ? `<a href="#${p[0][0]}" class="rb" data-g="${E(g[0])}" aria-label="${E(g[0])}">${B.ic(g[1])}<span class="tip">${E(g[0])}</span><b class="badge" data-gb="${E(g[0])}" hidden></b></a>` : ''; };

const fab = () => {
  const acts = [B.allowed('quotes') && ['#quotes/new', 'quote', 'New quotation'], B.allowed('trips') && ['#trips/new', 'truck', 'New trip'], B.allowed('expenses') && ['#expenses/new', 'receipt', 'New expense']].filter(Boolean);
  return acts.length ? `<div class="fab"><button class="main-b" aria-label="Add something new" aria-expanded="false">${B.ic('plus')}</button>${acts.map(([h, ic, l], i) => `<a class="act" href="${h}" style="--i:${i + 1}" aria-label="${l}">${B.ic(ic)}</a>`).join('')}</div><div class="fab-labels" aria-hidden="true">${acts.slice().reverse().map(a => `<span><b>${a[2]}</b></span>`).join('')}</div>` : '';
};
B.renderShell = () => {
  const me = B.me(), main = NAV.filter(g => g[0] !== 'Settings');
  document.getElementById('root').innerHTML = `<div class="field" aria-hidden="true"><i></i><i></i></div>
  <div class="app">
    <header class="topbar"><a class="brand" href="#dashboard" aria-label="Bandachi, dashboard"><span class="mark"><img src="${B_IMG.mark}" alt=""></span><span class="bn"><b>BANDACHI</b><small>ENTERPRISES LTD</small></span></a>
      <nav class="ptabs" aria-label="Pages in this section"></nav>
      <div class="tacts">${B.syncUI.pill()}<button class="rnd search" aria-label="Search everything (Ctrl K)">${B.ic('search')}</button>${B.allowed('chat') ? `<a class="rnd" href="#chat" aria-label="Team chat">${B.ic('whats')}<b class="badge" data-b="chat" hidden></b></a>` : ''}<a class="rnd" href="#checks" aria-label="Checks">${B.ic('bell')}<b class="badge" data-b="checks" hidden></b></a>
      <button class="who" aria-label="Your account"><span class="av">${E(B.initials(me.name))}</span><span class="wn">${E(me.name.split(' ')[0])}</span></button></div></header>
    <aside class="rail" aria-label="Sections"><div class="rail-g">${main.map(railBtn).join('')}</div><div class="rail-g end">${railBtn(NAV.find(g => g[0] === 'Settings'))}<button class="rb out" aria-label="Sign out">${B.ic('exit')}<span class="tip">Sign out</span></button></div></aside>
    <main class="main"><div class="view" id="view"></div><footer class="credit"><span>Developed by iSell · Powered by M&amp;P Developers</span><span class="logos"><img src="${B_IMG.isell}" alt="iSell"><img src="${B_IMG.mp}" alt="M&amp;P Developers"></span></footer></main>
  </div>${fab()}`;
  U.$('.topbar .search').onclick = palette;
  const f = U.$('.fab'); if (f) { const t = open => { f.classList.toggle('open', open); U.$('.main-b', f).setAttribute('aria-expanded', open); }; U.$('.main-b', f).onclick = () => t(!f.classList.contains('open')); U.$$('.act', f).forEach(a => a.addEventListener('click', () => t(false))); }
  U.$('.rail .out').onclick = () => B.signOut();
  U.$('.who').onclick = e => U.menu(e.currentTarget, [{ label: 'Change my PIN', icon: 'lock', fn: () => B.changePin() }, { label: 'Sign out', icon: 'x', fn: () => B.signOut() }]);
  B.route();
  B.syncUI.draw();
  B.x2.signInAlerts();
};

B.badges = () => {
  U.$$('.topbar .badge, .ptabs .badge').forEach(b => { const n = badge(b.dataset.b); b.textContent = n > 99 ? '99+' : n || ''; b.hidden = !n; });
  U.$$('.rail .badge').forEach(b => { const g = NAV.find(x => x[0] === b.dataset.gb); b.hidden = !(g && secBadge(g)); });
};
const drawTabs = (g, name) => {
  const nav = U.$('.ptabs'); if (!nav) return;
  const pages = secPages(g);
  nav.innerHTML = `<span class="sec">${E(g[0])}</span>${pages.length > 1 ? pages.map(([k, l, , , s]) => `<a href="#${k}" class="${k === name ? 'on' : ''}" ${k === name ? 'aria-current="page"' : ''}>${E(s || l)}<b class="badge" data-b="${k}" hidden></b></a>`).join('') : ''}`;
  const on = U.$('.ptabs a.on'); if (on && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = on.offsetLeft - nav.clientWidth / 2 + on.offsetWidth / 2;
};
B.route = () => {
  if (!B.me()) return;
  const [raw, ...rest] = (location.hash.slice(1) || 'dashboard').split('/'), arg = rest.join('/') || undefined, name = ALIAS[raw] || raw;
  const root = document.getElementById('view'); if (!root) return;
  document.querySelectorAll('.sheet-wrap,.dlg-wrap,.menu-pop').forEach(x => x.remove());
  const view = B.views[name], x = ROUTES[name];
  if (!view || !x) { location.hash = '#dashboard'; return; }
  U.$$('.rail .rb[data-g]').forEach(a => { const on = a.dataset.g === x.g[0]; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); });
  drawTabs(x.g, name);
  if (!B.allowed(name)) { root.innerHTML = U.band({ title: 'Not open for you', sub: 'This part of the system is not part of your role. Ask the admin if your work needs it.' }); return; }
  B.cur = { name, arg: raw === 'receipts' ? 'receipts' : arg };
  try { view(root, B.cur.arg); } catch (err) { console.error(err); root.innerHTML = U.band({ title: 'Something went wrong', sub: 'This page could not load. Your data is safe. Try another page, then come back.' }); }
  root.classList.remove('vin'); void root.offsetWidth; root.classList.add('vin'); // not 'np': that class is the number pop-in, which is inline-flex and squeezed every page into a column
  scrollTo({ top: 0 });
  B.badges(); B.work.page();
};

// Ctrl K: jump to a page or find a client, document, tender, trip or truck run
const palette = () => {
  if (U.$('.pal-wrap')) return;
  const items = [...NAV.flatMap(g => g[2]).filter(r => B.allowed(r[0])).map(r => ({ t: r[1], s: 'Page', go: '#' + r[0], ic: r[2] })),
    ...(B.allowed('clients') ? B.D.clients.map(c => ({ t: c.name, s: 'Client', go: '#clients/' + c.id, ic: 'client' })) : []),
    ...(B.allowed('quotes') ? B.D.quotes.map(q => ({ t: `Quotation ${q.no} · ${B.name('clients', q.client)}`, s: 'Quotation', go: '#quotes/' + q.id, ic: 'quote' })) : []),
    ...(B.allowed('invoices') ? B.D.invoices.map(i => ({ t: `Invoice ${i.no} · ${B.name('clients', i.client)}`, s: 'Invoice', go: '#invoices/' + i.id, ic: 'invoice' })) : []),
    ...(B.allowed('tenders') ? B.D.tenders.map(t => ({ t: `${t.title} · ${t.ref}`, s: 'Tender', go: '#tenders/' + t.id, ic: 'star' })) : []),
    ...(B.allowed('trips') ? B.D.trips.map(t => ({ t: `Trip ${t.no} · ${t.from} to ${t.to}`, s: 'Trip', go: '#trips/' + t.id, ic: 'route' })) : []),
    ];
  const w = document.createElement('div'); w.className = 'dlg-wrap pal-wrap'; w.innerHTML = `<div class="pal" role="dialog" aria-label="Search"><input placeholder="Type a name, number or page" aria-label="Search"><div class="res"></div></div>`; document.body.append(w);
  const inp = U.$('input', w), res = U.$('.res', w); let sel = 0, hits = [];
  const draw = () => { const q = inp.value.toLowerCase().trim(); hits = (q ? items.filter(i => i.t.toLowerCase().includes(q)) : items.slice(0, 9)).slice(0, 12); sel = Math.min(sel, Math.max(0, hits.length - 1)); res.innerHTML = hits.map((h, i) => `<button class="${i === sel ? 'sel' : ''}" data-i="${i}">${B.ic(h.ic)}<span>${E(h.t)}</span><small>${h.s}</small></button>`).join('') || '<p class="muted" style="padding:14px">Nothing found.</p>'; U.$$('button', res).forEach(b => (b.onclick = () => go(hits[+b.dataset.i]))); };
  const close = () => w.remove(), go = h => { if (!h) return; close(); location.hash = h.go; };
  inp.oninput = () => { sel = 0; draw(); };
  inp.onkeydown = e => { if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, hits.length - 1); draw(); e.preventDefault(); } if (e.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); draw(); e.preventDefault(); } if (e.key === 'Enter') go(hits[sel]); if (e.key === 'Escape') close(); };
  w.onclick = e => { if (e.target === w) close(); };
  draw(); inp.focus();
};
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && B.me()) { e.preventDefault(); palette(); } });
addEventListener('hashchange', () => B.route());

})();