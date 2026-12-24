/* views/money */
(()=>{
/* Expenses and reports: where the money goes, what each division earns, who owes Bandachi, and VAT */
const U = B.ui, E = B.esc, C = B.calc;
const CATS = ['Transport', 'Fuel', 'Repairs', 'Tyres', 'Parts', 'Hired trucks', 'Loan repayments', 'Salaries', 'Statutory payments', 'Rent', 'Utilities & internet', 'Insurance', 'Tracking', 'Project materials', 'Goods for orders', 'Freight & clearing', 'Office', 'Travel', 'Accommodation', 'Meals', 'Airtime & data', 'Bank charges', 'Other'];
const KINDS = [['company', 'Company expense (running the business)'], ['job', 'Cost of a job (trip, project, tender or client order)']];
const isJob = e => e.kind === 'job';
const DIVS = ['Admin', 'Logistics', 'Supply', 'Projects'];
const XF = () => [{ k: 'date', l: 'Date', t: 'date', req: true }, { k: 'amount', l: 'Amount (K)', t: 'num', req: true }, { k: 'payee', l: 'Paid to', req: true }, { k: 'cat', l: 'What for', t: 'sel', o: CATS },
  { k: 'kind', l: 'Type of expense', t: 'sel', o: KINDS, wide: true, hint: 'A company expense (transport, rent, office, airtime) is shown beside profit. A job cost is taken off the profit of the work it was for.' },
  { k: 'trip', l: 'For trip', t: 'sel', o: () => [['', 'Not for a trip'], ...B.D.trips.filter(t => t.status !== 'Cancelled').slice(0, 60).map(t => [t.id, `${t.no} · ${t.from} to ${t.to}`])], hint: 'Fuel, tolls and allowances entered on the trip are already counted. Record extras here.' },
  { k: 'project', l: 'For project', t: 'sel', o: U.refOpts('projects') }, { k: 'tender', l: 'For tender', t: 'sel', o: () => [['', 'Not for a tender'], ...B.D.tenders.map(t => [t.id, t.title])] },
  ...(B.isAdmin() ? [{ k: 'order', l: 'For client order', t: 'sel', o: () => [['', 'Not for a client order'], ...B.D.orders.filter(o => o.status !== 'Cancelled').map(o => [o.id, `${o.no} · ${B.name('clients', o.client)}`])] }] : []),
  { k: 'division', l: 'Division', t: 'sel', o: DIVS }, { k: 'receipt', l: 'Receipt number', hint: 'Leave empty only if there is no receipt. It will be flagged.' }, { k: 'method', l: 'Paid from', t: 'sel', o: ['Bank', 'Cash', 'Mobile money'] }, { k: 'vatIn', l: 'The amount includes VAT, with a tax invoice', t: 'check' }, { k: 'rphoto', l: 'Photo of the receipt', t: 'photo', wide: true, max: 1400 }, { k: 'files', l: 'Other files (invoice, quotation, proof of payment)', t: 'files', wide: true }, { k: 'repeat', l: 'This is a monthly bill (rent, internet, insurance). Remind us each month', t: 'check', wide: true }, { k: 'note', l: 'Note', wide: true }];
B.expenseSheet = (preset = {}, after = () => {}) => {
  const sh = U.edit({ title: preset.jc ? 'Job cost' : preset.id ? 'Expense' : 'New expense', fields: XF(), rec: { date: B.today(), division: 'Admin', cat: 'Office', kind: 'company', ...preset }, coll: 'expenses', del: preset.jc ? false : !preset.id || B.isAdmin() || preset.by === B.session, onSave: (o, isNew) => { if (o) { const its = B.__xitems; B.__xitems = null; if (its) o.items = its; else delete o.items; if (isNew && !o.by) o.by = B.session || ''; B.put('expenses', o); B.log(`Expense ${B.money(o.amount)} to ${o.payee}`); } after(); } });
  const el = sh.el;
  // what was spent or bought, line by line; the amount is their total
  const amt = U.$('#f_amount', el), amtF = amt.closest('.f');
  const irow = (it = {}) => `<div class="lrow xit" style="grid-template-columns:minmax(0,3fr) 70px 110px 110px 34px"><input class="xd" value="${E(it.desc || '')}" placeholder="What was bought or paid for" aria-label="Item"><input class="xq" inputmode="decimal" value="${E(it.qty ?? 1)}" aria-label="Quantity"><input class="xp" inputmode="decimal" value="${E(it.price ?? '')}" placeholder="Price each" aria-label="Price each"><b class="tot num">0.00</b><button type="button" class="btn icon ghost xrm" aria-label="Remove">${B.ic('x')}</button></div>`;
  amtF.insertAdjacentHTML('afterend', `<div class="f wide xitems"><label>What was spent or bought <small class="muted">(optional: list the items and the amount is added up for you)</small></label><div class="xlist">${(preset.items || []).map(irow).join('')}</div><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:8px"><button type="button" class="btn sm xadd">${B.ic('plus')}Add an item</button><span class="sp"></span><b class="xsum num"></b></div></div>`);
  const xl = U.$('.xlist', el);
  const items = () => U.$$('.xit', xl).map(r => ({ desc: U.$('.xd', r).value.trim(), qty: B.n(U.$('.xq', r).value) || 1, price: B.n(U.$('.xp', r).value) })).filter(i => i.desc || i.price);
  const sum = () => { U.$$('.xit', xl).forEach(r => (U.$('.tot', r).textContent = B.fmt((B.n(U.$('.xq', r).value) || 1) * B.n(U.$('.xp', r).value)))); const its = items(), t = B.round(its.reduce((s, i) => s + i.qty * i.price, 0));
    U.$('.xsum', el).textContent = its.length ? `Total ${B.money(t)} for ${its.length} item${its.length > 1 ? 's' : ''}` : ''; amt.readOnly = its.length > 0; if (its.length) amt.value = t; };
  U.$('.xadd', el).onclick = () => { xl.insertAdjacentHTML('beforeend', irow()); U.$$('.xd', xl).at(-1).focus(); sum(); };
  xl.addEventListener('input', sum); xl.addEventListener('click', e => { const r = e.target.closest('.xrm'); if (r) { r.closest('.xit').remove(); sum(); } });
  sum();
  // the items are kept on the expense when it is saved
  U.$('.save', el).addEventListener('click', () => { const its = items(); B.__xitems = its.length ? its : null; }, true);
  const kind = U.$('#f_kind', el), job = ['trip', 'project', 'tender', 'order'].map(k => U.$('#f_' + k, el)?.closest('.f')).filter(Boolean);
  const show = () => job.forEach(f => (f.hidden = kind.value !== 'job'));
  kind.addEventListener('change', show); show();
  // paid to: suggests people and firms paid before, and fills in what it was for from last time
  const pay = U.$('#f_payee', el), payees = {}; [...B.D.expenses].sort((a, b) => String(a.date).localeCompare(String(b.date))).forEach(e => { if (e.payee) payees[e.payee.trim().toLowerCase()] = e; });
  el.insertAdjacentHTML('beforeend', `<datalist id="xp-payees">${Object.values(payees).map(e => `<option value="${E(e.payee)}">`).join('')}</datalist>`); pay.setAttribute('list', 'xp-payees');
  if (!preset.id) pay.addEventListener('change', () => { const e = payees[pay.value.trim().toLowerCase()]; if (!e) return; [['cat', e.cat], ['kind', e.kind || 'company'], ['division', e.division], ['method', e.method]].forEach(([k, v]) => { const i = U.$('#f_' + k, el); if (i && v) i.value = v; }); show(); U.toast(`Filled in from the last payment to ${e.payee}`); });
  return sh;
};

let xm = '', xf = 'all';
const csvCell = v => { const t = String(v ?? ''); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
// monthly bills: the latest of each repeating expense that has not been recorded yet this month
const billsDue = m => { const last = {}; [...B.D.expenses].sort((a, b) => String(a.date).localeCompare(String(b.date))).forEach(e => { if (e.repeat) last[(e.payee || '').toLowerCase() + '|' + e.cat] = e; });
  return Object.values(last).filter(e => e.repeat && B.month(e.date) < m && !B.D.expenses.some(x => B.month(x.date) === m && (x.payee || '').toLowerCase() === (e.payee || '').toLowerCase() && x.cat === e.cat)); };
const budgetSheet = again => {
  const bud = B.D.settings.expBudgets || {};
  const sh = U.sheet({ title: 'Monthly budgets', body: `<p class="muted" style="margin-top:0">How much each kind of expense should cost in a month. Leave empty for no budget. Spending over a budget shows in red.</p><div class="form">${CATS.map((c, i) => `<div class="f"><label for="bg${i}">${E(c)} (K)</label><input id="bg${i}" inputmode="decimal" value="${E(bud[c] || '')}"></div>`).join('')}</div>`, foot: `<span class="sp"></span><button class="btn cancel">Cancel</button><button class="btn dark save">Save budgets</button>` });
  U.$('.cancel', sh.el).onclick = sh.close;
  U.$('.save', sh.el).onclick = () => { const o = {}; CATS.forEach((c, i) => { const n = B.n(U.$('#bg' + i, sh.el).value); if (n > 0) o[c] = n; }); B.D.settings.expBudgets = o; B.save(); B.log('Expense budgets changed'); sh.close(); again(); U.toast('Budgets saved'); };
};
B.views.expenses = (root, arg) => {
  const again = () => B.views.expenses(root), months = C.months(6); xm = xm || months.at(-1);
  const month = B.D.expenses.filter(e => B.month(e.date) === xm).sort((a, b) => b.date.localeCompare(a.date));
  const noRcpt = e => !e.tobuy && !e.receipt && !e.rphoto && !e.files?.length;
  const list = month.filter(e => xf === 'all' || (xf === 'company' && !isJob(e)) || (xf === 'job' && isJob(e)) || (xf === 'norc' && noRcpt(e)) || (xf === 'mine' && e.by === B.session));
  const total = month.reduce((s, e) => s + B.n(e.amount), 0), jobT = month.filter(isJob).reduce((s, e) => s + B.n(e.amount), 0);
  const prev = C.spend(months[months.indexOf(xm) - 1] || ''), byCat = {}; month.forEach(e => (byCat[e.cat] = (byCat[e.cat] || 0) + B.n(e.amount)));
  const bud = B.D.settings.expBudgets || {}; Object.keys(bud).forEach(c => (byCat[c] = byCat[c] || 0));
  const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]), top = Math.max(1, ...cats.map(([c, v]) => Math.max(v, bud[c] || 0))), noRc = month.filter(noRcpt).length;
  const over = cats.filter(([c, v]) => bud[c] && v > bud[c]).length, due = xm === B.month(B.today()) ? billsDue(xm) : [];
  const jobOf = e => e.trip ? 'Trip ' + B.name('trips', e.trip, 'no') : e.project ? B.name('projects', e.project) : e.tender ? 'Tender ' + B.name('tenders', e.tender, 'title') : e.jc ? 'Order ' + B.name('jobcosts', e.jc, 'no') : e.order && B.isAdmin() ? 'Order ' + B.name('orders', e.order, 'no') : '';
  root.innerHTML = U.band({ title: 'Expenses', sub: 'Every kwacha that leaves Bandachi. Mark each one as a company expense or the cost of a job; job costs come off the profit of that work, company expenses are shown beside it.', acts: `<button class="btn white add">${B.ic('plus')}New expense</button><button class="btn light csv">${B.ic('copy')}Download month</button>${B.isAdmin() ? `<button class="btn light bud">Budgets</button>` : ''}`,
    figs: [{ l: `Spent in ${B.monthName(xm).replace(/ \d+$/, '')}`, v: B.kshort(total), s: prev ? `${total > prev ? 'up' : 'down'} ${Math.abs(Math.round((total / prev - 1) * 100))}% on last month` : '' }, { l: 'Company expenses', v: B.kshort(total - jobT) }, { l: 'Job costs', v: B.kshort(jobT) }, { l: 'No receipt', v: String(noRc), hot: noRc > 0 }] }) + `
  <div class="content">${due.length ? `<div class="card"><h3 style="margin-top:0">Monthly bills not recorded yet</h3><div class="list">${due.map(e => `<div class="li"><span class="ic">${B.ic('receipt')}</span><span class="t"><b>${E(e.payee)}</b><span>${E(e.cat)} · last paid ${B.d(e.date)}</span></span><b class="num">${B.money(e.amount)}</b><button class="btn sm dark rec" data-id="${E(e.id)}">Record this month</button></div>`).join('')}</div></div>` : ''}
  <div class="card"><div class="tools"><div class="chips">${months.map(m => `<button class="chip ${m === xm ? 'on' : ''}" data-m="${m}">${B.monthName(m)}</button>`).join('')}</div></div>
  <div class="grid2" style="margin:0"><div><h3>By what it was for${over ? ` ${U.pill(`${over} over budget`, 'bad')}` : ''}</h3>${cats.map(([c, v]) => { const b = bud[c], hot = b && v > b; return `<div class="cat-row"><span>${E(c)}${b ? `<small class="muted"> of ${B.money(b, 0)}</small>` : ''}</span><b ${hot ? 'style="color:var(--bad)"' : ''}>${B.money(v, 0)}</b><div class="bar"><i style="width:${Math.round(v / top * 100)}%${hot ? ';background:var(--bad)' : ''}"></i></div></div>`; }).join('') || '<p class="muted">Nothing spent this month.</p>'}</div>
  <div><h3>By division</h3>${DIVS.map(d => { const v = month.filter(e => e.division === d).reduce((s, e) => s + B.n(e.amount), 0); return `<div class="cat-row"><span>${d}</span><b>${B.money(v, 0)}</b><div class="bar"><i style="width:${total ? Math.round(v / total * 100) : 0}%"></i></div></div>`; }).join('')}</div></div></div>
  <div class="card"><div class="tools"><div class="chips">${[['all', 'All'], ['company', 'Company expenses'], ['job', 'Job costs'], ['norc', 'No receipt'], ['mine', 'Added by me']].map(([k, l]) => `<button class="chip ${k === xf ? 'on' : ''}" data-xf="${k}">${l}</button>`).join('')}</div>${U.searchBox('xq', '', 'Search expenses')}</div>${U.table([{ l: 'Date', v: e => B.d(e.date) }, { l: 'Paid to', v: e => `<b>${E(e.payee)}</b>${e.repeat ? ' ' + U.pill('Monthly', '') : ''}<span class="sub">${E(e.cat)} · ${E(e.division)}${e.items?.length ? ' · ' + E(e.items.map(i => i.desc).filter(Boolean).slice(0, 3).join(', ')) + (e.items.length > 3 ? ` +${e.items.length - 3} more` : '') : ''}${e.note ? ' · ' + E(e.note) : ''}</span>` }, { l: 'Type', v: e => isJob(e) ? `${U.pill('Job cost', 'warn')}${e.tobuy ? ' ' + U.pill(B.n(e.paidAmt) ? 'Part bought' : 'Approved to buy', '') : ''}<span class="sub">${E(jobOf(e))}</span>` : U.pill('Company', 'ok') }, { l: 'Receipt', v: e => `${e.rphoto ? U.thumb(e.rphoto, 'Receipt', 'rc') : ''}${e.receipt ? E(e.receipt) : e.rphoto ? 'Photo' : e.files?.length ? 'Files' : e.tobuy ? '<span class="muted">Not bought yet</span>' : U.pill('Missing', 'warn')}${e.files?.length ? `<span class="sub">${e.files.length} ${e.files.length === 1 ? 'file' : 'files'}</span>` : ''}` }, { l: 'Amount', r: 1, v: e => `<b>${B.money(e.amount)}</b>` }], list, 'Nothing here this month.')}</div></div>`;
  U.$$('[data-m]', root).forEach(b => (b.onclick = () => { xm = b.dataset.m; again(); }));
  U.$$('[data-xf]', root).forEach(b => (b.onclick = () => { xf = b.dataset.xf; again(); }));
  U.bindSearch(root, 'xq', v => U.filterRows(root, v));
  U.rowClicks(root, id => { const e = B.get('expenses', id), jc = e.jc && B.jobcost.canSee() && B.get('jobcosts', e.jc); jc ? B.jobcost.open(jc.id, again) : B.expenseSheet(e, again); });
  U.$$('.rec', root).forEach(b => (b.onclick = () => { const e = B.get('expenses', b.dataset.id); B.expenseSheet({ payee: e.payee, cat: e.cat, kind: e.kind || 'company', division: e.division, method: e.method, amount: e.amount, repeat: true, vatIn: e.vatIn }, again); }));
  U.$('.add', root).onclick = () => B.expenseSheet({}, again);
  U.$('.bud', root)?.addEventListener('click', () => budgetSheet(again));
  U.$('.csv', root).onclick = () => {
    const rows = [['Date', 'Paid to', 'What for', 'Type', 'For', 'Division', 'Paid from', 'Receipt', 'VAT included', 'Amount (K)', 'Note'], ...month.map(e => [e.date, e.payee, e.cat, isJob(e) ? 'Job cost' : 'Company expense', jobOf(e), e.division, e.method, e.receipt || (e.rphoto ? 'Photo' : ''), e.vatIn ? 'Yes' : 'No', B.n(e.amount).toFixed(2), [e.note, (e.items || []).map(i => `${i.qty} x ${i.desc} @ ${B.n(i.price).toFixed(2)}`).join('; ')].filter(Boolean).join(' | ')])];
    B.saveFile(`Bandachi expenses ${xm}.csv`, new Blob(['\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv' }));
  };
  if (arg === 'new') B.expenseSheet({}, again);
};

// business expenses of a month (payroll payments are counted with payroll); shown beside profit, not taken off it
const expOf = (m, div) => B.round(B.D.expenses.filter(e => B.month(e.date) === m && !e.payroll && !isJob(e) && (!div || e.division === div)).reduce((s, e) => s + B.n(e.amount), 0));
// what the work itself cost: trip running costs, goods received from suppliers and payroll. Profit is sales less these.
const costOf = (m, div) => {
  const trips = !div || div === 'Logistics' ? B.D.trips.filter(t => B.month(t.depart) === m).reduce((s, t) => s + C.tripCost(t), 0) : 0;
  const goods = !div || div === 'Supply' ? B.D.pos.filter(p => p.status === 'Received' && B.month(p.received || p.date) === m && !B.jobcost.covers(p.order)).reduce((s, p) => s + (p.lines || []).reduce((t, l) => t + B.n(l.qty) * B.n(l.cost), 0) + B.n(p.freight) + B.n(p.duty) + B.n(p.clearing), 0) : 0;
  const pay = !div || div === 'Admin' ? B.D.payroll.filter(r => r.month === m).reduce((s, r) => s + r.lines.reduce((t, l) => t + B.n(l.cost), 0), 0) : 0;
  const jobs = B.D.expenses.filter(e => isJob(e) && !e.payroll && B.month(e.date) === m && (!div || e.division === div)).reduce((s, e) => s + B.n(e.amount), 0);
  return B.round(trips + goods + pay + jobs);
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
      + `<p class="muted" style="font-size:12.5px">Profit is sales less the cost of the work: trip fuel, allowances and tolls, goods received from suppliers, expenses marked as a job cost, and payroll with the company's contributions. Business expenses are listed beside it and are not taken off the profit. Sales exclude VAT.</p>`;
  }
  if (rt === 'owed') {
    const age = {}; B.D.invoices.filter(i => !i.void && C.balance(i) > 0.005).forEach(i => { const late = -B.daysTo(i.due), a = (age[i.client] = age[i.client] || [0, 0, 0, 0]); a[late <= 0 ? 0 : late <= 30 ? 1 : late <= 60 ? 2 : 3] += C.balance(i); });
    body = U.table([{ l: 'Client', v: r => `<b>${E(B.name('clients', r.id))}</b>` }, { l: 'Not due yet', r: 1, v: r => B.money(r.a[0], 0) }, { l: '1 to 30 days late', r: 1, v: r => B.money(r.a[1], 0) }, { l: '31 to 60', r: 1, v: r => B.money(r.a[2], 0) }, { l: 'Over 60', r: 1, v: r => r.a[3] ? `<b class="neg">${B.money(r.a[3], 0)}</b>` : B.money(0, 0) }], Object.entries(age).map(([id, a]) => ({ id, a })).sort((x, y) => (y.a[3] + y.a[2]) - (x.a[3] + x.a[2])), 'Nobody owes Bandachi anything.');
  }
  if (rt === 'vat') {
    const rows = months.map(m => { const iv = B.D.invoices.filter(i => !i.void && (i.vat || i.vatIncl) && B.month(i.date) === m); return { id: m, m, n: iv.length, sales: iv.reduce((s, i) => s + C.totals(i).sub, 0), vat: iv.reduce((s, i) => s + C.totals(i).vat, 0) }; });
    body = U.table([{ l: 'Month', v: r => `<b>${B.monthName(r.m)}</b>` }, { l: 'VAT invoices', r: 1, v: r => String(r.n) }, { l: 'Sales before VAT', r: 1, v: r => B.money(r.sales, 0) }, { l: `VAT charged (${B.D.settings.vatRate}%)`, r: 1, v: r => `<b>${B.money(r.vat)}</b>` }], rows) + `<p class="muted" style="font-size:12.5px">This is VAT on Bandachi's sales. VAT paid on purchases can be claimed back, so the return to ZRA may be lower. ZRA expects the return and payment by the 18th of the next month.</p>`;
  }
  root.innerHTML = U.band({ title: 'Reports', sub: 'Profit by month and division, who owes Bandachi and for how long, and VAT for the ZRA return.', figs: [{ l: 'Sales this month', v: B.kshort(C.revenue(months.at(-1))) }, { l: 'Profit this month', v: B.kshort(C.revenue(months.at(-1)) - costOf(months.at(-1))) }, { l: 'Business expenses this month', v: B.kshort(expOf(months.at(-1))) }, { l: 'Owed to Bandachi', v: B.kshort(C.owed()), hot: true }] })
    + `<div class="content"><div class="card"><div class="tools">${U.tabs([['profit', 'Profit'], ['owed', 'Money owed to us'], ['vat', 'VAT']], rt)}</div>${body}</div></div>`;
  U.bindTabs(root, k => { rt = k; again(); });
};

})();