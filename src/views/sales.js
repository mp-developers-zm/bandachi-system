/* views/sales */
(()=>{
/* Quotations, invoices and receipts: lists and the document viewer */
const U = B.ui, E = B.esc, C = B.calc;
let qf = 'All', qs = '', itab = 'invoices', is = '';

const waText = (kind, r) => {
  const c = B.get('clients', kind === 'receipt' ? B.get('invoices', r.invoice)?.client : r.client) || {}, s = B.D.settings;
  if (kind === 'quote') return `Good day ${c.contact || ''},\n\nPlease find our quotation ${r.no} for ${r.label || 'your request'}${r.from ? `, ${r.from} to ${r.to}` : ''}: ${B.money(C.totals(r).total)}${r.vat ? ' including VAT' : ''}. It is valid until ${B.d(r.valid)}.\n\nThank you for considering Bandachi Enterprises.`;
  if (kind === 'invoice') return `Good day ${c.contact || ''},\n\nPlease find invoice ${r.no} for ${B.money(C.totals(r).total)}, due on ${B.d(r.due)}.\nBank: ${s.bank}, ${s.accName}, account ${s.accNo}. Please use ${r.no} as the reference.\n\nThank you.`;
  return `Good day ${c.contact || ''},\n\nThank you. We received ${B.money(r.amount)} on ${B.d(r.date)}. Receipt ${r.no}.\n\nBandachi Enterprises`;
};

// document viewer with its actions
B.openDoc = (kind, id, after = () => {}) => {
  const coll = { quote: 'quotes', invoice: 'invoices', receipt: 'payments' }[kind], r = B.get(coll, id); if (!r) return;
  const acts = [];
  if (kind === 'quote') {
    acts.push({ label: 'Edit', icon: 'edit', fn: () => { sh.close(); B.editDoc('quote', r, after); } });
    if (B.can('quotes')) acts.push({ label: 'Edit terms', icon: 'edit', fn: () => { sh.close(); B.editTerms(r, after); } });
    if (r.status !== 'Invoiced') acts.push({ label: 'Turn into invoice', icon: 'invoice', fn: () => { sh.close(); B.quoteToInvoice(r, after); } });
    ['Sent', 'Accepted', 'Declined'].filter(s => s !== r.status && r.status !== 'Invoiced').forEach(s => acts.push({ label: `Mark ${s.toLowerCase()}`, icon: s === 'Declined' ? 'x' : 'check', fn: () => { r.status = s; B.save(); B.log(`Quotation ${r.no} marked ${s.toLowerCase()}`); sh.close(); after(); U.toast(`Marked ${s.toLowerCase()}`); } }));
    if (B.orders && B.isAdmin() && r.status !== 'Invoiced') acts.push({ label: 'Make an order from this', icon: 'cart', fn: () => { sh.close(); B.orders.fromQuote(r, after); } });
    acts.push({ label: 'Copy as a new quotation', icon: 'copy', fn: () => { sh.close(); const n = structuredClone(r); delete n.id; n.status = 'Draft'; n.date = B.today(); n.valid = B.addDays(B.today(), B.D.settings.quoteDays); B.editDoc('quote', n, after); } });
  }
  if (kind === 'invoice') {
    if (!r.void && C.balance(r) > 0.005) acts.push({ label: 'Record a payment', icon: 'cash', fn: () => { sh.close(); B.payment(r, after); } });
    acts.push({ label: 'Edit', icon: 'edit', fn: () => { sh.close(); B.editDoc('invoice', r, after); } });
    B.D.payments.filter(p => p.invoice === r.id).forEach(p => acts.push({ label: `Receipt ${p.no}`, icon: 'receipt', fn: () => { sh.close(); B.openDoc('receipt', p.id, after); } }));
    if (!r.void && !C.paid(r)) acts.push({ label: 'Cancel this invoice', icon: 'x', fn: async () => { if (await U.dialog({ title: `Cancel ${r.no}?`, text: 'It stays in the records marked as cancelled, so the numbers have no gaps.', ok: 'Cancel invoice', cancel: 'Keep it', danger: true })) { r.void = true; B.save(); B.log(`Invoice ${r.no} cancelled`); sh.close(); after(); } } });
  }
  if (kind === 'receipt') acts.push({ label: 'Open the invoice', icon: 'invoice', fn: () => { sh.close(); B.openDoc('invoice', r.invoice, after); } });
  const html = B.doc(kind, r);
  const sh = U.sheet({ title: `${{ quote: 'Quotation', invoice: 'Invoice', receipt: 'Receipt' }[kind]} ${r.no}`, wide: true, body: B.docView(html),
    foot: `<button class="btn ghost more-b">${B.ic('dots')}More</button><span class="sp"></span><button class="btn wa">${B.ic('whats')}Copy message</button><button class="btn pr">${B.ic('print')}Print</button><button class="btn dlw">${B.ic('doc')}Download Word</button><button class="btn dark dlp">${B.ic('down')}Download PDF</button>` });
  const fit = () => B.fitDoc(U.$('.docwrap', sh.el)); requestAnimationFrame(fit); addEventListener('resize', fit, { once: true });
  // tap the terms on the quotation to change them (the Edit mark is on screen only, never printed)
  if (kind === 'quote' && B.can('quotes')) { sh.el.classList.add('terms-ed'); sh.el.addEventListener('click', e => { if (e.target.closest('.doc .terms')) { sh.close(); B.editTerms(r, after); } }); }
  U.$('.pr', sh.el).onclick = () => B.print(html);
  U.$('.dlp', sh.el).onclick = () => B.pdf(html, B.pdfName(r.no, B.name('clients', kind === 'receipt' ? B.get('invoices', r.invoice)?.client : r.client)));
  U.$('.dlw', sh.el).onclick = () => B.docx(html, B.pdfName(r.no, B.name('clients', kind === 'receipt' ? B.get('invoices', r.invoice)?.client : r.client)));
  U.$('.wa', sh.el).onclick = () => U.copy(waText(kind, r), 'Message copied. Paste it into WhatsApp or an email.');
  U.$('.more-b', sh.el).onclick = e => U.menu(e.currentTarget, acts);
};

B.views.quotes = (root, arg) => {
  if (arg === 'new' || arg?.startsWith('new?')) { B.views.quotes(root); const cl = new URLSearchParams(arg.split('?')[1] || '').get('client'); B.editDoc('quote', cl ? { client: cl } : null, () => B.views.quotes(root)); return; }
  if (arg === 'freight') { B.views.quotes(root); B.freightCalc(() => B.views.quotes(root)); return; }
  const all = B.D.quotes, list = all.filter(x => qf === 'All' || x.status === qf);
  const open = all.filter(x => ['Draft', 'Sent'].includes(x.status)), decided = all.filter(x => ['Accepted', 'Declined', 'Invoiced'].includes(x.status));
  const won = decided.filter(x => x.status !== 'Declined').length;
  root.innerHTML = U.band({ title: 'Quotations', sub: 'Price offers in the Bandachi design. Turn an accepted one into an invoice with one tap.', acts: `<button class="btn white add">${B.ic('plus')}New quotation</button><button class="btn light calc">${B.ic('calc')}Trip price</button>`, figs: [{ l: 'Waiting for an answer', v: B.kshort(open.reduce((s, x) => s + C.totals(x).total, 0)), s: `${open.length} quotations` }, { l: 'Won', v: decided.length ? Math.round(won / decided.length * 100) + '%' : '—', s: 'of decided quotations' }] }) + `
  <div class="content"><div class="card"><div class="tools"><div class="chips">${['All', 'Draft', 'Sent', 'Accepted', 'Declined', 'Invoiced'].map(s => `<button class="chip ${s === qf ? 'on' : ''}" data-f="${s}">${s}</button>`).join('')}</div>${U.searchBox('qs', qs, 'Search quotations')}</div>
  ${U.table([{ l: 'No.', v: x => `<b>${E(x.no)}</b>` }, { l: 'Client', v: x => `${E(B.name('clients', x.client))}<span class="sub">${E(x.from ? `${x.from} to ${x.to}` : x.label || '')}</span>` }, { l: 'Date', v: x => B.d(x.date) }, { l: 'Total', r: 1, v: x => B.money(C.totals(x).total) }, { l: 'Status', v: x => U.pill(x.status, C.quoteStatus(x)) }], list, 'No quotations here.')}</div></div>`;
  U.$$('[data-f]', root).forEach(b => (b.onclick = () => { qf = b.dataset.f; B.views.quotes(root); }));
  U.bindSearch(root, 'qs', v => { qs = v; U.filterRows(root, v); }); U.filterRows(root, qs);
  U.rowClicks(root, id => B.openDoc('quote', id, () => B.views.quotes(root)));
  U.$('.add', root).onclick = () => B.editDoc('quote', null, () => B.views.quotes(root));
  U.$('.calc', root).onclick = () => B.freightCalc(() => B.views.quotes(root));
  if (arg && B.get('quotes', arg)) B.openDoc('quote', arg, () => B.views.quotes(root));
};

B.views.invoices = (root, arg) => {
  itab = arg === 'receipts' ? 'receipts' : 'invoices';
  if (arg === 'new') { B.views.invoices(root); B.editDoc('invoice', null, () => B.views.invoices(root)); return; }
  if (arg && B.get('invoices', arg)) { itab = 'invoices'; B.invSplit.st = { f: 'all', sel: arg }; }
  const inv = B.D.invoices, m = B.month(B.today());
  const overdue = inv.filter(i => C.invStatus(i)[1] === 'bad');
  const again = () => B.views.invoices(root, itab === 'receipts' ? 'receipts' : undefined);
  const table = itab === 'invoices'
    ? U.table([{ l: 'No.', v: i => `<b>${E(i.no)}</b>` }, { l: 'Client', v: i => `${E(B.name('clients', i.client))}<span class="sub">${E(i.title || '')}</span>` }, { l: 'Due', v: i => B.d(i.due) }, { l: 'Total', r: 1, v: i => B.money(C.totals(i).total) }, { l: 'Status', v: i => U.pill(...C.invStatus(i)) }], inv, 'No invoices yet.')
    : U.table([{ l: 'Receipt', v: p => `<b>${E(p.no)}</b>` }, { l: 'From', v: p => `${E(B.name('clients', B.get('invoices', p.invoice)?.client))}<span class="sub">For ${E(B.get('invoices', p.invoice)?.no || '—')}</span>` }, { l: 'Date', v: p => B.d(p.date) }, { l: 'How', v: p => E(p.method) }, { l: 'Amount', r: 1, v: p => `<b>${B.money(p.amount)}</b>` }], [...B.D.payments].sort((a, b) => b.date.localeCompare(a.date)), 'No payments yet.');
  root.innerHTML = U.band({ title: 'Invoices and receipts', sub: `Every invoice carries VAT at ${B.D.settings.vatRate}% unless you switch it off. Record a payment and the receipt is made for you.`, acts: `<button class="btn white rct">${B.ic('receipt')}New receipt</button><button class="btn white add">${B.ic('plus')}New invoice</button>`,
    figs: [{ l: 'Owed to us', v: B.kshort(C.owed()) }, { l: 'Overdue', v: B.kshort(overdue.reduce((s, i) => s + C.balance(i), 0)), s: `${overdue.length} invoices`, hot: overdue.length > 0 }, { l: 'Received this month', v: B.kshort(C.cashIn(m)) }] }) + `
  <div class="content"><div class="tools bare">${U.tabs([['invoices', 'Invoices'], ['receipts', 'Receipts']], itab)}${U.searchBox('is', is, 'Search')}</div>${itab === 'invoices' ? '<div class="isplit"></div>' : `<div class="card">${table}</div>`}</div>`;
  if (itab === 'invoices') B.invSplit(root, again, is);
  U.bindTabs(root, t => { location.hash = t === 'receipts' ? '#receipts' : '#invoices'; });
  U.bindSearch(root, 'is', v => { is = v; U.filterRows(root, v); }); U.filterRows(root, is);
  U.rowClicks(root, id => B.openDoc('receipt', id, again));
  U.$('.add', root).onclick = () => B.editDoc('invoice', null, again);
  U.$('.rct', root).onclick = () => B.newReceipt(again);
  if (arg === 'newreceipt') B.newReceipt(again);
  if (arg && B.get('invoices', arg)) B.openDoc('invoice', arg, again);
};
B.views.receipts = root => B.views.invoices(root, 'receipts');

// a receipt is made by recording money received against an invoice: pick the invoice first
B.newReceipt = (after = () => {}) => {
  const open = B.D.invoices.filter(i => !i.void && C.balance(i) > 0.005).sort((a, b) => String(a.due).localeCompare(String(b.due)));
  if (!open.length) { U.dialog({ title: 'Every invoice is paid', text: 'A receipt comes from money received on an invoice. Make the invoice first, then record the payment on it.', cancel: '', ok: 'OK' }); return; }
  const sh = U.sheet({ title: 'New receipt', body: `<p class="muted" style="margin-top:0">Which invoice is the money for? The receipt is made when you record the payment.</p>${U.searchBox('rq', '', 'Search by client or invoice number')}<div class="list" style="margin-top:10px">${open.map(i => `<button class="li pick" data-id="${E(i.id)}"><span class="ic">${B.ic('invoice')}</span><span class="t"><b>${E(i.no)} · ${E(B.name('clients', i.client))}</b><span>${E(i.title || '')} · due ${B.d(i.due)}</span></span><b class="num">${B.money(C.balance(i))}</b></button>`).join('')}</div>`, foot: `<span class="sp"></span><button class="btn cancel">Cancel</button>` });
  U.$('.cancel', sh.el).onclick = sh.close;
  U.bindSearch(sh.el, 'rq', v => { const q = v.toLowerCase(); U.$$('.pick', sh.el).forEach(b => { b.hidden = q && !b.textContent.toLowerCase().includes(q); }); });
  sh.el.addEventListener('click', e => { const b = e.target.closest('.pick'); if (!b) return; const iv = B.get('invoices', b.dataset.id); sh.close(); B.payment(iv, after); });
};

})();