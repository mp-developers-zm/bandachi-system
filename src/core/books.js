/* core/books */
(()=>{
/* The books: a double-entry ledger worked out from what the system already records (invoices, receipts, expenses,
   payroll, loans, petty cash, stock orders), plus credit notes, debit notes, fixed assets and approved journals.
   Nothing is typed twice: change an invoice and its ledger lines change with it. */
const BK = B.books = {};
const n = B.n, r = B.round;

// Chart of accounts for a Zambian trading, transport and projects company. The admin can rename or add accounts.
BK.DEFAULT = [
  ['1000', 'Cash on hand', 'asset'], ['1010', 'Bank: main account', 'asset'], ['1020', 'Mobile money', 'asset'], ['1030', 'Petty cash', 'asset'],
  ['1100', 'Debtors (clients who owe us)', 'asset'], ['1150', 'Staff advances', 'asset'], ['1200', 'Stock', 'asset'], ['1300', 'VAT paid on purchases (input)', 'asset'],
  ['1350', 'Withholding tax suffered', 'asset'], ['1400', 'Prepayments', 'asset'], ['1500', 'Vehicles, plant and equipment', 'asset'], ['1590', 'Depreciation to date', 'asset'],
  ['2000', 'Creditors (suppliers we owe)', 'liability'], ['2050', 'Accruals', 'liability'], ['2100', 'VAT charged on sales (output)', 'liability'],
  ['2200', 'PAYE owed to ZRA', 'liability'], ['2210', 'NAPSA owed', 'liability'], ['2220', 'NHIMA owed', 'liability'], ['2230', 'Skills levy owed', 'liability'], ['2240', "Workers' compensation owed", 'liability'],
  ['2300', 'Salaries owed to staff', 'liability'], ['2400', 'Loans', 'liability'],
  ['3000', "Owners' capital", 'equity'], ['3100', 'Profit kept from past years', 'equity'],
  ['4000', 'Sales: Logistics', 'income'], ['4010', 'Sales: Supply', 'income'], ['4020', 'Sales: Projects', 'income'], ['4900', 'Other income', 'income'],
  ['5000', 'Cost of goods sold', 'expense'], ['5050', 'Project materials', 'expense'], ['5100', 'Fuel', 'expense'], ['5110', 'Tolls, border and clearing', 'expense'], ['5120', 'Driver allowances', 'expense'],
  ['5130', 'Truck repairs and parts', 'expense'], ['5140', 'Tyres', 'expense'], ['5150', 'Hired transport', 'expense'], ['5160', 'Tracking', 'expense'], ['5200', 'Other job costs', 'expense'],
  ['6000', 'Salaries and wages', 'expense'], ['6010', 'NAPSA, company share', 'expense'], ['6020', 'NHIMA, company share', 'expense'], ['6030', 'Skills levy', 'expense'], ['6040', "Workers' compensation", 'expense'],
  ['6100', 'Rent', 'expense'], ['6110', 'Utilities and internet', 'expense'], ['6120', 'Office', 'expense'], ['6130', 'Travel', 'expense'], ['6140', 'Bank charges', 'expense'],
  ['6150', 'Insurance and licences', 'expense'], ['6170', 'Vehicle and running costs', 'expense'], ['6160', 'Professional fees', 'expense'], ['6190', 'Other expenses', 'expense'], ['6200', 'Interest on loans', 'expense'], ['6300', 'Depreciation', 'expense']
].map(([code, name, type]) => ({ code, name, type }));
BK.accounts = () => { const own = B.D.settings.coa || []; const m = new Map(BK.DEFAULT.map(a => [a.code, a])); own.forEach(a => m.set(a.code, a)); return [...m.values()].sort((a, b) => a.code.localeCompare(b.code)); };
BK.acc = code => BK.accounts().find(a => a.code === code) || { code, name: 'Account ' + code, type: 'expense' };
BK.TYPES = { asset: 'Assets', liability: 'Liabilities', equity: 'Owners', income: 'Income', expense: 'Expenses' };
const debitSide = t => t === 'asset' || t === 'expense';

const EXP = { 'Goods for orders': '5000', Fuel: '5100', Repairs: '5130', Parts: '5130', Tyres: '5140', 'Hired trucks': '5150', Rent: '6100', 'Utilities & internet': '6110', Insurance: '6150', Tracking: '5160', 'Project materials': '5050', 'Freight & clearing': '5110', Office: '6120', Travel: '6130', 'Bank charges': '6140', Other: '6190', 'Petty cash': '6190', Salaries: '6000', 'Statutory payments': '6190', 'Professional fees': '6160', Allowances: '5120', Transport: '6130', Accommodation: '6130', Meals: '6190', 'Airtime & data': '6110' };
const SALES = { Logistics: '4000', Supply: '4010', Projects: '4020' };
const PKEY = { zra: '2200', sdl: '2230', napsa: '2210', nhima: '2220', wcf: '2240' };
const cashAcc = how => (/cash/i.test(how || '') ? '1000' : /mobile|airtel|mtn|zamtel/i.test(how || '') ? '1020' : '1010');
const VAT = () => n(B.D.settings.vatRate) || 16;
BK.vatOf = gross => r(gross - gross / (1 + VAT() / 100));

// every ledger entry: { date, ref, what, src, id, lines: [{ acc, dr, cr }] }
BK.entries = () => {
  const D = B.D, C = B.calc, out = [], add = (date, ref, what, src, id, lines) => { lines = lines.filter(l => r(n(l.dr)) || r(n(l.cr))); if (lines.length && date) out.push({ date, ref, what, src, id, lines }); };
  const pettyClaims = new Set(D.petty.filter(p => p.claim).map(p => p.claim));
  D.invoices.filter(i => !i.void).forEach(i => {
    const t = C.totals(i), cogs = r((i.lines || []).reduce((s, l) => { const p = l.product && B.get('products', l.product); return s + (p ? Math.max(0, n(l.qty) - B.jobcost.bought(i.order, l.product)) * n(p.cost) : 0); }, 0));
    add(i.date, i.no, `Invoice to ${B.name('clients', i.client)}`, 'invoices', i.id, [{ acc: '1100', dr: t.total }, { acc: SALES[i.division] || '4000', cr: t.sub }, { acc: '2100', cr: t.vat }, { acc: '5000', dr: cogs }, { acc: '1200', cr: cogs }]);
  });
  (D.cnotes || []).forEach(c => { const iv = B.get('invoices', c.invoice) || {}, sub = n(c.amount), vat = c.vat ? r(sub * VAT() / 100) : 0;
    add(c.date, c.no, `Credit note to ${B.name('clients', c.client || iv.client)}`, 'cnotes', c.id, [{ acc: SALES[iv.division] || '4000', dr: sub }, { acc: '2100', dr: vat }, { acc: '1100', cr: r(sub + vat) }]); });
  D.payments.forEach(p => { const iv = B.get('invoices', p.invoice) || {}, wht = n(p.wht);
    add(p.date, p.no, `Receipt from ${B.name('clients', iv.client)}`, 'payments', p.id, [{ acc: cashAcc(p.method), dr: n(p.amount) }, { acc: '1350', dr: wht }, { acc: '1100', cr: r(n(p.amount) + wht) }]); });
  D.expenses.filter(e => e.cat !== 'Loan repayments').forEach(e => {
    // a job cost reaches the books when the goods are paid for, not when it is approved
    const amt = e.jc && e.tobuy ? n(e.paidAmt) : n(e.amount), vat = e.vatIn ? BK.vatOf(amt) : 0, from = e.cat === 'Petty cash' || pettyClaims.has(e.claim) || /petty/i.test(e.note || '') && /claim/i.test(e.note || '') && false ? '1030' : cashAcc(e.method);
    let dr = EXP[e.cat] || '6190';
    // a job cost belongs with the cost of the work; a company expense never lowers the profit from the work
    if (!e.payroll) { if (e.kind === 'job') { if (dr >= '6000') dr = '5200'; } else if (dr < '6000') dr = /Fuel|Repairs|Parts|Tyres|Hired|Tracking/.test(e.cat || '') ? '6170' : '6190'; }
    if (e.payroll) dr = e.pkey ? (e.pkey.startsWith('p_') ? '2300' : PKEY[e.pkey] || '2200') : e.cat === 'Salaries' ? '2300' : /napsa/i.test(e.payee) ? '2210' : /nhima/i.test(e.payee) ? '2220' : /skills/i.test(e.payee) ? '2230' : /compensation/i.test(e.payee) ? '2240' : '2200';
    add((e.jc && e.paidOn) || e.date, e.receipt || 'Expense', `${e.payee || e.cat}${e.note ? ' · ' + e.note : ''}`, 'expenses', e.id, [{ acc: dr, dr: r(amt - vat) }, { acc: '1300', dr: vat }, { acc: from, cr: amt }]);
  });
  D.petty.filter(p => p.kind === 'in').forEach(p => add(p.date, 'Petty cash', p.what || 'Petty cash top-up', 'petty', p.id, [{ acc: '1030', dr: n(p.amount) }, { acc: '1010', cr: n(p.amount) }]));
  D.payroll.forEach(run => { const L = run.lines || [], s = f => r(L.reduce((t, l) => t + n(f(l)), 0));
    add(run.date || run.month + '-28', 'Payroll ' + run.month, `Pay run for ${B.monthName(run.month)}`, 'payroll', run.id, [
      { acc: '6000', dr: s(l => l.gross) }, { acc: '6010', dr: s(l => l.er?.napsa) }, { acc: '6020', dr: s(l => l.er?.nhima) }, { acc: '6030', dr: s(l => l.er?.sdl) }, { acc: '6040', dr: s(l => l.er?.wcf) },
      { acc: '2200', cr: s(l => l.paye) }, { acc: '2210', cr: s(l => n(l.napsa) + n(l.er?.napsa)) }, { acc: '2220', cr: s(l => n(l.nhima) + n(l.er?.nhima)) }, { acc: '2230', cr: s(l => l.er?.sdl) }, { acc: '2240', cr: s(l => l.er?.wcf) }, { acc: '2300', cr: s(l => l.net) }]); });
  D.loans.forEach(l => { add(l.start, l.account || 'Loan', `Loan from ${l.lender}`, 'loans', l.id, [{ acc: l.asset ? '1500' : '1010', dr: n(l.principal) }, { acc: '2400', cr: n(l.principal) }]);
    (l.pays || []).forEach((p, k) => add(p.date, l.account || 'Loan', `Loan payment to ${l.lender}`, 'loans', l.id + ':' + k, [{ acc: '2400', dr: n(p.principal) }, { acc: '6200', dr: n(p.interest) }, { acc: '1010', cr: r(n(p.principal) + n(p.interest)) }])); });
  D.pos.filter(p => ['Received', 'Paid'].includes(p.status) && !B.jobcost.covers(p.order, true)).forEach(p => { const t = r((p.lines || []).reduce((s, l) => s + n(l.qty) * n(l.cost), 0));
    add(p.received || p.date, p.no, `Stock from ${B.name('suppliers', p.supplier)}`, 'pos', p.id, [{ acc: '1200', dr: t }, { acc: '2000', cr: t }]); });
  (D.dnotes || []).forEach(d => { const sub = n(d.amount), vat = d.vat ? r(sub * VAT() / 100) : 0;
    add(d.date, d.no, `Debit note to ${B.name('suppliers', d.supplier)}`, 'dnotes', d.id, [{ acc: '2000', dr: r(sub + vat) }, { acc: d.acc || '1200', cr: sub }, { acc: '1300', cr: vat }]); });
  (D.assets || []).forEach(a => { const from = { Bank: '1010', Cash: '1000', Loan: '2400', 'Owners put it in': '3000', 'Already owned': '3100', 'On credit': '2000' }[a.funded] || '1010';
    add(a.date, a.tag || 'Asset', `Bought ${a.name}`, 'assets', a.id, [{ acc: '1500', dr: n(a.cost) }, { acc: from, cr: n(a.cost) }]);
    BK.depSchedule(a).filter(x => x.date <= B.today()).forEach(x => add(x.date, a.tag || 'Asset', `Depreciation: ${a.name}`, 'assets', a.id + ':' + x.date, [{ acc: '6300', dr: x.amount }, { acc: '1590', cr: x.amount }]));
    if (a.sold) add(a.sold, a.tag || 'Asset', `Sold ${a.name}`, 'assets', a.id + ':sold', BK.disposal(a)); });
  (D.journals || []).filter(j => j.status === 'Approved').forEach(j => {
    add(j.date, j.no, j.memo || 'Journal', 'journals', j.id, (j.lines || []).map(l => ({ acc: l.acc, dr: n(l.dr), cr: n(l.cr) })));
    if (j.reverse) { const d = B.date(j.date), nx = B.ymd(new Date(d.getFullYear(), d.getMonth() + 1, 1)); add(nx, j.no + ' R', `Reversal: ${j.memo || 'journal'}`, 'journals', j.id + ':rev', (j.lines || []).map(l => ({ acc: l.acc, dr: n(l.cr), cr: n(l.dr) }))); }
  });
  return out.sort((a, b) => a.date.localeCompare(b.date) || String(a.ref).localeCompare(String(b.ref)));
};
// straight-line depreciation, one amount per month end, from the month after purchase
BK.depSchedule = a => {
  const months = Math.max(1, Math.round(n(a.life || 5) * 12)), base = Math.max(0, n(a.cost) - n(a.residual)), each = r(base / months), out = [], d = B.date(a.date);
  let left = base;
  for (let k = 1; k <= months && left > 0.004; k++) { const end = B.ymd(new Date(d.getFullYear(), d.getMonth() + k + 1, 0)); if (a.sold && end > a.sold) break; const amt = k === months ? r(left) : Math.min(each, r(left)); left = r(left - amt); out.push({ date: end, amount: amt, left: r(n(a.residual) + left) }); }
  return out;
};
BK.bookValue = (a, at = B.today()) => r(n(a.cost) - BK.depSchedule(a).filter(x => x.date <= at).reduce((s, x) => s + x.amount, 0));
BK.disposal = a => { const dep = r(n(a.cost) - BK.bookValue(a, a.sold)), got = n(a.soldFor), gain = r(got - BK.bookValue(a, a.sold));
  return [{ acc: '1010', dr: got }, { acc: '1590', dr: dep }, { acc: '1500', cr: n(a.cost) }, gain >= 0 ? { acc: '4900', cr: gain } : { acc: '6190', dr: -gain }]; };

// balances per account between two dates (inclusive); from '' means since the start
BK.balances = (from = '', to = B.today(), es = BK.entries()) => {
  const m = {};
  es.filter(e => (!from || e.date >= from) && e.date <= to).forEach(e => e.lines.forEach(l => { const x = (m[l.acc] = m[l.acc] || { dr: 0, cr: 0 }); x.dr += n(l.dr); x.cr += n(l.cr); }));
  Object.values(m).forEach(x => { x.dr = r(x.dr); x.cr = r(x.cr); });
  return m;
};
BK.bal = (m, code) => { const x = m[code] || { dr: 0, cr: 0 }; return r(debitSide(BK.acc(code).type) ? x.dr - x.cr : x.cr - x.dr); };
BK.ledger = (code, from = '', to = B.today(), es = BK.entries()) => {
  const ds = debitSide(BK.acc(code).type); let run = from ? BK.bal(BK.balances('', B.addDays(from, -1), es), code) : 0;
  const rows = [];
  es.filter(e => (!from || e.date >= from) && e.date <= to).forEach(e => e.lines.filter(l => l.acc === code).forEach(l => { run = r(run + (ds ? n(l.dr) - n(l.cr) : n(l.cr) - n(l.dr))); rows.push({ date: e.date, ref: e.ref, what: e.what, src: e.src, id: e.id, dr: n(l.dr), cr: n(l.cr), bal: run }); }));
  return { open: from ? BK.bal(BK.balances('', B.addDays(from, -1), es), code) : 0, rows, close: run };
};
BK.trial = (to = B.today(), es) => { const m = BK.balances('', to, es); return BK.accounts().map(a => { const x = m[a.code] || { dr: 0, cr: 0 }, net = r(x.dr - x.cr); return { ...a, dr: net > 0 ? net : 0, cr: net < 0 ? -net : 0 }; }).filter(a => a.dr || a.cr); };
BK.pl = (from, to, es) => { const m = BK.balances(from, to, es), inc = BK.accounts().filter(a => a.type === 'income').map(a => ({ ...a, v: BK.bal(m, a.code) })).filter(a => a.v), exp = BK.accounts().filter(a => a.type === 'expense').map(a => ({ ...a, v: BK.bal(m, a.code) })).filter(a => a.v);
  const ti = r(inc.reduce((s, a) => s + a.v, 0)), cos = r(exp.filter(a => a.code < '6000').reduce((s, a) => s + a.v, 0)), opx = r(exp.filter(a => a.code >= '6000').reduce((s, a) => s + a.v, 0));
  return { inc, exp, ti, cos, gross: r(ti - cos), opx, net: r(ti - cos - opx) }; };
BK.bs = (to, es) => { const m = BK.balances('', to, es), list = t => BK.accounts().filter(a => a.type === t).map(a => ({ ...a, v: BK.bal(m, a.code) })).filter(a => a.v);
  const assets = list('asset'), liab = list('liability'), eq = list('equity'), profit = BK.pl('', to, es).net, sum = l => r(l.reduce((s, a) => s + a.v, 0));
  return { assets, liab, eq, profit, ta: sum(assets), tl: sum(liab), te: r(sum(eq) + profit) }; };
BK.vat = (from, to, es) => { const m = BK.balances(from, to, es), out = BK.bal(m, '2100'), inp = BK.bal(m, '1300'), all = (es || BK.entries()).filter(e => e.date >= from && e.date <= to);
  return { out, inp, due: r(out - inp), sales: all.filter(e => e.lines.some(l => l.acc === '2100')), buys: all.filter(e => e.lines.some(l => l.acc === '1300')) }; };
// cash flow (direct): money in and out of cash, bank, mobile money and petty cash, sorted by what it was for
const CASH = ['1000', '1010', '1020', '1030'];
BK.cashflow = (from, to, es = BK.entries()) => {
  const g = { operating: {}, investing: {}, financing: {} }, kind = acc => (acc === '1500' || acc === '1590' ? 'investing' : acc === '2400' || acc.startsWith('3') ? 'financing' : 'operating');
  es.filter(e => e.date >= from && e.date <= to).forEach(e => { const cash = e.lines.filter(l => CASH.includes(l.acc)), other = e.lines.filter(l => !CASH.includes(l.acc)); if (!cash.length || !other.length) return;
    const net = r(cash.reduce((s, l) => s + n(l.dr) - n(l.cr), 0)), main = other.slice().sort((a, b) => (n(b.dr) + n(b.cr)) - (n(a.dr) + n(a.cr)))[0].acc, k = kind(main), name = BK.acc(main).name;
    g[k][name] = r((g[k][name] || 0) + net); });
  const tot = k => r(Object.values(g[k]).reduce((s, v) => s + v, 0)), open = r(CASH.reduce((s, c) => s + BK.bal(BK.balances('', B.addDays(from, -1), es), c), 0));
  return { g, op: tot('operating'), inv: tot('investing'), fin: tot('financing'), open, close: r(open + tot('operating') + tot('investing') + tot('financing')) };
};
BK.locked = date => !!B.D.settings.booksLock && date <= B.D.settings.booksLock;
BK.check = () => { const t = BK.trial(); const dr = r(t.reduce((s, a) => s + a.dr, 0)), cr = r(t.reduce((s, a) => s + a.cr, 0)); return { dr, cr, ok: Math.abs(dr - cr) < 0.01 }; };
})();
