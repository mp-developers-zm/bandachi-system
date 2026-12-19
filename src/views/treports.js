/* views/treports */
(()=>{
/* Transport reports: by client, by route, driver performance, truck use and cost per km, fuel efficiency, maintenance cost */
const U = B.ui, E = B.esc, C = B.calc, L = B.logi;
let rep = 'client', per = 'quarter';
const grp = (list, key) => Object.values(list.reduce((m, t) => { const k = key(t); (m[k] = m[k] || { id: k, k, list: [] }).list.push(t); return m; }, {}));
const agg = g => ({ ...g, trips: g.list.length, km: g.list.reduce((s, t) => s + B.n(t.km), 0), tonnes: g.list.reduce((s, t) => s + B.n(t.tonnes), 0), income: g.list.reduce((s, t) => s + C.freightK(t), 0), cost: g.list.reduce((s, t) => s + C.tripCost(t), 0) });
const fin = r => ({ ...r, profit: r.income - r.cost, margin: r.income ? Math.round((r.income - r.cost) / r.income * 100) : 0 });

const REPORTS = {
  client: ['By client', P => grp(P.trips, t => B.name('clients', t.client) || 'No client').map(agg).map(fin).sort((a, b) => b.income - a.income),
    m => [{ l: 'Client', v: r => `<b>${E(r.k)}</b>` }, { l: 'Trips', r: 1, v: r => String(r.trips) }, { l: 'Tonnes', r: 1, v: r => B.fmt(r.tonnes, 0) }, m && { l: 'Income', r: 1, v: r => B.money(r.income, 0) }, m && { l: 'Profit', r: 1, v: r => `<span class="${r.profit < 0 ? 'neg' : ''}">${B.money(r.profit, 0)}</span><span class="sub">${r.margin}%</span>` }]],
  route: ['By route', P => grp(P.trips, t => `${t.from} → ${t.to}`).map(agg).map(fin).sort((a, b) => b.trips - a.trips),
    m => [{ l: 'Route', v: r => `<b>${E(r.k)}</b>` }, { l: 'Trips', r: 1, v: r => String(r.trips) }, { l: 'Km each way', r: 1, v: r => B.fmt(r.km / r.trips, 0) }, m && { l: 'Average price', r: 1, v: r => B.money(r.income / r.trips, 0) }, m && { l: 'Average profit', r: 1, v: r => `<span class="${r.profit < 0 ? 'neg' : ''}">${B.money(r.profit / r.trips, 0)}</span>` }]],
  driver: ['Driver performance', P => grp(P.trips.filter(t => !t.hired), t => t.driver || 'none').map(agg).map(fin).map(r => { const late = r.list.filter(t => t.status !== 'Cancelled' && t.ret && t.back && t.back > t.ret).length, pods = r.list.filter(t => ['Delivered', 'POD received', 'Invoiced'].includes(t.status)); return { ...r, k: B.name('staff', r.k) || 'No driver', late, pod: pods.length ? Math.round(pods.filter(t => t.pod).length / pods.length * 100) : 100, adv: r.k !== 'none' ? L.advBal(r.k) : 0, l100: r.list.filter(t => t.fuelL && t.km).length ? Math.round(r.list.reduce((s, t) => s + B.n(t.fuelL), 0) / r.list.filter(t => t.fuelL).reduce((s, t) => s + B.n(t.km) * 2, 0) * 100) : 0 }; }).sort((a, b) => b.trips - a.trips),
    m => [{ l: 'Driver', v: r => `<b>${E(r.k)}</b>` }, { l: 'Trips', r: 1, v: r => String(r.trips) }, { l: 'Km driven', r: 1, v: r => B.fmt(r.km * 2, 0) }, { l: 'Fuel L/100 km', r: 1, v: r => r.l100 ? String(r.l100) : '—' }, { l: 'Delivery notes back', r: 1, v: r => `${r.pod}%` }, m && { l: 'Advance held', r: 1, v: r => r.adv ? B.money(r.adv, 0) : '—' }]],
  truck: ['Truck use and cost per km', P => L.truckPL(P.p).map(x => ({ id: x.tr.id, ...x, util: Math.min(100, Math.round(P.trips.filter(t => t.truck === x.tr.id && t.depart && t.ret).reduce((s, t) => s + Math.max(1, B.daysTo(t.ret) - B.daysTo(t.depart) + 1), 0) / Math.max(1, P.days) * 100)) })),
    m => [{ l: 'Truck', v: r => `<b>${E(r.tr.reg)}</b><span class="sub">${E(r.tr.model || '')}</span>` }, { l: 'Trips', r: 1, v: r => String(r.trips) }, { l: 'Km', r: 1, v: r => B.fmt(r.km, 0) }, { l: 'Days on the road', r: 1, v: r => `${r.util}%` }, m && { l: 'Cost per km', r: 1, v: r => r.cpk ? B.money(r.cpk) : '—' }, m && { l: 'Profit', r: 1, v: r => `<span class="${r.profit < 0 ? 'neg' : ''}">${B.money(r.profit, 0)}</span>` }]],
  fuel: ['Fuel efficiency', P => B.D.trucks.filter(t => t.type !== 'Trailer' && t.type !== 'Service vehicle').map(t => ({ id: t.id, t, ...L.fuelStats(t.id, P.p) })).sort((a, b) => (a.kmpl || 99) - (b.kmpl || 99)),
    m => [{ l: 'Truck', v: r => `<b>${E(r.t.reg)}</b>` }, { l: 'Litres', r: 1, v: r => B.fmt(r.litres, 0) }, { l: 'Km', r: 1, v: r => r.km ? B.fmt(r.km, 0) : '—' }, { l: 'Km per litre', r: 1, v: r => r.kmpl ? `<b class="${r.kmpl < r.target * 0.85 ? 'neg' : ''}">${r.kmpl}</b><span class="sub">target ${r.target}</span>` : '—' }, m && { l: 'Fuel cost', r: 1, v: r => B.money(r.cost, 0) }, m && { l: 'Fuel per km', r: 1, v: r => r.cpk ? B.money(r.cpk) : '—' }]],
  maint: ['Maintenance cost', P => B.D.trucks.filter(t => t.type !== 'Service vehicle').map(t => { const sv = B.D.services.filter(s => s.truck === t.id && L.inP(s.date, P.p)), ty = B.D.tyres.filter(x => x.truck === t.id && L.inP(x.date, P.p)), pt = B.D.parts.flatMap(p => (p.moves || []).filter(x => x.type === 'out' && x.truck === t.id && L.inP(x.date, P.p))); const work = sv.reduce((s, x) => s + B.n(x.cost), 0), tyres = ty.reduce((s, x) => s + B.n(x.cost), 0), parts = pt.reduce((s, x) => s + B.n(x.qty) * B.n(x.cost), 0); return { id: t.id, t, jobs: sv.length, work, tyres, parts, total: work + tyres + parts }; }).sort((a, b) => b.total - a.total),
    m => [{ l: 'Truck', v: r => `<b>${E(r.t.reg)}</b>` }, { l: 'Workshop jobs', r: 1, v: r => String(r.jobs) }, m && { l: 'Workshop', r: 1, v: r => B.money(r.work, 0) }, m && { l: 'Tyres', r: 1, v: r => B.money(r.tyres, 0) }, m && { l: 'Parts', r: 1, v: r => B.money(r.parts, 0) }, m && { l: 'Total', r: 1, v: r => `<b>${B.money(r.total, 0)}</b>` }]]
};

B.views.treports = root => {
  const again = () => B.views.treports(root), money = B.sees('money'), p = L.period(per);
  const days = Math.max(1, Math.min(B.daysTo(p[1]), 0) - B.daysTo(p[0]) + 1), trips = B.D.trips.filter(t => t.status !== 'Cancelled' && L.inP(t.depart, p));
  const [title, make, cols] = REPORTS[rep], rows = make({ trips, p, days }), cl = cols(money).filter(Boolean), tot = agg({ list: trips });
  root.innerHTML = U.band({ title: 'Transport reports', sub: `${p[2]}: which clients, routes, drivers and trucks make money, and where fuel and repairs go.`, acts: `<button class="btn white csv">${B.ic('down')}Download CSV</button>`,
    figs: [{ l: 'Trips', v: String(tot.trips) }, { l: 'Km each way', v: B.fmt(tot.km, 0) }, money && { l: 'Income', v: B.kshort(tot.income) }, money && { l: 'Profit', v: B.kshort(tot.income - tot.cost), hot: tot.income < tot.cost }].filter(Boolean) }) + `
  <div class="content"><div class="card"><div class="tools">${U.tabs(Object.entries(REPORTS).map(([k, v]) => [k, v[0]]), rep)}</div><div class="tools"><div class="chips">${L.PERIODS.map(([k, l]) => `<button class="chip ${per === k ? 'on' : ''}" data-p="${k}">${l}</button>`).join('')}</div></div>
  <h2 class="board-t">${E(title)}</h2>${U.table(cl, rows, 'No trips in this period.')}</div></div>`;
  U.bindTabs(root, t => { rep = t; again(); });
  U.$$('[data-p]', root).forEach(b => (b.onclick = () => { per = b.dataset.p; again(); }));
  U.$('.csv', root).onclick = () => { const strip = h => String(h).replace(/<span class="sub">/g, ' (').replace(/<\/span>(?=$)/, ')').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"'); L.csv(`bandachi-${rep}-${per}`, cl.map(c => c.l), rows.map(r => cl.map(c => strip(c.v(r))))); };
};

})();