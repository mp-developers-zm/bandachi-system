/* views/money */
(()=>{
/* Expenses and reports: where the money goes, what each division earns, who owes Bandachi, and VAT */
const U = B.ui, E = B.esc, C = B.calc;
const CATS = ['Fuel', 'Repairs', 'Tyres', 'Parts', 'Hired trucks', 'Loan repayments', 'Salaries', 'Statutory payments', 'Rent', 'Utilities & internet', 'Insurance', 'Tracking', 'Project materials', 'Freight & clearing', 'Office', 'Travel', 'Bank charges', 'Other'];
const DIVS = ['Admin', 'Logistics', 'Supply', 'Projects'];
const XF = () => [{ k: 'date', l: 'Date', t: 'date', req: true }, { k: 'amount', l: 'Amount (K)', t: 'num', req: true }, { k: 'payee', l: 'Paid to', req: true }, { k: 'cat', l: 'What for', t: 'sel', o: CATS },
  { k: 'division', l: 'Division', t: 'sel', o: DIVS }, { k: 'project', l: 'Project', t: 'sel', o: U.refOpts('projects') }, { k: 'receipt', l: 'Receipt number', hint: 'Leave empty only if there is no receipt. It will be flagged.' }, { k: 'method', l: 'Paid from', t: 'sel', o: ['Bank', 'Cash', 'Mobile money'] }, { k: 'vatIn', l: 'The amount includes VAT, with a tax invoice', t: 'check' }, { k: 'rphoto', l: 'Photo of the receipt', t: 'photo', wide: true, max: 1400 }, { k: 'files', l: 'Other files (invoice, quotation, proof of payment)', t: 'files', wide: true }, { k: 'note', l: 'Note', wide: true }];
B.expenseSheet = (preset = {}, after = () => {}) => U.edit({ title: preset.id ? 'Expense' : 'New expense', fields: XF(), rec: { date: B.today(), division: 'Admin', cat: 'Office', ...preset }, coll: 'expenses', onSave: o => { if (o) B.log(`Expense ${B.money(o.amount)} to ${o.payee}`); after(); } });

let xm = '';
B.views.expenses = (root, arg) => {
  const again = () => B.views.expenses(root), months = C.months(6); xm = xm || months.at(-1);
  const list = B.D.expenses.filter(e => B.month(e.date) === xm).sort((a, b) => b.date.localeCompare(a.date)), total = list.reduce((s, e) => s + B.n(e.amount), 0);
  const prev = C.spend(months[months.indexOf(xm) - 1] || ''), byCat = {}; list.forEach(e => (byCat[e.cat] = (byCat[e.cat] || 0) + B.n(e.amount)));
  const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]), top = cats[0]?.[1] || 1, noRc = list.filter(e => !e.receipt && !e.rphoto && !e.files?.length).length;
  root.innerHTML = U.band({ title: 'Expenses', sub: 'Every kwacha that leaves Bandachi, with what it was for and its receipt. Missing receipts and odd amounts show up in Checks.', acts: `<button class="btn white add">${B.ic('plus')}New expense</button>`,
    figs: [{ l: `Spent in ${B.monthName(xm).replace(/ \d+$/, '')}`, v: B.kshort(total) }, { l: 'Last month', v: prev ? B.kshort(prev) : '—', s: prev ? `${total > prev ? 'up' : 'down'} ${Math.abs(Math.round((total / prev - 1) * 100))}%` : '' }, { l: 'No receipt', v: String(noRc), hot: noRc > 0 }] }) + `
  <div class="content"><div class="card"><div class="tools"><div class="chips">${months.map(m => `<button class="chip ${m === xm ? 'on' : ''}" data-m="${m}">${B.monthName(m)}</button>`).join('')}</div></div>
  <div class="grid2" style="margin:0"><div><h3>By what it was for</h3>${cats.map(([c, v]) => `<div class="cat-row"><span>${E(c)}</span><b>${B.money(v, 0)}</b><div class="bar"><i style="width:${Math.round(v / top * 100)}%"></i></div></div>`).join('') || '<p class="muted">Nothing spent this month.</p>'}</div>
  <div><h3>By division</h3>${DIVS.map(d => { const v = list.filter(e => e.division === d).reduce((s, e) => s + B.n(e.amount), 0); return `<div class="cat-row"><span>${d}</span><b>${B.money(v, 0)}</b><div class="bar"><i style="width:${total ? Math.round(v / total * 100) : 0}%"></i></div></div>`; }).join('')}</div></div></div>
  <div class="card"><div class="tools">${U.searchBox('xq', '', 'Search expenses')}</div>${U.table([{ l: 'Date', v: e => B.d(e.date) }, { l: 'Paid to', v: e => `<b>${E(e.payee)}</b><span class="sub">${E(e.cat)} · ${E(e.division)}${e.note ? ' · ' + E(e.note) : ''}</span>` }, { l: 'Receipt', v: e => `${e.rphoto ? U.thumb(e.rphoto, 'Receipt', 'rc') : ''}${e.receipt ? E(e.receipt) : e.rphoto ? 'Photo' : e.files?.length ? 'Files' : U.pill('Missing', 'warn')}${e.files?.length ? `<span class="sub">${e.files.length} ${e.files.length === 1 ? 'file' : 'files'}</span>` : ''}` }, { l: 'Amount', r: 1, v: e => `<b>${B.money(e.amount)}</b>` }], list, 'Nothing spent this month.')}</div></div>`;
  U.$$('[data-m]', root).forEach(b => (b.onclick = () => { xm = b.dataset.m; again(); }));
  U.bindSearch(root, 'xq', v => U.filterRows(root, v));
  U.rowClicks(root, id => B.expenseSheet(B.get('expenses', id), again));
  U.$('.add', root).onclick = () => B.expenseSheet({}, again);
  if (arg === 'new') B.expenseSheet({}, again);
};

// business expenses of a month (payroll payments are counted with payroll); shown beside profit, not taken off it
const expOf = (m, div) => B.round(B.D.expenses.filter(e => B.month(e.date) === m && !e.payroll && (!div || e.division === div)).reduce((s, e) => s + B.n(e.amount), 0));
// what the work itself cost: trip running costs, goods received from suppliers and payroll. Profit is sales less these.
const costOf = (m, div) => {
  const trips = !div || div === 'Logistics' ? B.D.trips.filter(t => B.month(t.depart) === m).reduce((s, t) => s + C.tripCost(t), 0) : 0;
  const goods = !div || div === 'Supply' ? B.D.pos.filter(p => p.status === 'Received' && B.month(p.received || p.date) === m).reduce((s, p) => s + (p.lines || []).reduce((t, l) => t + B.n(l.qty) * B.n(l.cost), 0), 0) : 0;
  const pay = !div || div === 'Admin' ? B.D.payroll.filter(r => r.month === m).reduce((s, r) => s + r.lines.reduce((t, l) => t + B.n(l.cost), 0), 0) : 0;
  return B.round(trips + goods + pay);
};
let rt = 'profit';
B.views.reports = root => {
  const again = () => B.views.reports(root), months = C.months(6);
  if (!B.sees('finance')) { root.innerHTML = U.band({ title: 'Reports', sub: 'Company finance is hidden for your account. Ask the admin to approve it if your work needs it.' }); return; }
  let body = '';
  if (rt === 'profit') {
    const rows = months.map(m => ({ id: m, m, inc: C.revenue(m), out: costOf(m), ex: expOf(m) }));
    body = U.table([{ l: 'Month', v: r => `<b>${B.monthName(r.m)}</b>` }, { l: 'Sales', r: 1, v: r => B.money(r.inc, 0) }, { l: 'Cost of the work', r: 1, v: r => B.money(r.out, 0) }, { l: 'Profit', r: 1, v: r => `<b class="${r.inc - r.out < 0 ? 'neg' : ''}">${B.money(r.inc - r.out, 0)}</b>` }, { l: 'Business expenses', r: 1, v: r => `<span class="muted">${B.money(r.ex, 0)}</span>` }], rows)
      + `<h3 style="margin-top:22px">This month by division</h3>` + U.table([{ l: 'Division', v: r => `<b>${r.id}</b>` }, { l: 'Sales', r: 1, v: r => B.money(r.inc, 0) }, { l: 'Cost of the work', r: 1, v: r => B.money(r.out, 0) }, { l: 'Profit', r: 1, v: r => B.money(r.inc - r.out, 0) }, { l: 'Business expenses', r: 1, v: r => `<span class="muted">${B.money(r.ex, 0)}</span>` }], DIVS.map(d => ({ id: d, inc: C.revenue(months.at(-1), d), out: costOf(months.at(-1), d), ex: expOf(months.at(-1), d) })))
      + `<p class="muted" style="font-size:12.5px">Profit is sales less the cost of the work: trip fuel, allowances and tolls, goods received from suppliers, and payroll with the company's contributions. Business expenses are listed beside it and are not taken off the profit. Sales exclude VAT.</p>`;
  }
  if (rt === 'owed') {
    const age = {}; B.D.invoices.filter(i => !i.void && C.balance(i) > 0.005).forEach(i => { const late = -B.daysTo(i.due), a = (age[i.client] = age[i.client] || [0, 0, 0, 0]); a[late <= 0 ? 0 : late <= 30 ? 1 : late <= 60 ? 2 : 3] += C.balance(i); });
    body = U.table([{ l: 'Client', v: r => `<b>${E(B.name('clients', r.id))}</b>` }, { l: 'Not due yet', r: 1, v: r => B.money(r.a[0], 0) }, { l: '1 to 30 days late', r: 1, v: r => B.money(r.a[1], 0) }, { l: '31 to 60', r: 1, v: r => B.money(r.a[2], 0) }, { l: 'Over 60', r: 1, v: r => r.a[3] ? `<b class="neg">${B.money(r.a[3], 0)}</b>` : B.money(0, 0) }], Object.entries(age).map(([id, a]) => ({ id, a })).sort((x, y) => (y.a[3] + y.a[2]) - (x.a[3] + x.a[2])), 'Nobody owes Bandachi anything.');
  }
  if (rt === 'vat') {
    const rows = months.map(m => { const iv = B.D.invoices.filter(i => !i.void && i.vat && B.month(i.date) === m); return { id: m, m, n: iv.length, sales: iv.reduce((s, i) => s + C.totals(i).sub, 0), vat: iv.reduce((s, i) => s + C.totals(i).vat, 0) }; });
    body = U.table([{ l: 'Month', v: r => `<b>${B.monthName(r.m)}</b>` }, { l: 'VAT invoices', r: 1, v: r => String(r.n) }, { l: 'Sales before VAT', r: 1, v: r => B.money(r.sales, 0) }, { l: `VAT charged (${B.D.settings.vatRate}%)`, r: 1, v: r => `<b>${B.money(r.vat)}</b>` }], rows) + `<p class="muted" style="font-size:12.5px">This is VAT on Bandachi's sales. VAT paid on purchases can be claimed back, so the return to ZRA may be lower. ZRA expects the return and payment by the 18th of the next month.</p>`;
  }
  root.innerHTML = U.band({ title: 'Reports', sub: 'Profit by month and division, who owes Bandachi and for how long, and VAT for the ZRA return.', figs: [{ l: 'Sales this month', v: B.kshort(C.revenue(months.at(-1))) }, { l: 'Profit this month', v: B.kshort(C.revenue(months.at(-1)) - costOf(months.at(-1))) }, { l: 'Business expenses this month', v: B.kshort(expOf(months.at(-1))) }, { l: 'Owed to Bandachi', v: B.kshort(C.owed()), hot: true }] })
    + `<div class="content"><div class="card"><div class="tools">${U.tabs([['profit', 'Profit'], ['owed', 'Money owed to us'], ['vat', 'VAT']], rt)}</div>${body}</div></div>`;
  U.bindTabs(root, k => { rt = k; again(); });
};

})();