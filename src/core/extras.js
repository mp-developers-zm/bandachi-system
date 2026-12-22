/* core/extras */
(()=>{
/* Rules for the six added parts: client credit and statements, cash forecast, supplier price comparison,
   truck inspections, expense claims with petty cash, and bank matching. Plus their checks and sample data. */
const X = (B.x = {}), n = B.n, r = B.round;

// --- client credit: what each client owes, how old it is, and their limit
X.AGES = [['now', 'Not due yet'], ['d30', '1 to 30 days late'], ['d60', '31 to 60'], ['d90', '61 to 90'], ['old', 'Over 90 days']];
X.ageing = clientId => {
  const out = { now: 0, d30: 0, d60: 0, d90: 0, old: 0, total: 0, oldest: 0 };
  B.D.invoices.filter(i => i.client === clientId && !i.void).forEach(i => {
    const bal = B.calc.balance(i); if (bal <= 0.005) return;
    const late = -B.daysTo(i.due); out.total += bal; out.oldest = Math.max(out.oldest, late);
    out[late <= 0 ? 'now' : late <= 30 ? 'd30' : late <= 60 ? 'd60' : late <= 90 ? 'd90' : 'old'] += bal;
  });
  Object.keys(out).forEach(k => (out[k] = r(out[k])));
  return out;
};
X.creditState = c => { const a = X.ageing(c.id), lim = n(c.limit); return { ...a, limit: lim, left: lim ? r(lim - a.total) : null, over: !!lim && a.total > lim + 0.005 }; };
// statement lines: invoices and payments in date order with a running balance
X.statement = (clientId, from) => {
  const rows = [];
  B.D.invoices.filter(i => i.client === clientId && !i.void).forEach(i => rows.push({ date: i.date, ref: i.no, what: i.title || 'Invoice', debit: B.calc.totals(i).total, credit: 0 }));
  B.D.payments.filter(p => B.get('invoices', p.invoice)?.client === clientId).forEach(p => rows.push({ date: p.date, ref: p.no, what: `Payment, ${p.method || ''} ${p.ref ? '· ' + p.ref : ''}`.trim(), debit: 0, credit: n(p.amount) }));
  rows.sort((a, b) => a.date.localeCompare(b.date) || b.debit - a.debit);
  let bal = 0, open = 0; const shown = [];
  rows.forEach(x => { bal = r(bal + x.debit - x.credit); if (from && x.date < from) open = bal; else shown.push({ ...x, bal }); });
  return { open: r(open), rows: shown, close: bal };
};

// --- cash forecast: money in and out over the next weeks
X.weeks = (count = 8) => { const out = [], d = B.date(B.today()); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); for (let i = 0; i < count; i++) { const f = B.ymd(d); d.setDate(d.getDate() + 6); out.push([f, B.ymd(d)]); d.setDate(d.getDate() + 1); } return out; };
X.forecast = (count = 8) => {
  const W = X.weeks(count), T = B.today(), inW = s => Math.max(0, W.findIndex(([f, t]) => s >= f && s <= t)), within = s => s <= W.at(-1)[1];
  const rows = W.map(([f, t]) => ({ f, t, in: [], out: [] }));
  const put = (dir, date, amount, what, sure = true) => { if (!(amount > 0.005) || !within(date)) return; rows[date < T ? 0 : inW(date)][dir].push({ what, amount: r(amount), date, sure }); };
  // in: what clients owe, on the due date (late ones this week, marked unsure)
  B.D.invoices.filter(i => !i.void).forEach(i => { const bal = B.calc.balance(i); if (bal > 0.005) put('in', i.due < T ? T : i.due, bal, `${i.no} · ${B.name('clients', i.client)}`, i.due >= T); });
  // out: salaries and what goes to ZRA, NAPSA and NHIMA, from the last pay run
  const last = [...B.D.payroll].sort((a, b) => b.month.localeCompare(a.month))[0];
  if (last) {
    const net = r(last.lines.reduce((t, l) => t + n(l.net), 0)), bodies = B.calc.dues(last).bodies.filter(b => !b.yearly), tax = r(bodies.reduce((t, b) => t + b.amount, 0));
    W.forEach(([f, t]) => { for (let d = B.date(f); B.ymd(d) <= t; d.setDate(d.getDate() + 1)) { const s = B.ymd(d); if (s.endsWith('-26')) put('out', s, net, 'Salaries'); if (s.endsWith('-10')) put('out', s, tax, 'PAYE, NAPSA, NHIMA and levy'); } });
  }
  B.D.loans.forEach(l => { const s = B.logi.loanState(l); let due = s.due; for (let k = 0; due && k < 3; k++) { put('out', due < T ? T : due, s.emi, `Loan · ${l.lender}`); const d = B.date(due); d.setMonth(d.getMonth() + 1); due = B.ymd(d); } });
  B.D.pos.filter(p => ['Sent', 'Ordered'].includes(p.status) && !p.paid).forEach(p => put('out', B.addDays(p.date, 30) < T ? T : B.addDays(p.date, 30), (p.lines || []).reduce((t, l) => t + n(l.qty) * n(l.cost), 0), `${p.no} · ${B.name('suppliers', p.supplier)}`, false));
  B.D.claims.filter(c => c.status === 'Approved').forEach(c => put('out', T, n(c.amount), `Claim ${c.no} · ${B.name('users', c.by)}`));
  // everyday running costs: the weekly average of the last 90 days, leaving out loans, salaries and job materials
  const since = B.addDays(T, -90), spent = re => B.D.expenses.filter(e => e.date >= since && e.date <= T && re.test(e.cat)).reduce((t, e) => t + n(e.amount), 0) / 13;
  const running = B.D.expenses.filter(e => e.date >= since && e.date <= T && !/loan|salar|payroll|material|stock|purchase|goods/i.test(e.cat)).reduce((t, e) => t + n(e.amount), 0) / 13;
  if (running > 0) rows.forEach(w => w.out.push({ what: 'Running costs (weekly average)', amount: r(running), date: w.f, sure: false }));
  // from week 5, after today's invoices are due: new work at the usual pace, with the materials it uses
  const takings = B.D.payments.filter(p => p.date >= since && p.date <= T).reduce((t, p) => t + n(p.amount), 0) / 13, mats = spent(/material|stock|purchase|goods/i);
  rows.slice(4).forEach(w => { if (takings > 0) w.in.push({ what: 'New work at the usual pace (estimate)', amount: r(takings), date: w.f, sure: false }); if (mats > 0) w.out.push({ what: 'Materials for new work (estimate)', amount: r(mats), date: w.f, sure: false }); });
  let bal = n(B.D.settings.cashNow);
  rows.forEach(w => { w.inT = r(w.in.reduce((t, x) => t + x.amount, 0)); w.outT = r(w.out.reduce((t, x) => t + x.amount, 0)); bal = r(bal + w.inT - w.outT); w.bal = bal; });
  return { rows, start: n(B.D.settings.cashNow), low: rows.find(w => w.bal < 0) || null, set: B.D.settings.cashNow !== '' && B.D.settings.cashNow != null };
};

// --- supplier price comparison
X.rfqTotals = q => (q.quotes || []).map(s => {
  let total = 0, missing = 0;
  (q.items || []).forEach(it => { const p = s.prices?.[it.id]; if (p === '' || p == null) missing++; else total += n(p) * n(it.qty); });
  return { sup: s.supplier, total: r(total), missing, days: s.days, note: s.note };
});
X.rfqBest = q => { const t = X.rfqTotals(q).filter(x => !x.missing && x.total > 0).sort((a, b) => a.total - b.total); return t[0] || null; };
X.cheapest = (q, itemId) => { let best = null; (q.quotes || []).forEach(s => { const p = s.prices?.[itemId]; if (p !== '' && p != null && n(p) > 0 && (!best || n(p) < best.p)) best = { sup: s.supplier, p: n(p) }; }); return best; };

// --- truck inspections before a trip
X.CHECKS = [['tyres', 'Tyres and wheel nuts', 1], ['brakes', 'Brakes and air pressure', 1], ['lights', 'Lights and indicators', 1], ['steer', 'Steering', 1], ['leaks', 'No oil, fuel or air leaks', 1],
  ['fluids', 'Oil, water and AdBlue levels', 0], ['mirrors', 'Mirrors, wipers and horn', 0], ['coupling', 'Fifth wheel and trailer coupling', 1], ['straps', 'Straps, chains and tarpaulin', 0],
  ['safety', 'Fire extinguisher, triangles, first aid', 1], ['papers', 'Road tax, fitness, insurance and permits in the cab', 0]];
X.inspState = x => { const bad = X.CHECKS.filter(([k]) => x.items?.[k] === 'fail'); const crit = bad.filter(c => c[2]); return { bad, crit, fit: !crit.length, open: bad.length > 0 && !x.fixed }; };
X.lastInspection = truckId => B.D.inspections.filter(x => x.truck === truckId).sort((a, b) => (b.at || b.date).localeCompare(a.at || a.date))[0];

// --- claims and petty cash
X.pettyBal = () => r(B.D.petty.reduce((t, m) => t + (m.kind === 'in' ? n(m.amount) : -n(m.amount)), 0));

// --- bank matching: each bank line finds the receipt or expense with the same amount within a week
X.matchBank = () => {
  const used = new Set(B.D.banklines.map(l => l.link).filter(Boolean)), near = (a, b) => Math.abs(B.daysTo(a) - B.daysTo(b)) <= 7;
  let found = 0;
  B.D.banklines.filter(l => !l.link && !l.skip).forEach(l => {
    const amt = n(l.amount);
    const pool = amt > 0 ? B.D.payments.filter(p => p.method !== 'Cash').map(p => ['payments', p]) : B.D.expenses.map(e => ['expenses', e]);
    const hit = pool.find(([c, x]) => !used.has(c + ':' + x.id) && Math.abs(Math.abs(amt) - n(x.amount)) < 0.51 && near(l.date, x.date));
    if (hit) { l.link = hit[0] + ':' + hit[1].id; used.add(l.link); found++; }
  });
  if (found) B.save();
  return found;
};
X.linked = l => { if (!l.link) return null; const [c, id] = l.link.split(':'); return { c, rec: B.get(c, id) }; };
X.notBanked = () => { const used = new Set(B.D.banklines.map(l => l.link)); const last = B.D.banklines.reduce((m, l) => (l.date > m ? l.date : m), ''); return last ? B.D.payments.filter(p => p.method !== 'Cash' && p.date <= B.addDays(last, -3) && p.date >= B.addDays(last, -60) && !used.has('payments:' + p.id)) : []; };
// a bank statement saved as CSV: finds the date, description and amount columns (or money in / money out)
X.parseCsv = text => {
  const rows = String(text).replace(/\r/g, '').split('\n').filter(l => l.trim()).map(l => { const out = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if ((ch === ',' || ch === ';') && !q) { out.push(cur.trim()); cur = ''; } else cur += ch; } out.push(cur.trim()); return out; });
  if (rows.length < 2) return [];
  const h = rows[0].map(x => x.toLowerCase()), find = re => h.findIndex(x => re.test(x));
  const di = find(/date/), de = find(/desc|narr|detail|particular|reference|memo/), am = find(/^amount|amount$/), cr = find(/credit|money in|deposit|paid in/), dr = find(/debit|money out|withdraw|paid out/);
  if (di < 0 || (am < 0 && cr < 0 && dr < 0)) return [];
  const date = s => { s = String(s || '').trim(); let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return `${m[1]}-${B.pad(m[2], 2)}-${B.pad(m[3], 2)}`; m = s.match(/^(\d{1,2})[/.\- ](\d{1,2}|[A-Za-z]{3})[/.\- ](\d{2,4})/); if (!m) return ''; const mo = isNaN(m[2]) ? B.MON.findIndex(x => x.toLowerCase() === m[2].toLowerCase()) + 1 : +m[2]; const y = m[3].length === 2 ? '20' + m[3] : m[3]; return mo ? `${y}-${B.pad(mo, 2)}-${B.pad(m[1], 2)}` : ''; };
  return rows.slice(1).map(c => ({ date: date(c[di]), text: String(c[de] ?? '').slice(0, 140), amount: am >= 0 ? n(c[am]) : r(n(c[cr]) - n(c[dr])) })).filter(x => x.date && x.amount);
};

// --- checks for the new parts, added to the main list
const base = B.checks;
B.checks = () => {
  const out = base(), D = B.D, add = (k, area, t, s, go, id) => out.push({ k, area, t, s, go, id }), money = B.sees('money') || B.sees('finance');
  if (B.can('invoices')) D.clients.forEach(c => { const s = X.creditState(c); if (s.over) add('bad', 'Credit', `${c.name} is over their credit limit`, `Owes ${B.money(s.total)} against a limit of ${B.money(s.limit)}. Ask for payment before new work.`, '#credit/' + c.id, c.id); else if (s.old > 0) add('warn', 'Credit', `${c.name} owes money over 90 days old`, `${B.money(s.old)} is more than 90 days late. Send a statement.`, '#credit/' + c.id, c.id); });
  if (B.can('fleet')) {
    D.inspections.filter(x => X.inspState(x).open).forEach(x => { const st = X.inspState(x), reg = B.get('trucks', x.truck)?.reg || 'A truck'; add(st.fit ? 'warn' : 'bad', 'Fleet', `${reg}: ${st.fit ? 'defect reported' : 'not fit to drive'}`, `${st.bad.map(b => b[1]).join(', ')}, found ${B.d(x.date)}. Fix it and mark it fixed.`, '#inspections/' + x.id, x.id); });
    D.trips.filter(t => ['Loading', 'In transit'].includes(t.status) && t.truck && !t.hired).forEach(t => { const last = X.lastInspection(t.truck); if (!last || B.daysTo(last.date) < -1) add('warn', 'Fleet', `${B.get('trucks', t.truck)?.reg || 'Truck'} left on ${t.no} without a check`, 'No inspection in the last day. Ask the driver to do the pre-trip check.', '#inspections', null); });
  }
  if (B.isAdmin()) D.claims.filter(c => c.status === 'Waiting' && B.daysTo(c.date) < -3).forEach(c => add('warn', 'Money', `Claim ${c.no} has waited ${-B.daysTo(c.date)} days`, `${B.name('users', c.by)} asked for ${B.money(c.amount)}. Approve or turn it down.`, '#claims/' + c.id, c.id));
  if (B.can('expenses') && money) {
    const pb = X.pettyBal(); if (D.petty.length && pb < n(D.settings.pettyMin || 1000)) add('warn', 'Money', 'Petty cash is running low', `${B.money(pb)} left in the box. Top it up.`, '#claims', null);
    D.banklines.filter(l => !l.link && !l.skip && B.daysTo(l.date) < -5).slice(0, 5).forEach(l => add('warn', 'Bank', `Bank line not matched: ${B.money(l.amount)}`, `${l.text || 'No description'}, ${B.d(l.date)}. Match it or record what it was.`, '#bank', null));
    const fc = X.forecast(); if (fc.set && fc.low) add('bad', 'Cash', `Cash may run short in the week of ${B.d(fc.low.f)}`, `The forecast falls to ${B.money(fc.low.bal)}. Chase what clients owe or move a payment.`, '#cashflow', null);
  }
  return out;
};

// --- sample data for the demo
X.seed = d => {
  const T = B.today(), ago = k => B.addDays(T, -k), u = i => d.users[i]?.id, id = p => p + B.uid();
  d.clients.forEach((c, i) => (c.limit = [250000, 150000, 400000, 80000, 60000, 120000][i] ?? 100000));
  const items = [{ id: 'i1', desc: 'Drill rods R32, 3.66 m', qty: 40 }, { id: 'i2', desc: 'Button bits 45 mm', qty: 120 }, { id: 'i3', desc: 'Shank adaptors COP 1838', qty: 10 }];
  const sp = d.suppliers.map(s => s.id);
  d.rfqs = [{ id: 'rq1', no: 'RFQ-0012', date: ago(3), title: 'Drilling consumables for the Kansanshi tender', tender: d.tenders[0]?.id || '', due: B.addDays(T, 2), status: 'Comparing', items,
    quotes: [{ supplier: sp[0], days: 14, prices: { i1: 2150, i2: 410, i3: 3900 } }, { supplier: sp[1] || sp[0], days: 7, prices: { i1: 2290, i2: 385, i3: 3650 } }, { supplier: sp[2] || sp[0], days: 21, prices: { i1: 1990, i2: 430, i3: '' } }] }];
  const trucks = d.trucks.filter(t => t.type !== 'Trailer'), drivers = d.staff.filter(s => s.role === 'Driver'), ok = Object.fromEntries(X.CHECKS.map(([k]) => [k, 'ok']));
  d.inspections = trucks.slice(0, 4).map((t, i) => ({ id: id('in'), date: ago(i ? 1 : 0), at: ago(i ? 1 : 0) + 'T06:4' + i, truck: t.id, driver: drivers[i % drivers.length]?.id || '', odo: n(t.odo), items: i === 1 ? { ...ok, lights: 'fail', mirrors: 'fail' } : i === 3 ? { ...ok, tyres: 'fail' } : ok, note: i === 1 ? 'Left indicator out, mirror cracked' : i === 3 ? 'Front left tyre cut, 4 mm tread' : '' }));
  d.petty = [{ id: id('pc'), date: ago(12), kind: 'in', amount: 5000, what: 'Float from bank' }, { id: id('pc'), date: ago(8), kind: 'out', amount: 350, what: 'Airtime for drivers' }, { id: id('pc'), date: ago(5), kind: 'out', amount: 1200, what: 'Claim CL-0039 · office supplies' }];
  d.claims = [
    { id: 'cl40', no: 'CL-0040', date: ago(5), by: u(3), amount: 640, cat: 'Fuel', what: 'Fuel for site visit to Chingola', status: 'Waiting' },
    { id: 'cl41', no: 'CL-0041', date: ago(1), by: u(7), amount: 280, cat: 'Meals', what: 'Meals at Kasumbalesa while waiting for customs', status: 'Waiting' },
    { id: 'cl39', no: 'CL-0039', date: ago(9), by: u(6), amount: 1200, cat: 'Office', what: 'Printer cartridges and paper', status: 'Paid', paidOn: ago(5), how: 'Petty cash' }];
  d.counters.rfq = 12; d.counters.claim = 41;
  d.settings.cashNow = 185000; d.settings.pettyMin = 1000;
};
// bank lines need the receipt amounts, which exist only after seedFix
X.seedBank = d => {
  const T = B.today(), ago = k => B.addDays(T, -k), id = p => p + B.uid();
  const pays = d.payments.filter(p => p.method !== 'Cash' && p.date >= ago(40)).slice(0, 5), ex = d.expenses.filter(e => e.date >= ago(40)).slice(0, 4);
  d.banklines = [...pays.map(p => ({ id: id('bl'), date: B.addDays(p.date, 1) > T ? p.date : B.addDays(p.date, 1), text: `TRF IN ${B.name('clients', d.invoices.find(i => i.id === p.invoice)?.client)}`.toUpperCase().slice(0, 60), amount: n(p.amount) })),
    ...ex.map(e => ({ id: id('bl'), date: e.date, text: `POS ${String(e.payee || e.cat).toUpperCase()}`.slice(0, 60), amount: -n(e.amount) })),
    { id: id('bl'), date: ago(9), text: 'BANK CHARGES DEC', amount: -185 }, { id: id('bl'), date: ago(6), text: 'TRF IN UNKNOWN DEPOSIT 88213', amount: 12500 }];
};
const f0 = B.seedFix; B.seedFix = d => { f0(d); X.seedBank(d); };

})();