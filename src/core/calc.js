/* core/calc */
(()=>{
/* Business rules: totals, payments, trip costs, expiry, payroll, words, alerts */
B.calc = {};
const C = B.calc;

// vatIncl: the prices already hold VAT, so the total stays and the VAT is the part inside it
C.totals = doc => {
  const sum = B.round((doc.lines || []).reduce((s, l) => s + B.n(l.qty) * B.n(l.price), 0)), rate = B.n(B.D.settings.vatRate);
  if (doc.vatIncl) { const vat = B.round(sum * rate / (100 + rate)); return { sub: B.round(sum - vat), vat, total: sum, incl: true }; }
  const vat = doc.vat ? B.round(sum * rate / 100) : 0;
  return { sub: sum, vat, total: B.round(sum + vat) };
};
C.paid = inv => B.round(B.D.payments.filter(p => p.invoice === inv.id).reduce((s, p) => s + B.n(p.amount), 0));
C.balance = inv => B.round(C.totals(inv).total - C.paid(inv));
C.invStatus = inv => {
  if (inv.void) return ['Cancelled', ''];
  const bal = C.balance(inv), paid = C.paid(inv);
  if (bal <= 0.005) return ['Paid', 'ok'];
  const late = B.daysTo(inv.due) < 0;
  if (late) return [`Overdue ${-B.daysTo(inv.due)}d`, 'bad'];
  return paid > 0 ? ['Part paid', 'warn'] : ['Unpaid', 'blue'];
};
C.quoteStatus = q => ({ Draft: '', Sent: 'blue', Accepted: 'ok', Declined: 'bad', Invoiced: 'ok' }[q.status] ?? '');

C.freightK = t => B.round(B.n(t.rate) * (t.currency === 'USD' ? B.n(t.fx) || B.n(B.D.settings.usdRate) : 1));
C.tripCost = t => t.status === 'Cancelled' ? 0 : B.round((t.hired ? B.n(t.hireCost) : B.n(t.fuelL) * B.n(t.fuelPrice)) + B.n(t.tolls) + B.n(t.allow) + B.n(t.border) + B.n(t.other) + (t.costs || []).reduce((s, c) => s + B.n(c.amount), 0));
C.tripProfit = t => t.status === 'Cancelled' ? 0 : B.round(C.freightK(t) - C.tripCost(t));
C.tripState = s => ({ Planned: '', Loading: 'blue', 'In transit': 'warn', Delivered: 'blue', 'POD received': 'ok', Invoiced: 'ok', Cancelled: 'bad' }[s] ?? '');

// a freight price from distance: fuel there and back, allowances, tolls guess, upkeep, then margin
C.freight = (km, days, tolls) => {
  const s = B.D.settings;
  const litres = Math.ceil(B.n(km) * 2 * B.n(s.fuelUse) / 100);
  const fuel = litres * B.n(s.fuelPrice);
  const allow = B.n(days) * B.n(s.allowance) * 2;
  const upkeep = fuel * 0.12;
  const cost = fuel + allow + B.n(tolls) + upkeep;
  return { litres, fuel: B.round(fuel), allow, upkeep: B.round(upkeep), cost: B.round(cost), price: Math.ceil(cost * (1 + B.n(s.margin) / 100) / 100) * 100 };
};

C.expiry = date => {
  if (!date) return ['No expiry', 'ok', null];
  const d = B.daysTo(date);
  if (d < 0) return [`Expired ${B.d(date)}`, 'bad', d];
  if (d <= 30) return [`${d === 0 ? 'Expires today' : `${d} days left`}`, 'bad', d];
  if (d <= 75) return [`${d} days left`, 'warn', d];
  return [`Valid to ${B.d(date)}`, 'ok', d];
};

C.paye = gross => {
  let tax = 0, low = 0;
  for (const [top0, rate] of B.D.settings.paye) {
    const top = top0 == null ? Infinity : top0;
    if (gross > low) tax += (Math.min(gross, top) - low) * rate / 100;
    low = top;
  }
  return B.round(tax);
};
C.pay = st => {
  const s = B.D.settings, basic = B.n(st.basic), gross = B.round(basic + B.n(st.housing) + B.n(st.transport) + B.n(st.other));
  const napsa = B.round(Math.min(gross, B.n(s.napsaCeiling)) * B.n(s.napsaRate) / 100);
  const nhima = B.round(basic * B.n(s.nhimaRate) / 100);
  const paye = C.paye(gross);
  const net = B.round(gross - napsa - nhima - paye);
  const sdl = B.round(gross * B.n(s.sdlRate) / 100), wcf = B.round(gross * B.n(s.wcfRate) / 100);
  return { basic, gross, napsa, nhima, paye, net, er: { napsa, nhima, sdl, wcf }, cost: B.round(gross + napsa + nhima + sdl + wcf) };
};
// what a pay run means in money out: each person's take-home and each authority's share, with due dates
C.dues = run => {
  const L = run.lines, sum = f => B.round(L.reduce((t, l) => t + B.n(f(l)), 0));
  const [y, m] = run.month.split('-').map(Number), due = `${m === 12 ? y + 1 : y}-${B.pad(m === 12 ? 1 : m + 1, 2)}-10`;
  return {
    people: L.map(l => ({ key: 'p_' + l.staff, staff: l.staff, amount: l.net })),
    bodies: [
      { key: 'zra', who: 'ZRA', what: 'PAYE taken from salaries', amount: sum(l => l.paye), due },
      { key: 'sdl', who: 'ZRA', what: 'Skills Development Levy (company pays)', amount: sum(l => l.er?.sdl), due },
      { key: 'napsa', who: 'NAPSA', what: 'Pension: staff share plus company share', amount: sum(l => l.napsa + (l.er?.napsa || 0)), due },
      { key: 'nhima', who: 'NHIMA', what: 'Health insurance: staff share plus company share', amount: sum(l => l.nhima + (l.er?.nhima || 0)), due },
      { key: 'wcf', who: "Workers' Compensation Fund", what: 'Company share, paid on the yearly assessment', amount: sum(l => l.er?.wcf), due: `${y}-12-31`, yearly: true }
    ].filter(b => b.amount > 0)
  };
};

const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const w999 = n => {
  const h = Math.floor(n / 100), r = n % 100, out = [];
  if (h) out.push(ONES[h] + ' hundred');
  if (r) out.push(r < 20 ? ONES[r] : TENS[Math.floor(r / 10)] + (r % 10 ? '-' + ONES[r % 10] : ''));
  return out.join(' and ');
};
C.words = amt => {
  const k = Math.floor(B.round(amt)), ng = Math.round((B.round(amt) - k) * 100);
  if (!k && !ng) return 'Zero kwacha only.';
  const parts = [];
  [[1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand'], [1, '']].reduce((rest, [u, nm]) => {
    const q = Math.floor(rest / u);
    if (q) parts.push(w999(q) + (nm ? ' ' + nm : ''));
    return rest % u;
  }, k);
  let s = parts.join(' ') + ' kwacha';
  if (ng) s += ' and ' + w999(ng) + ' ngwee';
  return s.charAt(0).toUpperCase() + s.slice(1) + ' only.';
};

// everything that needs attention, sorted by urgency
C.alerts = () => {
  const out = [], D = B.D;
  D.docs.forEach(x => { const [t, k, d] = C.expiry(x.expires); if (k !== 'ok') out.push({ k, d, ic: 'shield', t: x.name, s: t, go: '#compliance' }); });
  const tdocs = [['roadTax', 'Road tax'], ['insurance', 'Insurance'], ['fitness', 'Fitness'], ['permit', 'Carrier permit']];
  D.trucks.forEach(tr => tdocs.forEach(([f, nm]) => { const [t, k, d] = C.expiry(tr[f]); if (k !== 'ok') out.push({ k, d, ic: 'truck', t: `${tr.reg} ${nm.toLowerCase()}`, s: t, go: '#fleet' }); }));
  D.trucks.forEach(tr => { const left = B.n(tr.serviceKm) - B.n(tr.odo); if (tr.serviceKm && left < 1500) out.push({ k: left < 0 ? 'bad' : 'warn', d: left < 0 ? -1 : 20, ic: 'wrench', t: `${tr.reg} service`, s: left < 0 ? `${B.fmt(-left, 0)} km past service` : `Service in ${B.fmt(left, 0)} km`, go: '#fleet' }); });
  D.staff.filter(s => s.licExp).forEach(s => { const [t, k, d] = C.expiry(s.licExp); if (k !== 'ok') out.push({ k, d, ic: 'id', t: `${s.name}'s licence`, s: t, go: '#people' }); });
  D.invoices.forEach(i => { const [st, k] = C.invStatus(i); if (k === 'bad') out.push({ k: 'bad', d: B.daysTo(i.due), ic: 'cash', t: `Invoice ${i.no} · ${B.name('clients', i.client)}`, s: `${st} · ${B.money(C.balance(i))}`, go: '#invoices' }); });
  D.products.forEach(p => { if (B.n(p.stock) <= B.n(p.reorder)) out.push({ k: 'warn', d: 40, ic: 'box', t: `${p.name} low`, s: `${p.stock} ${p.unit} left, reorder at ${p.reorder}`, go: '#stock' }); });
  D.tenders.filter(t => t.status === 'Preparing').forEach(t => { const d = B.daysTo(t.closing); if (d != null && d <= 14) out.push({ k: d <= 5 ? 'bad' : 'warn', d, ic: 'flag', t: `Tender closes: ${t.title}`, s: d < 0 ? 'Closed' : `${d} days to submit`, go: '#tenders' }); });
  return out.sort((a, b) => (a.k === b.k ? (a.d ?? 0) - (b.d ?? 0) : a.k === 'bad' ? -1 : 1));
};

C.months = n => { const out = [], d = B.date(B.today()); d.setDate(1); for (let i = n - 1; i >= 0; i--) { const x = new Date(d); x.setMonth(d.getMonth() - i); out.push(B.ymd(x).slice(0, 7)); } return out; };
C.revenue = (m, div) => B.round(B.D.invoices.filter(i => !i.void && B.month(i.date) === m && (!div || i.division === div)).reduce((s, i) => s + C.totals(i).sub, 0));
C.spend = (m, div) => B.round(B.D.expenses.filter(e => B.month(e.date) === m && (!div || e.division === div)).reduce((s, e) => s + B.n(e.amount), 0));
C.cashIn = m => B.round(B.D.payments.filter(p => B.month(p.date) === m).reduce((s, p) => s + B.n(p.amount), 0));
C.owed = () => B.round(B.D.invoices.filter(i => !i.void).reduce((s, i) => s + Math.max(0, C.balance(i)), 0));

})();