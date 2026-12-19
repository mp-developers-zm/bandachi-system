/* views/fleet */
(()=>{
/* Fleet: vehicles with their papers and service, fuel and workshop records; more tabs in fleet-tabs.js */
const U = B.ui, E = B.esc, C = B.calc;
let tab = 'trucks';
const TFIELDS = [
  { k: 'photo', l: 'Photo of the vehicle', t: 'photo', wide: true },
  { k: 'reg', l: 'Number plate', req: true }, { k: 'model', l: 'Make and model', req: true },
  { k: 'type', l: 'Body type', t: 'sel', o: ['Refrigerated', 'Flatbed', 'Tipper', 'Tanker', 'Lowbed', 'Dropside', 'Trailer', 'Service vehicle'] }, { k: 'cap', l: 'Load (tonnes)', t: 'num' },
  { k: 'odo', l: 'Kilometres on the clock', t: 'num' }, { k: 'serviceKm', l: 'Next service at (km)', t: 'num' }, { k: 'serviceDate', l: 'Or next service date', t: 'date' }, { k: 'kmpl', l: 'Target km per litre', t: 'num', hint: 'Used to flag high fuel use.' },
  { k: 'roadTax', l: 'Road tax expires', t: 'date' }, { k: 'insurance', l: 'Insurance expires', t: 'date' },
  { k: 'fitness', l: 'Fitness certificate expires', t: 'date' }, { k: 'permit', l: 'Carrier permit expires', t: 'date' },
  { k: 'driver', l: 'Usual driver', t: 'sel', o: U.refOpts('staff', 'name', s => s.role === 'Driver') }, { k: 'status', l: 'Status', t: 'sel', o: ['Available', 'On trip', 'Workshop'] }, { k: 'track', l: 'Live tracking link', ph: 'https://…', hint: 'From your tracker company. Opens from the trip.', wide: true }
];
const FFIELDS = [{ k: 'truck', l: 'Truck', t: 'sel', o: U.refOpts('trucks', 'reg'), req: true }, { k: 'date', l: 'Date', t: 'date', d: B.today(), req: true }, { k: 'litres', l: 'Litres', t: 'num', req: true }, { k: 'price', l: 'Price per litre (K)', t: 'num' }, { k: 'station', l: 'Filling station' }, { k: 'odo', l: 'Kilometres on the clock', t: 'num' }, { k: 'trip', l: 'For trip (if any)', t: 'sel', o: () => [['', 'Not for a trip'], ...B.D.trips.filter(t => !t.hired && t.status !== 'Cancelled').slice(0, 40).map(t => [t.id, `${t.no} · ${t.from} to ${t.to}`])], hint: 'Its cost then counts in that trip\'s profit.' }];
const SFIELDS = [{ k: 'truck', l: 'Truck', t: 'sel', o: U.refOpts('trucks', 'reg'), req: true }, { k: 'date', l: 'Date', t: 'date', d: B.today(), req: true }, { k: 'work', l: 'Work done', req: true, wide: true }, { k: 'garage', l: 'Garage' }, { k: 'cost', l: 'Cost (K)', t: 'num' }, { k: 'odo', l: 'Kilometres on the clock', t: 'num' }, { k: 'full', l: 'This was a full service (sets the next one 10,000 km later)', t: 'check', wide: true }, { k: 'credit', l: 'On credit (pay the garage later)', t: 'check' }, { k: 'due', l: 'Pay the garage by', t: 'date' }];

B.fleetOpen = (id, again) => U.edit({ title: B.get('trucks', id).reg, fields: TFIELDS, rec: B.get('trucks', id), coll: 'trucks', wide: true, onSave: again });
const paper = (d, nm) => { const [t, k] = C.expiry(d); return d ? `<span class="pill ${k}" title="${E(nm)}">${E(nm)}: ${E(k === 'ok' ? B.d(d) : t)}</span>` : ''; };

B.views.fleet = (root, arg) => {
  const again = () => B.views.fleet(root), money = B.sees('money'); if (tab === 'profit' && !money) tab = 'trucks'; const m = B.month(B.today());
  const fuelM = B.D.fuel.filter(f => B.month(f.date) === m), litres = fuelM.reduce((s, f) => s + B.n(f.litres), 0);
  let body = '';
  if (tab === 'trucks') body = `<div class="fgrid">${B.D.trucks.map(t => { const left = B.n(t.serviceKm) - B.n(t.odo); return `<button class="fcard tilt" data-id="${E(t.id)}">${t.photo ? `<span class="fpic">${U.thumb(t.photo, t.reg)}</span>` : ''}<div class="fh"><b>${E(t.reg)}</b>${U.pill(t.status, t.status === 'On trip' ? 'warn' : t.status === 'Workshop' ? 'bad' : 'ok')}</div><span class="muted">${E(t.model)} · ${E(t.type)}${t.cap > 1 ? ` · ${t.cap} t` : ''}</span>
    <div class="papers">${paper(t.roadTax, 'Road tax')}${paper(t.insurance, 'Insurance')}${paper(t.fitness, 'Fitness')}${paper(t.permit, 'Permit')}</div>
    <small>${B.fmt(t.odo, 0)} km · ${left < 0 ? `<b style="color:var(--bad)">service ${B.fmt(-left, 0)} km overdue</b>` : `service in ${B.fmt(left, 0)} km`} · ${E(B.name('staff', t.driver))}</small></button>`; }).join('')}</div>`;
  if (tab === 'fuel') body = U.table([{ l: 'Date', v: f => B.d(f.date) }, { l: 'Truck', v: f => E(B.get('trucks', f.truck)?.reg || '') }, { l: 'Litres', r: 1, v: f => B.fmt(f.litres, 0) }, { l: 'Station', v: f => E(f.station || '') }, money && { l: 'Cost', r: 1, v: f => B.money(B.n(f.litres) * B.n(f.price)) }].filter(Boolean), [...B.D.fuel].sort((a, b) => b.date.localeCompare(a.date)), 'No fuel recorded.');
  if (tab === 'service') body = U.table([{ l: 'Date', v: s => B.d(s.date) }, { l: 'Truck', v: s => E(B.get('trucks', s.truck)?.reg || '') }, { l: 'Work', v: s => `${E(s.work)}<span class="sub">${E(s.garage || '')}</span>` }, money && { l: 'Cost', r: 1, v: s => B.money(s.cost) }].filter(Boolean), [...B.D.services].sort((a, b) => b.date.localeCompare(a.date)), 'No workshop records.');
  const X = B.fleetTabs[tab]; if (X) body = X.body();
  const add = { trucks: ['New vehicle', 'trucks', TFIELDS], fuel: ['Record fuel', 'fuel', FFIELDS], service: ['Record workshop work', 'services', SFIELDS] }[tab] || (X?.add ? [X.add] : null);
  const TABS = [['trucks', 'Vehicles'], ['drivers', 'Drivers'], ['fuel', 'Fuel'], ['eff', 'Fuel efficiency'], ['service', 'Workshop'], ['tyres', 'Tyres'], ...(money ? [['profit', 'Profit per truck']] : [])];
  root.innerHTML = U.band({ title: 'Fleet and fuel', sub: 'Trucks, their papers and services, and every litre of fuel. Expiring papers show up in Checks a month ahead.', acts: add ? `<button class="btn white add">${B.ic('plus')}${add[0]}</button>` : '',
    figs: [{ l: 'Vehicles', v: String(B.D.trucks.length) }, { l: 'Available now', v: String(B.D.trucks.filter(t => t.status === 'Available').length) }, { l: 'Fuel this month', v: `${B.fmt(litres, 0)} L` }, money && { l: 'Fuel cost this month', v: B.kshort(fuelM.reduce((s, f) => s + B.n(f.litres) * B.n(f.price), 0)) }].filter(Boolean) }) + `
  <div class="content"><div class="card"><div class="tools">${U.tabs(TABS, tab)}</div>${body}</div></div>`;
  U.bindTabs(root, t => { tab = t; again(); });
  U.tilt(root);
  U.$$('.fcard', root).forEach(b => (b.onclick = () => B.fleetOpen(b.dataset.id, again)));
  if (X) { X.bind?.(root, again); U.rowClicks(root, id => X.open(id, again)); U.$('.add', root)?.addEventListener('click', () => X.create(again)); return; }
  U.rowClicks(root, id => { const coll = tab === 'fuel' ? 'fuel' : 'services'; U.edit({ title: 'Edit record', fields: tab === 'fuel' ? FFIELDS : SFIELDS, rec: B.get(coll, id), coll, onSave: again }); });
  U.$('.add', root).onclick = () => U.edit({ title: add[0], fields: add[2], rec: add[1] === 'fuel' ? { price: B.D.settings.fuelPrice } : {}, coll: add[1], wide: add[1] === 'trucks', onSave: (o, isNew) => {
    if (o && isNew && (add[1] === 'fuel' || add[1] === 'services')) { const t = B.get('trucks', o.truck); if (t && B.n(o.odo) > B.n(t.odo)) t.odo = B.n(o.odo); if (o.full && t) t.serviceKm = B.n(o.odo || t.odo) + 10000; if (add[1] === 'services' && o.cost && !o.credit) B.put('expenses', { date: o.date, division: 'Logistics', cat: 'Repairs', amount: o.cost, payee: o.garage, note: `${t?.reg}: ${o.work}`, receipt: '' }); B.save(); }
    again();
  } });
  if (arg && B.get('trucks', arg)) U.$(`.fcard[data-id="${CSS.escape(arg)}"]`, root)?.click();
};

})();