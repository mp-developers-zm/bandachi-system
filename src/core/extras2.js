/* core/extras2 */
(()=>{
/* Rules for the second set of added parts: fuel logged against each trip, tender deadline alerts, client
   tracking links, the incident register and the equipment register. Plus their checks and sample data. */
const Y = (B.x2 = {}), n = B.n, r = B.round;

// --- fuel per trip: fill-ups linked to a trip replace the planned fuel figure in the trip's costs
Y.tripFuel = t => B.D.fuel.filter(f => f.trip === t.id);
Y.fuelK = t => { const f = Y.tripFuel(t); return f.length ? r(f.reduce((s, x) => s + n(x.litres) * (n(x.price) || n(t.fuelPrice) || n(B.D.settings.fuelPrice)), 0)) : null; };
Y.fuelL = t => r(Y.tripFuel(t).reduce((s, x) => s + n(x.litres), 0));
Y.tripKm = t => (n(t.odoEnd) > n(t.odoStart) ? n(t.odoEnd) - n(t.odoStart) : n(t.km) * 2);
const tc = B.calc.tripCost;
B.calc.tripCost = t => { const k = Y.fuelK(t); if (k == null || t.hired || t.status === 'Cancelled') return tc(t); return r(tc(t) - n(t.fuelL) * n(t.fuelPrice) + k); };
Y.planned = t => r(n(t.fuelL) * n(t.fuelPrice));

// --- tender deadlines: closing, questions and site visits, with how many days' warning the admin chose
const OPEN = ['Found', 'Preparing'];
Y.tenderDates = t => [['closing', 'closes'], ['clarify', 'questions close'], ['site', 'site visit']].map(([k, l]) => t[k] && { k, l, date: t[k], days: B.daysTo(t[k]) }).filter(Boolean);
Y.tenderAlerts = () => {
  const lead = n(B.D.settings.tenderAlert) || 7, out = [];
  B.D.tenders.filter(t => OPEN.includes(t.status)).forEach(t => Y.tenderDates(t).forEach(d => { if (d.days >= 0 && d.days <= (d.k === 'closing' ? lead : 3)) out.push({ t, ...d }); }));
  return out.sort((a, b) => a.days - b.days);
};
Y.daysPill = days => days < 0 ? ['Closed', ''] : days === 0 ? ['Today', 'bad'] : [`${days} day${days === 1 ? '' : 's'} left`, days <= 2 ? 'bad' : days <= (n(B.D.settings.tenderAlert) || 7) ? 'warn' : 'blue'];

// --- client tracking: each trip can have a private code; the page clients open shows only that trip's progress
Y.code = () => { const a = new Uint8Array(15); crypto.getRandomValues(a); return [...a].map(x => 'abcdefghjkmnpqrstuvwxyz23456789'[x % 31]).join(''); };
Y.trackLink = t => { const base = String(B.D.settings.trackUrl || '').trim(); return t.tcode && /^https:\/\//.test(base) ? `${base.replace(/#.*$/, '')}#${t.tcode}` : ''; };
// exactly what a client sees: nothing about money, the driver's phone or other clients
Y.publicView = t => ({ no: t.no, from: t.from, to: t.to, cargo: t.cargo || '', status: t.status, depart: t.depart || '', where: t.where || '', whereAt: t.whereAt || '', pod: !!t.pod, truck: t.hired ? t.hireReg || '' : B.get('trucks', t.truck)?.reg || '' });

// --- incidents: accidents, cargo damage, breakdowns, fines and theft, until the cost is recovered and it is closed
Y.KINDS = ['Accident', 'Cargo damage or loss', 'Breakdown on the road', 'Traffic fine', 'Theft', 'Injury', 'Other'];
Y.incOpen = x => x.status !== 'Closed';
Y.incCost = x => r(n(x.cost) - n(x.recovered));

// --- equipment: tools and machines, where each one is, who has it, and when it is due a service or calibration
Y.equipState = e => {
  const due = [e.serviceDue && ['service', e.serviceDue], e.calibDue && ['calibration', e.calibDue]].filter(Boolean).map(([k, d]) => ({ k, d, days: B.daysTo(d) })).sort((a, b) => a.days - b.days)[0];
  const back = e.out && e.backBy ? B.daysTo(e.backBy) : null;
  return { due, back, late: back != null && back < 0 };
};

// a note at sign-in when a tender closes within two days (once per sign-in)
let told = '';
Y.signInAlerts = () => { if (!B.can('tenders') || told === B.session) return; told = B.session; const soon = Y.tenderAlerts().filter(a => a.k === 'closing' && a.days <= 2); if (soon.length) setTimeout(() => B.ui.toast(soon.length === 1 ? `${soon[0].t.title} closes ${soon[0].days === 0 ? 'today' : soon[0].days === 1 ? 'tomorrow' : 'in 2 days'}` : `${soon.length} tenders close within 2 days`), 900); };

// --- checks
const base = B.checks;
B.checks = () => {
  const out = base(), D = B.D, add = (k, area, t, s, go, id) => out.push({ k, area, t, s, go, id }), money = B.sees('money');
  if (B.can('tenders')) Y.tenderAlerts().forEach(a => add(a.days <= 2 ? 'bad' : 'warn', 'Tenders', `${a.t.title}: ${a.l} ${a.days === 0 ? 'today' : `in ${a.days} day${a.days === 1 ? '' : 's'}`}`, `${a.t.entity} · ${a.t.ref}. Bid ${B.tenderTrack ? B.tenderTrack(a.t).pct : n(a.t.progress)}% done.`, '#tenders/' + a.t.id, a.t.id));
  if (B.can('trips')) D.trips.filter(t => t.status === 'In transit' && t.whereAt && Date.now() - new Date(t.whereAt) > 12 * 36e5).forEach(t => add('warn', 'Logistics', `${t.no}: no location update for over 12 hours`, 'Call the driver and update where the truck is, so the client\'s tracking page stays right.', '#trips/' + t.id, t.id));
  if (B.can('trips') && money) D.trips.filter(t => !t.hired && t.status !== 'Cancelled' && Y.fuelK(t) != null && Y.planned(t) > 0 && Y.fuelK(t) > Y.planned(t) * 1.2).forEach(t => add('warn', 'Fuel', `${t.no} used much more fuel than planned`, `${B.money(Y.fuelK(t))} logged against ${B.money(Y.planned(t))} planned. Check the fill-ups and the route.`, '#trips/' + t.id, t.id));
  if (B.can('fleet')) {
    D.incidents.filter(x => Y.incOpen(x) && B.daysTo(x.date) < -14).forEach(x => add('warn', 'Incidents', `${x.kind} on ${B.d(x.date)} is still open`, `${x.where || ''}${x.claim ? ` · insurance claim ${x.claim}` : ''}. Follow it up or close it.`, '#incidents/' + x.id, x.id));
    D.equipment.forEach(e => { const s = Y.equipState(e); if (s.due && s.due.days <= 14) add(s.due.days < 0 ? 'bad' : 'warn', 'Equipment', `${e.name}: ${s.due.k} ${s.due.days < 0 ? 'overdue' : `due in ${s.due.days} days`}`, `${e.code || ''} · ${e.location || ''}`, '#equipment/' + e.id, e.id); if (s.late) add('warn', 'Equipment', `${e.name} is late coming back`, `With ${e.holder || 'someone'} since ${B.d(e.outOn)}, due back ${B.d(e.backBy)}.`, '#equipment/' + e.id, e.id); });
  }
  return out;
};

// --- sample data
Y.seed = d => {
  const T = B.today(), ago = k => B.addDays(T, -k), id = p => p + B.uid(), trucks = d.trucks.filter(t => t.type !== 'Trailer'), drv = d.staff.filter(s => s.role === 'Driver');
  // fill-ups linked to trips on the road or just done
  d.trips.filter(t => !t.hired && ['In transit', 'Delivered', 'POD received'].includes(t.status)).slice(0, 4).forEach((t, i) => {
    const L = Math.round(n(t.fuelL) * (i === 1 ? 1.3 : 0.55)) || 180;
    d.fuel.push({ id: id('fu'), truck: t.truck, trip: t.id, date: t.depart || ago(2), litres: L, price: n(d.settings.fuelPrice), station: ['Puma Kapiri', 'Total Kabwe', 'Engen Ndola', 'Mount Meru Kitwe'][i] });
    if (i !== 1) d.fuel.push({ id: id('fu'), truck: t.truck, trip: t.id, date: t.depart || ago(1), litres: Math.max(0, Math.round(n(t.fuelL) * 0.4)), price: n(d.settings.fuelPrice), station: 'Lake Petroleum Mongu' });
    if (t.status === 'In transit') { t.where = ['Kapiri Mposhi', 'Kabwe', 'Chisamba'][i % 3]; t.whereAt = new Date(Date.now() - 3 * 36e5).toISOString(); }
    t.tcode = Y.code();
  });
  d.settings.tenderAlert = 7; d.settings.trackUrl = '';
  d.incidents = [
    { id: 'ic1', date: ago(21), kind: 'Cargo damage or loss', truck: trucks[0]?.id || '', driver: drv[0]?.id || '', trip: d.trips[2]?.id || '', where: 'Serenje, Great North Road', what: '12 bags of cement burst after tarpaulin tore in the rain', cost: 2400, recovered: 0, claim: '', police: '', status: 'Open' },
    { id: 'ic2', date: ago(6), kind: 'Traffic fine', truck: trucks[1]?.id || '', driver: drv[1]?.id || '', where: 'Kabwe weighbridge', what: 'Overload fine, 1.2 t over on the steer axle', cost: 3000, recovered: 0, police: 'RTSA ticket 44871', status: 'Open' },
    { id: 'ic3', date: ago(48), kind: 'Accident', truck: trucks[2]?.id || '', driver: drv[2]?.id || '', where: 'Kitwe–Chingola road', what: 'Minor rear-end, other driver at fault. Bumper and lights replaced.', cost: 8600, recovered: 8600, claim: 'ZSIC MV-2026-1187', police: 'Report 112/26 Nkana', status: 'Closed' }];
  d.equipment = [
    { id: 'eq1', code: 'EQ-001', name: 'Shotcrete pump, Aliva 263', cat: 'Shotcreting', location: 'Kitwe yard', serviceDue: B.addDays(T, 9), value: 385000 },
    { id: 'eq2', code: 'EQ-002', name: 'Rock drill, Atlas Copco BBC16', cat: 'Rock drilling', location: 'Kansanshi site', holder: 'Lameck Chileshe', out: true, outOn: ago(18), backBy: ago(2), serviceDue: B.addDays(T, 40), value: 96000 },
    { id: 'eq3', code: 'EQ-003', name: 'Generator, 60 kVA', cat: 'Power', location: 'Solwezi site', serviceDue: ago(3), value: 142000 },
    { id: 'eq4', code: 'EQ-004', name: 'Insulation tester, Megger MIT1025', cat: 'Electrical test', location: 'Kitwe office', calibDue: B.addDays(T, 25), value: 48000 },
    { id: 'eq5', code: 'EQ-005', name: 'HDPE butt fusion machine 315 mm', cat: 'HDPE', location: 'Kitwe yard', serviceDue: B.addDays(T, 120), value: 210000 }];
};

})();