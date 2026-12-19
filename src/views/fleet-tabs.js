/* views/fleet-tabs */
(()=>{
/* Fleet tabs beyond vehicles: drivers (licences, allowance, advances), fuel efficiency, tyres register and profit per truck */
const U = B.ui, E = B.esc, L = B.logi, C = B.calc;
let per = 'quarter';
const perChips = () => `<div class="chips">${L.PERIODS.map(([k, l]) => `<button class="chip ${per === k ? 'on' : ''}" data-p="${k}">${l}</button>`).join('')}</div>`;
const bindPer = (root, again) => U.$$('[data-p]', root).forEach(b => (b.onclick = () => { per = b.dataset.p; again(); }));
const DF = [{ k: 'name', l: 'Full name', req: true }, { k: 'phone', l: 'Phone' }, { k: 'lic', l: 'Licence class', ph: 'e.g. C1, D' }, { k: 'licNo', l: 'Licence number' }, { k: 'licExp', l: 'Licence expires', t: 'date' }, { k: 'allowance', l: 'Daily allowance on the road (K)', t: 'num' }, { k: 'passport', l: 'Has a valid passport for Congo runs', t: 'check' }];
const TY = () => [{ k: 'serial', l: 'Serial number', req: true }, { k: 'brand', l: 'Brand' }, { k: 'size', l: 'Size', ph: '315/80R22.5' }, { k: 'status', l: 'Status', t: 'sel', o: ['Fitted', 'Spare', 'Scrapped'], d: 'Fitted' },
  { k: 'truck', l: 'On truck', t: 'sel', o: U.refOpts('trucks', 'reg', t => t.type !== 'Service vehicle') }, { k: 'pos', l: 'Position', t: 'sel', o: ['Steer left', 'Steer right', 'Drive 1 left out', 'Drive 1 left in', 'Drive 1 right in', 'Drive 1 right out', 'Drive 2 left out', 'Drive 2 left in', 'Drive 2 right in', 'Drive 2 right out', 'Trailer axle 1', 'Trailer axle 2', 'Trailer axle 3', 'Spare wheel'] },
  { k: 'fitOdo', l: 'Truck km when fitted', t: 'num' }, { k: 'kmPrev', l: 'Km run before (other trucks)', t: 'num', d: 0 }, { k: 'date', l: 'Bought or fitted on', t: 'date', d: B.today() }, ...(B.sees('money') ? [{ k: 'cost', l: 'Cost (K)', t: 'num' }] : []), { k: 'notes', l: 'Notes', wide: true }];

B.fleetTabs = {
  drivers: {
    label: 'Drivers', add: 'New driver',
    body: () => { const money = B.sees('money'), D = B.D.staff.filter(s => s.role === 'Driver').map(s => ({ ...s, _t: B.D.trips.filter(t => t.driver === s.id && t.status !== 'Cancelled').length, _a: L.advBal(s.id), _on: B.D.trips.find(t => t.driver === s.id && ['Loading', 'In transit'].includes(t.status)) }));
      return U.table([{ l: 'Driver', v: s => `<b>${E(s.name)}</b><span class="sub">${E(s.phone || 'no phone')}</span>` }, { l: 'Licence', v: s => s.lic ? `${E(s.lic)}${s.licNo ? ' · ' + E(s.licNo) : ''}<span class="sub">${s.licExp ? `to ${B.d(s.licExp)}` : 'no expiry date'}</span>` : U.pill('No licence on file', 'warn') }, { l: 'Now', v: s => s._on ? `${U.pill('On a trip', 'warn')}<span class="sub">${E(s._on.no)} to ${E(s._on.to)}</span>` : U.pill('Free', 'ok') }, { l: 'Trips', r: 1, v: s => String(s._t) }, money && { l: 'Allowance a day', r: 1, v: s => B.money(s.allowance || B.D.settings.allowance) }, money && { l: 'Advance held', r: 1, v: s => s._a ? `<b class="neg">${B.money(s._a)}</b>` : '—' }].filter(Boolean), D, 'No drivers yet. Add staff with the job Driver.'); },
    open: (id, again) => U.edit({ title: 'Driver', fields: DF, rec: B.get('staff', id), coll: 'staff', del: false, onSave: again }),
    create: again => U.edit({ title: 'New driver', fields: DF, rec: { role: 'Driver', dept: 'Logistics', start: B.today(), basic: 0, housing: 0, transport: 0, other: 0 }, coll: 'staff', onSave: (o, isNew) => { if (o && isNew) { o.role = 'Driver'; o.dept = 'Logistics'; B.save(); } again(); } })
  },
  eff: {
    label: 'Fuel efficiency',
    body: () => { const p = L.period(per), money = B.sees('money'), rows = B.D.trucks.filter(t => t.type !== 'Trailer' && t.type !== 'Service vehicle').map(t => ({ id: t.id, t, ...L.fuelStats(t.id, p) }));
      return `<div class="tools">${perChips()}</div>${U.table([{ l: 'Truck', v: r => `<b>${E(r.t.reg)}</b><span class="sub">${E(r.t.model)}</span>` }, { l: 'Litres', r: 1, v: r => B.fmt(r.litres, 0) }, { l: 'Km between fills', r: 1, v: r => r.km ? B.fmt(r.km, 0) : '—' }, { l: 'Km per litre', r: 1, v: r => r.kmpl ? `<b class="${r.kmpl < r.target * 0.85 ? 'neg' : ''}">${r.kmpl}</b>` : '<span class="faint">needs two fills with km</span>' }, { l: 'Target', r: 1, v: r => String(r.target) }, { l: '', v: r => !r.kmpl ? '' : r.kmpl < r.target * 0.85 ? U.pill('Below target', 'bad') : r.kmpl < r.target ? U.pill('A bit low', 'warn') : U.pill('Good', 'ok') }, money && { l: 'Fuel per km', r: 1, v: r => r.cpk ? B.money(r.cpk) : '—' }].filter(Boolean), rows)}<p class="faint">Record the kilometres on the clock with every fill and the system works out km per litre. Set each truck's target in its details.</p>`; },
    bind: bindPer, open: (id, again) => B.fleetOpen(id, again)
  },
  tyres: {
    label: 'Tyres', add: 'Add a tyre',
    body: () => { const money = B.sees('money'), rows = B.D.tyres.map(t => ({ ...t, _k: L.tyreKm(t), _c: L.tyreCpk(t) })).sort((a, b) => (a.status === 'Scrapped') - (b.status === 'Scrapped') || b._k - a._k);
      return U.table([{ l: 'Tyre', v: t => `<b>${E(t.serial)}</b><span class="sub">${E(t.brand || '')} ${E(t.size || '')}</span>` }, { l: 'Where', v: t => t.status === 'Fitted' ? `${E(B.get('trucks', t.truck)?.reg || '?')}<span class="sub">${E(t.pos || '')}</span>` : E(t.status) }, { l: 'Km run', r: 1, v: t => `<span class="${t._k > 90000 ? 'neg' : ''}">${B.fmt(t._k, 0)}</span>` }, money && { l: 'Cost', r: 1, v: t => B.money(t.cost) }, money && { l: 'Cost per 1,000 km', r: 1, v: t => t._c ? B.money(t._c * 1000) : '—' }, { l: '', v: t => U.pill(t.status, t.status === 'Fitted' ? 'ok' : t.status === 'Spare' ? 'blue' : '') }].filter(Boolean), rows, 'No tyres recorded.'); },
    open: (id, again) => { const t = B.get('tyres', id), was = { truck: t.truck, status: t.status }; U.edit({ title: `Tyre ${t.serial}`, fields: TY(), rec: t, coll: 'tyres', onSave: o => { if (o && o.status === 'Fitted' && (o.truck !== was.truck || was.status !== 'Fitted')) { const prev = B.get('trucks', was.truck); if (was.status === 'Fitted' && prev) o.kmPrev = B.n(o.kmPrev) + Math.max(0, B.n(prev.odo) - B.n(o.fitOdo)); o.fitOdo = B.n(B.get('trucks', o.truck)?.odo); B.save(); } else if (o && was.status === 'Fitted' && o.status !== 'Fitted') { const prev = B.get('trucks', was.truck); if (prev) { o.kmPrev = B.n(o.kmPrev) + Math.max(0, B.n(prev.odo) - B.n(o.fitOdo)); B.save(); } } again(); } }); },
    create: again => U.edit({ title: 'Add a tyre', fields: TY(), coll: 'tyres', onSave: (o, isNew) => { if (o && isNew && o.status === 'Fitted' && !o.fitOdo) { o.fitOdo = B.n(B.get('trucks', o.truck)?.odo); B.save(); } again(); } })
  },
  profit: {
    label: 'Profit per truck', money: true,
    body: () => { const rows = L.truckPL(L.period(per)).map(x => ({ id: x.tr.id, ...x })), top = Math.max(1, ...rows.map(r => Math.abs(r.profit)));
      return `<div class="tools">${perChips()}</div>${U.table([{ l: 'Truck', v: r => `<b>${E(r.tr.reg)}</b><span class="sub">${r.trips} trips · ${B.fmt(r.km, 0)} km</span>` }, { l: 'Income', r: 1, v: r => B.money(r.income, 0) }, { l: 'Trip costs', r: 1, v: r => B.money(r.tripCosts, 0) }, { l: 'Workshop, tyres, parts', r: 1, v: r => B.money(r.work, 0) }, { l: 'Cost per km', r: 1, v: r => r.cpk ? B.money(r.cpk) : '—' }, { l: 'Profit', r: 1, v: r => `<b class="${r.profit < 0 ? 'neg' : ''}">${B.money(r.profit, 0)}</b><div class="bar mini ${r.profit < 0 ? 'neg' : ''}"><i style="width:${Math.round(Math.abs(r.profit) / top * 100)}%"></i></div>` }], rows)}`; },
    bind: bindPer, open: (id, again) => B.fleetOpen(id, again)
  }
};

})();