/* core/checks */
(()=>{
/* Automatic checks: bookkeeping mistakes and things that need attention.
   Each finding: { k:'bad'|'warn', area, t:title, s:detail, go:'#route', id } */
B.checks = () => {
  const D = B.D, C = B.calc, out = [], add = (k, area, t, s, go, id) => out.push({ k, area, t, s, go, id });

  // invoices and payments
  const nos = {};
  D.invoices.forEach(i => { nos[i.no] = (nos[i.no] || 0) + 1; });
  Object.entries(nos).filter(([, c]) => c > 1).forEach(([no, c]) => add('bad', 'Books', `Invoice number ${no} is used ${c} times`, 'Each invoice needs its own number. Change or cancel the copy.', '#invoices'));
  D.invoices.filter(i => !i.void).forEach(i => {
    const bal = C.balance(i), tot = C.totals(i).total;
    if (bal < -0.5) add('bad', 'Books', `${i.no} is overpaid by ${B.money(-bal)}`, `${B.name('clients', i.client)} paid more than the invoice total. Refund it or keep it as credit.`, '#invoices', i.id);
    if (!i.lines?.length || tot <= 0) add('bad', 'Books', `${i.no} has no amount`, 'An invoice with no lines or a zero total.', '#invoices', i.id);
    if (!i.vat && D.settings.vatDefault) add('warn', 'Tax', `${i.no} has no VAT`, `VAT at ${D.settings.vatRate}% is off on this invoice. Check that this is right.`, '#invoices', i.id);
    if (B.date(i.due) < B.date(i.date)) add('bad', 'Books', `${i.no} is due before it was issued`, 'The due date is earlier than the invoice date.', '#invoices', i.id);
  });
  const seen = {};
  [...D.payments].sort((a, b) => a.date.localeCompare(b.date)).forEach(p => {
    const key = p.invoice + '|' + B.round(p.amount);
    const prev = seen[key];
    if (prev && Math.abs(B.daysTo(p.date) - B.daysTo(prev.date)) <= 3) add('bad', 'Books', `Possible double payment on ${B.get('invoices', p.invoice)?.no || 'an invoice'}`, `${B.money(p.amount)} was recorded twice within 3 days (${p.no} and ${prev.no}).`, '#invoices', p.invoice);
    seen[key] = p;
    if (!B.get('invoices', p.invoice)) add('bad', 'Books', `Receipt ${p.no} is not linked to an invoice`, 'Link it to the invoice it pays.', '#invoices');
    if (p.method !== 'Cash' && !p.ref) add('warn', 'Books', `Receipt ${p.no} has no bank reference`, 'Add the bank or mobile money reference so the payment can be traced.', '#invoices', p.invoice);
  });

  // expenses
  const byCat = {};
  D.expenses.forEach(e => (byCat[e.cat] = byCat[e.cat] || []).push(B.n(e.amount)));
  D.expenses.forEach(e => {
    if (!e.receipt && !e.rphoto && !e.tobuy && !(e.jc && e.files?.length)) add('warn', 'Expenses', `No receipt for ${B.money(e.amount)} · ${e.cat}`, `${e.payee || 'Unknown payee'}, ${B.d(e.date)}. Attach or note the receipt number.`, '#expenses', e.id);
    const list = byCat[e.cat], avg = list.reduce((s, v) => s + v, 0) / list.length;
    if (!e.jc && list.length >= 4 && B.n(e.amount) > avg * 2.5) add('warn', 'Expenses', `Unusually large ${e.cat.toLowerCase()} expense`, `${B.money(e.amount)} on ${B.d(e.date)}, about ${Math.round(B.n(e.amount) / avg)} times the usual amount.`, '#expenses', e.id);
    if (!B.n(e.amount)) add('bad', 'Expenses', 'Expense with no amount', `${e.cat}, ${B.d(e.date)}.`, '#expenses', e.id);
  });
  const dup = {};
  D.expenses.forEach(e => { const k = `${e.date}|${e.payee}|${B.round(e.amount)}`; if (dup[k]) add('bad', 'Expenses', `Same expense entered twice?`, `${B.money(e.amount)} to ${e.payee || 'unknown'} on ${B.d(e.date)} appears twice.`, '#expenses', e.id); dup[k] = 1; });

  // trips
  D.trips.forEach(t => {
    if (['Delivered', 'POD received'].includes(t.status) && B.daysTo(t.ret) < -3) add('warn', 'Logistics', `Trip ${t.no} is not invoiced`, `Delivered to ${t.to} ${-B.daysTo(t.ret)} days ago. Invoice ${B.name('clients', t.client)}.`, '#trips', t.id);
    if (t.status === 'Delivered' && !t.pod) add('warn', 'Logistics', `No proof of delivery for ${t.no}`, 'Get the signed delivery note before invoicing.', '#trips', t.id);
    if (B.n(t.rate) && C.tripProfit(t) < 0) add('bad', 'Logistics', `Trip ${t.no} loses money`, B.sees('money') ? `Costs are ${B.money(C.tripCost(t))} against a price of ${B.money(C.freightK(t))}.` : 'Its costs are higher than its price.', '#trips', t.id);
  });
  // fuel use far above the truck's normal
  D.trucks.forEach(tr => {
    const tt = D.trips.filter(t => t.truck === tr.id && t.km && t.fuelL);
    if (tt.length < 4) return;
    const rate = t => t.fuelL / (t.km * 2) * 100, avg = tt.reduce((s, t) => s + rate(t), 0) / tt.length;
    tt.forEach(t => { if (rate(t) > avg * 1.3) add('warn', 'Fuel', `High fuel use on ${t.no}`, `${tr.reg} used ${rate(t).toFixed(0)} L per 100 km against its usual ${avg.toFixed(0)}. Check for leaks or siphoning.`, '#trips', t.id); });
  });

  D.enquiries.filter(e => e.status === 'New' && B.daysTo(e.date) < -1 && B.can('enquiries')).forEach(e => add('warn', 'Sales', `Enquiry from ${e.name} has no quotation yet`, `It came in on ${B.d(e.date)}. Quick replies win more work.`, '#enquiries'));
  D.jobs.filter(j => j.due && j.status !== 'Accepted' && j.status !== 'Done' && B.daysTo(j.due) < 0 && (B.isAdmin() || j.to === B.session)).forEach(j => add('warn', 'Tasks', `Task overdue: ${j.title}`, `Due ${B.d(j.due)}, given to ${B.name('users', j.to)}.`, '#tasks/' + j.id));
  // stock, purchasing, quotes, payroll
  D.products.forEach(p => { if (B.n(p.stock) < 0) add('bad', 'Stock', `${p.name} shows negative stock`, 'More was sold than was in the store. Count it and correct.', '#stock', p.id); });
  D.pos.filter(p => p.status === 'Ordered' && B.daysTo(p.date) < -(B.get('suppliers', p.supplier)?.lead || 21) - 7).forEach(p => add('warn', 'Stock', `${p.no} is late`, `Ordered ${B.d(p.date)} from ${B.name('suppliers', p.supplier)}. Chase the supplier.`, '#stock', p.id));
  D.quotes.filter(q => q.status === 'Sent' && B.daysTo(q.valid) < 0).forEach(q => add('warn', 'Sales', `Quotation ${q.no} has expired`, `No answer from ${B.name('clients', q.client)}. Follow up or mark it declined.`, '#quotes', q.id));
  D.quotes.filter(q => q.status === 'Sent' && B.daysTo(q.date) <= -7 && B.daysTo(q.valid) >= 0).forEach(q => add('warn', 'Sales', `Follow up quotation ${q.no}`, `Sent to ${B.name('clients', q.client)} ${-B.daysTo(q.date)} days ago with no answer.`, '#quotes', q.id));
  const lastMonth = C.months(2)[0];
  if (B.sees('payroll') && !D.payroll.some(p => p.month === lastMonth)) add('warn', 'Payroll', `Payroll for ${B.monthName(lastMonth)} was not run`, 'Run it so PAYE and NAPSA are paid on time.', '#payroll');
  B.sees('payroll') && D.payroll.forEach(r => B.calc.dues(r).bodies.filter(b => !b.yearly && !(r.paid || {})[b.key] && B.daysTo(b.due) < 0).forEach(b => add('bad', 'Payroll', `${b.who} for ${B.monthName(r.month)} is overdue`, `${B.money(b.amount)} was due on ${B.d(b.due)}. Late payment attracts penalties.`, '#payroll')));
  D.staff.filter(s => !s.accNo).length && B.sees('payroll') && add('warn', 'Payroll', `${D.staff.filter(s => !s.accNo).length} staff have no bank account`, 'Add their bank details before the next pay run.', '#people');
  D.tenders.filter(t => ['Found', 'Preparing'].includes(t.status)).forEach(t => {
    const missing = (t.need || []).filter(n => { const d = D.docs.find(x => x.name === n); return !d || C.expiry(d.expires)[1] === 'bad' && B.daysTo(d.expires) < B.daysTo(t.closing); });
    if (missing.length) add('bad', 'Tenders', `${t.ref}: ${missing.length} paper${missing.length > 1 ? 's' : ''} won't be valid at closing`, missing.join(', '), '#tenders', t.id);
  });
  return out.sort((a, b) => (a.k === b.k ? 0 : a.k === 'bad' ? -1 : 1));
};

})();