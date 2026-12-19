/* views/trips */
(()=>{
/* Logistics: trips and bookings on a board from planned to invoiced, priced per trip, tonne or km, in kwacha or dollars, own or hired trucks */
const U = B.ui, E = B.esc, C = B.calc, L = B.logi;
const STAGES = ['Planned', 'Loading', 'In transit', 'Delivered', 'POD received', 'Invoiced'];
B.TRIP_STAGES = STAGES;
let mode = 'board', ts = '', filt = 'all';

const own = s => s.type !== 'Service vehicle' && s.type !== 'Trailer';
const FIELDS = () => [
  { t: 'h', l: 'Load' },
  { k: 'client', l: 'Client', t: 'sel', o: U.refOpts('clients'), req: true }, { k: 'cargo', l: 'Cargo', req: true, ph: 'e.g. Copper cathodes' },
  { k: 'from', l: 'Loading point', req: true }, { k: 'to', l: 'Delivery point', req: true },
  { k: 'km', l: 'Distance one way (km)', t: 'num', req: true }, { k: 'tonnes', l: 'Tonnes', t: 'num' },
  { k: 'po', l: 'Client order or PO number' }, { k: 'status', l: 'Stage', t: 'sel', o: STAGES, d: 'Planned' },
  { t: 'h', l: 'Price' },
  { k: 'basis', l: 'Charged', t: 'sel', o: ['Per trip', 'Per tonne', 'Per km'], d: 'Per trip' }, { k: 'unit', l: 'Price per tonne or km', t: 'num' },
  { k: 'currency', l: 'Currency', t: 'sel', o: [['ZMW', 'Kwacha (K)'], ['USD', 'US dollars ($)']], d: 'ZMW' }, { k: 'fx', l: 'Dollar rate (K for $1)', t: 'num', d: B.D.settings.usdRate },
  { k: 'rate', l: 'Price charged, before VAT', t: 'num', hint: 'Leave empty to use the suggested price' },
  { t: 'h', l: 'Truck, driver and dates' },
  { k: 'truck', l: 'Our truck', t: 'sel', o: U.refOpts('trucks', 'reg', own) }, { k: 'trailer', l: 'Trailer', t: 'sel', o: U.refOpts('trucks', 'reg', s => s.type === 'Trailer') },
  { k: 'driver', l: 'Driver', t: 'sel', o: U.refOpts('staff', 'name', s => s.role === 'Driver') }, { k: 'odoStart', l: 'Km on the clock at start', t: 'num' },
  { k: 'hireVendor', l: 'Transporter' }, { k: 'hireReg', l: 'Their truck plate' }, { k: 'hireDriver', l: 'Their driver' }, { k: 'hireCost', l: 'We pay them (K)', t: 'num' },
  { k: 'depart', l: 'Loading date', t: 'date', req: true, d: B.today() }, { k: 'ret', l: 'Back on', t: 'date' },
  { k: 'odoEnd', l: 'Km on the clock at the end', t: 'num' }, { k: 'notes', l: 'Notes', t: 'area', wide: true }
];
const COSTS = [{ k: 'fuelL', l: 'Fuel (litres)', t: 'num' }, { k: 'fuelPrice', l: 'Fuel price per litre', t: 'num' }, { k: 'tolls', l: 'Tolls (K)', t: 'num' }, { k: 'allow', l: 'Driver allowances (K)', t: 'num' }, { k: 'border', l: 'Border and clearing (K)', t: 'num' }, { k: 'other', l: 'Other costs (K)', t: 'num' }];
const OWN = ['truck', 'trailer', 'driver', 'odoStart', 'odoEnd', 'fuelL', 'fuelPrice'], HIRE = ['hireVendor', 'hireReg', 'hireDriver', 'hireCost'];

const editTrip = (rec, again) => {
  const s = B.D.settings, isNew = !rec?.id, money = B.sees('money');
  const r = rec ? { ...rec } : { fuelPrice: s.fuelPrice, status: 'Planned', depart: B.today(), basis: 'Per trip', currency: 'ZMW', fx: s.usdRate };
  const fields = [...FIELDS(), ...(money ? COSTS : [])].filter(f => money || !['hireCost'].includes(f.k));
  const sh = U.sheet({ title: isNew ? 'New trip or booking' : `Trip ${r.no}`, wide: true, body: `${U.form(fields, r)}<p class="note" style="margin-top:14px">${money ? 'Fuel, allowances and tolls fill in from the distance; change them if the trip is different. A hired truck’s cost goes into Expenses by itself.' : 'Costs are filled in by the system.'}</p>`,
    foot: `${!isNew ? `<button class="btn ghost danger del">${B.ic('trash')}Delete</button>` : ''}<span class="sp"></span><button class="btn cancel">Cancel</button><button class="btn dark save">${isNew ? 'Add trip' : 'Save'}</button>` });
  const el = sh.el, $ = id => U.$('#f_' + id, el), show = (k, on) => { const b = U.$(`.f[data-k="${k}"]`, el); if (b) b.hidden = !on; };
  const vis = () => { const h = !!$('hired')?.checked; OWN.forEach(k => show(k, !h)); HIRE.forEach(k => show(k, h)); show('unit', $('basis').value !== 'Per trip'); show('fx', $('currency').value === 'USD'); };
  const auto = () => {
    const km = B.n($('km').value); if (!km) return;
    const tr = B.get('trucks', $('truck').value), use = tr?.type === 'Dropside' ? 26 : s.fuelUse, days = km > 500 ? 3 : km > 250 ? 2 : 1;
    const set = (k, v) => { const i = $(k); if (i && (!i.value || i.dataset.auto)) { i.value = v; i.dataset.auto = 1; } };
    if (!!!$('hired')?.checked) set('fuelL', Math.ceil(km * 2 * use / 100)); set('allow', days * 2 * s.allowance); set('tolls', km > 300 ? 1240 : km > 150 ? 620 : 0);
    set('ret', B.addDays($('depart').value || B.today(), days * 2));
  };
  const price = () => { const b = $('basis').value, u = B.n($('unit').value); if (b === 'Per trip' || !u) return; const q = b === 'Per tonne' ? B.n($('tonnes').value) : B.n($('km').value); if (q) $('rate').value = B.round(q * u); };
  el.addEventListener('change', e => { const id = e.target.id; if (['f_km', 'f_truck', 'f_depart'].includes(id)) auto(); else if (e.target.dataset) delete e.target.dataset.auto; if (['f_basis', 'f_unit', 'f_tonnes', 'f_km'].includes(id)) price(); vis(); });
  vis();
  U.$('.cancel', el).onclick = sh.close;
  U.$('.save', el).onclick = () => {
    const o = U.read(el, fields, r); if (!o) return;
    if (!o.hired && !o.truck) { const b = U.$('.f[data-k="truck"]', el); b.classList.add('err'); U.$('.msg', b).textContent = 'Choose the truck, or tick hired truck'; U.shake(b); return; }
    if (o.hired) { o.truck = ''; o.trailer = ''; o.fuelL = 0; }
    if (B.n(o.odoEnd) && B.n(o.odoStart) && B.n(o.odoEnd) < B.n(o.odoStart)) { const b = U.$('.f[data-k="odoEnd"]', el); b.classList.add('err'); U.$('.msg', b).textContent = 'The end reading is lower than the start'; U.shake(b); return; }
    if (!money && isNew && !o.hired) { const km = o.km, f = C.freight(km, km > 500 ? 3 : km > 250 ? 2 : 1, 0); Object.assign(o, { fuelL: f.litres, fuelPrice: s.fuelPrice, allow: f.allow, tolls: km > 300 ? 1240 : 0, border: 0, other: 0 }); }
    if (!o.rate) o.rate = o.currency === 'USD' ? B.round(C.freight(o.km, 1, o.tolls).price / (B.n(o.fx) || s.usdRate)) : C.freight(o.km, 1, o.tolls).price;
    if (!o.driver && !o.hired) o.driver = B.get('trucks', o.truck)?.driver || '';
    if (isNew) o.no = 'TR-' + B.pad(B.next('trip'), 4);
    B.put('trips', o); syncTruck(o); syncHire(o); B.log(`Trip ${o.no} ${isNew ? 'booked' : 'changed'}: ${o.from} to ${o.to}`); sh.close(); again(); U.toast(`Trip ${o.no} saved`);
  };
  const d = U.$('.del', el); if (d) d.onclick = async () => { if (await U.dialog({ title: `Delete trip ${r.no}?`, ok: 'Delete', danger: true })) { B.del('trips', r.id); B.D.expenses = B.D.expenses.filter(x => x.trip !== r.id || !x.hire); B.save(); sh.close(); again(); } };
};
B.editTrip = editTrip;
// keep the truck's status and kilometres in step with its trips
const syncTruck = t => {
  const tr = B.get('trucks', t.truck); if (!tr) return;
  const busy = B.D.trips.some(x => x.truck === tr.id && ['Loading', 'In transit'].includes(x.status)); if (tr.status !== 'Workshop') tr.status = busy ? 'On trip' : 'Available';
  if (B.n(t.odoEnd) > B.n(tr.odo)) tr.odo = B.n(t.odoEnd); else if (t.status === 'Delivered' && !t.odoDone && !B.n(t.odoEnd)) { tr.odo = B.n(tr.odo) + B.n(t.km) * 2; t.odoDone = true; }
  B.save();
};
B.syncTruck = syncTruck;
// a hired truck's cost is a logistics expense, kept in step with the trip
const syncHire = t => {
  const e = B.D.expenses.find(x => x.trip === t.id && x.hire);
  if (t.hired && B.n(t.hireCost)) B.put('expenses', { ...(e || {}), hire: true, trip: t.id, date: e?.date || t.depart, division: 'Logistics', cat: 'Hired trucks', amount: t.hireCost, payee: t.hireVendor || 'Hired transporter', note: `Hired truck ${t.hireReg || ''} · ${t.no} ${t.from} to ${t.to}`, receipt: e?.receipt || '' });
  else if (e) B.del('expenses', e.id);
};

const tripLine = t => { const usd = t.currency === 'USD'; return { desc: `Truck hire, ${t.from} to ${t.to}`, detail: `${t.cargo}${t.tonnes ? `, ${t.tonnes} t` : ''} · trip ${t.no}${t.po ? ` · PO ${t.po}` : ''}${usd ? ` · US$${B.fmt(t.rate)} at K${B.fmt(t.fx)}` : ''}`, qty: 1, unit: 'trip', price: C.freightK(t) }; };
// one invoice for one or several delivered trips of the same client
B.invoiceTrips = (list, again) => {
  const s = B.D.settings, c = list[0].client, n = 'INV-' + B.next('invoice');
  const iv = { no: n, date: B.today(), due: B.addDays(B.today(), B.get('clients', c)?.terms || s.payDays), client: c, division: 'Logistics', vat: s.vatDefault, trips: list.map(t => t.id), trip: list[0].id, title: list.length > 1 ? `${list.length} trips` : `${list[0].from} to ${list[0].to}`, lines: list.map(tripLine) };
  B.put('invoices', iv); list.forEach(t => { t.invoice = iv.id; t.status = 'Invoiced'; }); B.save(); B.log(`${list.length > 1 ? list.length + ' trips' : 'Trip ' + list[0].no} invoiced as ${n}`); again(); B.openDoc('invoice', iv.id, again);
};
const pickInvoice = again => {
  const ready = B.D.trips.filter(t => ['Delivered', 'POD received'].includes(t.status) && !t.invoice), clients = [...new Set(ready.map(t => t.client))];
  if (!ready.length) return U.dialog({ title: 'Nothing to invoice', text: 'Trips show here once they are delivered.', cancel: '', ok: 'OK' });
  const sh = U.sheet({ title: 'Invoice several trips', body: `<p class="muted" style="margin-top:0">Pick a client, then tick the delivered trips to put on one invoice.</p><div class="form"><div class="f wide"><label for="ic">Client</label><select id="ic">${clients.map(c => `<option value="${E(c)}">${E(B.name('clients', c))} (${ready.filter(t => t.client === c).length})</option>`).join('')}</select></div></div><div class="picks" style="margin-top:12px"></div>`,
    foot: `<span class="sp"></span><button class="btn cancel">Cancel</button><button class="btn pri go">${B.ic('invoice')}Make the invoice</button>` });
  const draw = () => { const c = U.$('#ic', sh.el).value; U.$('.picks', sh.el).innerHTML = ready.filter(t => t.client === c).map(t => `<label class="check" style="margin:8px 0"><input type="checkbox" value="${E(t.id)}" checked><span class="box"><svg viewBox="0 0 16 16"><path d="M3 8.5l3 3 7-7"/></svg></span>${E(t.no)} · ${E(t.from)} to ${E(t.to)} · ${B.d(t.depart)}${B.can('invoices') ? ` · ${B.money(C.freightK(t))}` : ''}${t.pod ? '' : ' · <b style="color:var(--warn)">no POD yet</b>'}</label>`).join(''); };
  U.$('#ic', sh.el).onchange = draw; draw(); U.$('.cancel', sh.el).onclick = sh.close;
  U.$('.go', sh.el).onclick = () => { const ids = U.$$('.picks input:checked', sh.el).map(i => i.value); if (!ids.length) return U.toast('Tick at least one trip'); sh.close(); B.invoiceTrips(ids.map(id => B.get('trips', id)), again); };
};

const FILTERS = [['all', 'All'], ['road', 'On the road'], ['toinv', 'To invoice'], ['nopod', 'No POD'], ['cancelled', 'Cancelled']];
const pass = t => filt === 'all' ? t.status !== 'Cancelled' : filt === 'road' ? ['Loading', 'In transit'].includes(t.status) : filt === 'toinv' ? ['Delivered', 'POD received'].includes(t.status) && !t.invoice : filt === 'nopod' ? ['Delivered', 'Invoiced'].includes(t.status) && !t.pod : filt === 'hired' ? t.hired && t.status !== 'Cancelled' : t.status === 'Cancelled';
const truckOf = t => t.hired ? `${t.hireReg || 'Hired'} (hired)` : B.get('trucks', t.truck)?.reg || '';
const exportCsv = () => L.csv('bandachi-trips', ['Trip', 'Loading date', 'Client', 'From', 'To', 'Cargo', 'Tonnes', 'Truck', 'Driver', 'Stage', 'Currency', 'Price', 'Freight K', ...(B.sees('money') ? ['Costs K', 'Profit K'] : []), 'POD'],
  B.D.trips.map(t => [t.no, t.depart, B.name('clients', t.client), t.from, t.to, t.cargo, t.tonnes, truckOf(t), t.hired ? t.hireDriver : B.name('staff', t.driver), t.status, t.currency || 'ZMW', t.rate, C.freightK(t), ...(B.sees('money') ? [C.tripCost(t), C.tripProfit(t)] : []), t.pod ? 'Yes' : 'No']));

B.views.trips = (root, arg) => {
  const again = () => B.views.trips(root), money = B.sees('money'), m = B.month(B.today());
  const trips = B.D.trips, mine = trips.filter(t => B.month(t.depart) === m && t.status !== 'Cancelled'), shown = trips.filter(pass);
  const card = t => `<button class="tcard" data-id="${E(t.id)}"><b>${E(t.from)} → ${E(t.to)}</b><span class="route">${E(truckOf(t))} · ${E(B.name('clients', t.client))}</span><small>${E(t.cargo)} · ${B.d(t.depart)}${t.currency === 'USD' ? ' · US$' : ''}${t.pod ? ' · POD' : ''}${money ? ` · ${B.kshort(C.tripProfit(t))} profit` : ''}</small></button>`;
  const board = `<div class="board">${STAGES.map(s => { const list = shown.filter(t => t.status === s); const sh = s === 'Invoiced' ? list.slice(-6).reverse() : list; return `<section class="col"><h4>${s} <span>${list.length}</span></h4>${sh.map(card).join('') || '<p class="muted" style="font-size:13px">None</p>'}${s === 'Invoiced' && list.length > 6 ? `<p class="muted" style="font-size:12px">${list.length - 6} older in the list view</p>` : ''}</section>`; }).join('')}</div>`;
  const list = U.table([{ l: 'Trip', v: t => `<b>${E(t.no)}</b><span class="sub">${E(t.from)} to ${E(t.to)}</span>` }, { l: 'Client', v: t => E(B.name('clients', t.client)) }, { l: 'Truck', v: t => E(truckOf(t)) }, { l: 'Loading', v: t => B.d(t.depart) }, money && { l: 'Freight', r: 1, v: t => B.money(C.freightK(t)) }, money && { l: 'Profit', r: 1, v: t => B.money(C.tripProfit(t)) }, { l: 'Stage', v: t => U.pill(t.status, C.tripState(t.status)) + (t.pod ? ' <span class="pill ok">POD</span>' : '') }].filter(Boolean), [...shown].reverse(), 'No trips match.');
  const live = trips.filter(t => t.status !== 'Cancelled'), toInv = live.filter(t => ['Delivered', 'POD received'].includes(t.status) && !t.invoice).length, noPod = live.filter(t => ['Delivered', 'Invoiced'].includes(t.status) && !t.pod).length;
  const figs = [{ l: 'Trips this month', v: String(mine.length), s: `${B.fmt(mine.reduce((s, t) => s + B.n(t.km) * 2, 0), 0)} km` }, { l: 'On the road now', v: String(trips.filter(t => ['Loading', 'In transit'].includes(t.status)).length) }];
  if (money) figs.push({ l: 'Profit this month', v: B.kshort(mine.reduce((s, t) => s + C.tripProfit(t), 0)), s: `on ${B.kshort(mine.reduce((s, t) => s + C.freightK(t), 0))} freight` });
  figs.push({ l: 'Waiting to be invoiced', v: String(toInv), hot: true, s: noPod ? `${noPod} without a signed POD` : '' });
  root.innerHTML = U.band({ title: 'Trips', sub: 'Every load from booking to invoice. Tap a trip to move it along, add costs, upload the signed POD or send the client an update.', acts: `<button class="btn white add">${B.ic('plus')}New trip</button>${B.can('invoices') ? `<button class="btn light inv">${B.ic('invoice')}Invoice trips</button>` : ''}<button class="btn light csv">${B.ic('copy')}CSV</button>`, figs }) + `
  <div class="content"><div class="card"><div class="tools">${U.tabs([['board', 'Board'], ['list', 'List']], mode)}<div class="chips">${FILTERS.map(([k, l]) => `<button class="chip ${filt === k ? 'on' : ''}" data-f="${k}">${l}</button>`).join('')}</div>${U.searchBox('ts', ts, 'Search trips, towns, trucks')}</div>${mode === 'board' ? board : list}</div></div>`;
  U.bindTabs(root, t => { mode = t; again(); });
  U.$$('[data-f]', root).forEach(b => (b.onclick = () => { filt = b.dataset.f; if (filt === 'cancelled' || filt === 'hired') mode = 'list'; again(); }));
  U.bindSearch(root, 'ts', v => { ts = v; U.filterRows(root, v); }); U.filterRows(root, ts);
  U.$$('.tcard', root).forEach(b => (b.onclick = () => B.openTrip(b.dataset.id, again)));
  U.rowClicks(root, id => B.openTrip(id, again));
  U.$('.add', root).onclick = () => editTrip(null, again);
  U.$('.csv', root).onclick = exportCsv;
  const iv = U.$('.inv', root); if (iv) iv.onclick = () => pickInvoice(again);
  if (arg === 'new') editTrip(null, again); else if (arg) B.openTrip(arg, again);
};

})();