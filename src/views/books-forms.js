/* views/books-forms */
(()=>{
/* Forms for the books: journals (with approval), credit notes, debit notes, fixed assets, paying a supplier, the chart of accounts and closing a period */
const U = B.ui, E = B.esc, BK = B.books;
const accOpts = () => [['', 'Choose an account…'], ...BK.accounts().map(a => [a.code, `${a.code} · ${a.name}`])];
const lockMsg = d => `The books are closed up to ${B.d(B.D.settings.booksLock)}. Pick a later date, or reopen the period in Books › Close a period.`;
const guard = (el, date) => { if (!BK.locked(date)) return true; U.toast(lockMsg(date)); U.shake(U.$('[data-k=date]', el) || el); return false; };
const BF = B.booksForms = {};

// a general journal: lines that must balance; it posts only once the admin approves it
BF.journal = (rec, after) => {
  const isNew = !rec?.id, j = rec ? structuredClone(rec) : { date: B.today(), status: 'Draft', lines: [{}, {}] }, admin = B.isAdmin();
  const line = (l = {}) => `<div class="jl"><select class="ja">${accOpts().map(([v, t]) => `<option value="${v}" ${v === l.acc ? 'selected' : ''}>${E(t)}</option>`).join('')}</select><input class="jd" inputmode="decimal" placeholder="Debit" value="${E(l.dr || '')}"><input class="jc" inputmode="decimal" placeholder="Credit" value="${E(l.cr || '')}"><button class="btn icon ghost jx" aria-label="Remove line">${B.ic('x')}</button></div>`;
  const F = [{ k: 'date', l: 'Date', t: 'date', req: true }, { k: 'memo', l: 'What it is for', req: true, wide: true, ph: 'e.g. Opening balances, December accrual for electricity' }, { k: 'reverse', l: 'Reverse it on the 1st of next month (for accruals and prepayments)', t: 'check', wide: true }];
  const sh = U.sheet({ title: isNew ? 'New journal' : `Journal ${j.no}`, wide: true, body: `${U.form(F, j)}<h4 class="fsec" style="margin:20px 0 10px">Lines</h4><div class="jlines">${j.lines.map(line).join('')}</div><button class="btn sm ghost jadd" style="margin-top:8px">${B.ic('plus')}Add a line</button><p class="jsum note" style="margin-top:14px"></p>${j.status === 'Approved' ? `<p class="note">Approved by ${E(B.name('users', j.approvedBy))} on ${B.d(j.approvedAt)}. Approved journals can't be changed; post a new one to correct it.</p>` : ''}`,
    foot: `${!isNew && j.status !== 'Approved' ? `<button class="btn ghost danger jdel">${B.ic('trash')}Delete</button>` : ''}<span class="sp"></span>${j.status === 'Approved' ? '<button class="btn cancel">Close</button>' : `<button class="btn cancel">Cancel</button><button class="btn sv">Save as draft</button>${admin ? '<button class="btn dark ap">Save and approve</button>' : ''}`}` });
  const el = sh.el, box = U.$('.jlines', el);
  const read = () => U.$$('.jl', el).map(x => ({ acc: U.$('.ja', x).value, dr: B.n(U.$('.jd', x).value), cr: B.n(U.$('.jc', x).value) })).filter(l => l.acc && (l.dr || l.cr));
  const sum = () => { const L = read(), dr = B.round(L.reduce((s, l) => s + l.dr, 0)), cr = B.round(L.reduce((s, l) => s + l.cr, 0)), ok = dr === cr && dr > 0; const p = U.$('.jsum', el); p.className = `jsum note ${ok ? '' : 'warn'}`; p.textContent = `Debits K${B.fmt(dr)} · Credits K${B.fmt(cr)}${ok ? ' · balanced' : dr || cr ? ` · K${B.fmt(Math.abs(dr - cr))} out` : ''}`; return ok; };
  el.addEventListener('input', sum); el.addEventListener('change', sum);
  el.addEventListener('click', e => { const x = e.target.closest('.jx'); if (x) { x.closest('.jl').remove(); sum(); } });
  U.$('.jadd', el)?.addEventListener('click', () => box.insertAdjacentHTML('beforeend', line()));
  if (j.status === 'Approved') U.$$('input,select', el).forEach(i => (i.disabled = true));
  U.$('.cancel', el).onclick = sh.close;
  const save = approve => { const o = U.read(el, F, j); if (!o) return; if (!guard(el, o.date)) return; o.lines = read(); if (!sum()) { U.toast('Debits and credits must be equal'); return U.shake(U.$('.jsum', el)); }
    if (isNew) o.no = 'JNL-' + B.pad(B.next('jnl'), 4); o.by = o.by || B.session; if (approve) { o.status = 'Approved'; o.approvedBy = B.session; o.approvedAt = B.today(); }
    B.put('journals', o); B.log(`Journal ${o.no} ${approve ? 'approved' : 'saved as a draft'}: ${o.memo}`); sh.close(); after(); U.toast(approve ? 'Journal approved and posted' : 'Saved. The admin approves it before it posts.'); };
  U.$('.sv', el)?.addEventListener('click', () => save(false)); U.$('.ap', el)?.addEventListener('click', () => save(true));
  U.$('.jdel', el)?.addEventListener('click', async () => { if (await U.dialog({ title: 'Delete this journal?', ok: 'Delete', danger: true })) { B.del('journals', j.id); B.log(`Journal ${j.no} deleted`); sh.close(); after(); } });
  sum();
};

// credit note: money back to a client against an invoice (sales return or price cut)
BF.cnote = (after, inv) => {
  const F = [{ k: 'invoice', l: 'Against invoice', t: 'sel', req: true, o: () => [['', 'Choose…'], ...B.D.invoices.filter(i => !i.void).map(i => [i.id, `${i.no} · ${B.name('clients', i.client)} · ${B.money(B.calc.totals(i).total)}`])] }, { k: 'date', l: 'Date', t: 'date', req: true, d: B.today() }, { k: 'amount', l: 'Amount, before VAT (K)', t: 'num', req: true }, { k: 'vat', l: `Add VAT back at ${B.D.settings.vatRate}%`, t: 'check' }, { k: 'reason', l: 'Why', req: true, wide: true, ph: 'e.g. 2 bags returned damaged, price agreed lower' }];
  const sh = U.sheet({ title: 'New credit note', wide: true, body: U.form(F, { invoice: inv || '', vat: true }), foot: '<span class="sp"></span><button class="btn cancel">Cancel</button><button class="btn dark sv">Save credit note</button>' });
  U.live(sh, () => { const o = U.peek(sh.el, F, {}), iv = B.get('invoices', o.invoice) || {}; return B.doc('cnote', { ...o, no: 'CN-' + B.pad((B.D.counters.cn || 0) + 1, 4), client: iv.client }); });
  U.$('.cancel', sh.el).onclick = sh.close;
  U.$('.sv', sh.el).onclick = () => { const o = U.read(sh.el, F, {}); if (!o) return; if (!guard(sh.el, o.date)) return; const iv = B.get('invoices', o.invoice);
    const tot = B.round(B.n(o.amount) * (o.vat ? 1 + B.n(B.D.settings.vatRate) / 100 : 1)); if (tot > B.calc.totals(iv).total + 0.005) { U.toast('A credit note can\'t be more than the invoice'); return; }
    o.no = 'CN-' + B.pad(B.next('cn'), 4); o.client = iv.client; B.put('cnotes', o); B.log(`Credit note ${o.no} for ${B.money(tot)} on ${iv.no}`); sh.close(); after(); U.toast(`Credit note ${o.no} saved`); };
};
// debit note: we send goods back to a supplier, or they charged too much
BF.dnote = after => {
  const F = [{ k: 'supplier', l: 'Supplier', t: 'sel', req: true, o: U.refOpts('suppliers') }, { k: 'date', l: 'Date', t: 'date', req: true, d: B.today() }, { k: 'ref', l: 'Their invoice or our order number' }, { k: 'amount', l: 'Amount, before VAT (K)', t: 'num', req: true }, { k: 'vat', l: `Includes VAT at ${B.D.settings.vatRate}%`, t: 'check' }, { k: 'acc', l: 'Comes off', t: 'sel', o: [['1200', 'Stock'], ['5130', 'Truck repairs and parts'], ['5050', 'Project materials'], ['6190', 'Other expenses']] }, { k: 'reason', l: 'Why', req: true, wide: true, ph: 'e.g. 5 drill bits returned, wrong size' }];
  const sh = U.sheet({ title: 'New debit note', wide: true, body: U.form(F, { vat: true }), foot: '<span class="sp"></span><button class="btn cancel">Cancel</button><button class="btn dark sv">Save debit note</button>' });
  U.live(sh, () => B.doc('dnote', { ...U.peek(sh.el, F, {}), no: 'DN-' + B.pad((B.D.counters.dbn || 0) + 1, 4) }));
  U.$('.cancel', sh.el).onclick = sh.close;
  U.$('.sv', sh.el).onclick = () => { const o = U.read(sh.el, F, {}); if (!o) return; if (!guard(sh.el, o.date)) return; o.no = 'DN-' + B.pad(B.next('dbn'), 4); B.put('dnotes', o); B.log(`Debit note ${o.no} to ${B.name('suppliers', o.supplier)}`); sh.close(); after(); U.toast(`Debit note ${o.no} saved`); };
};
// fixed asset register
BF.asset = (rec, after) => {
  const F = [{ k: 'photo', l: 'Photo', t: 'photo', wide: true }, { k: 'name', l: 'Asset', req: true, wide: true, ph: 'e.g. Scania R460 BCK 4417 ZM' }, { k: 'tag', l: 'Asset number or plate' }, { k: 'kind', l: 'Kind', t: 'sel', o: ['Vehicle', 'Trailer', 'Plant and machinery', 'Computer equipment', 'Furniture and fittings', 'Buildings', 'Other'] },
    { k: 'date', l: 'Bought on', t: 'date', req: true }, { k: 'cost', l: 'Cost (K)', t: 'num', req: true }, { k: 'funded', l: 'Paid for with', t: 'sel', o: ['Bank', 'Cash', 'Loan', 'On credit', 'Owners put it in', 'Already owned'] },
    { k: 'life', l: 'Useful life (years)', t: 'num', d: 5 }, { k: 'residual', l: 'Worth at the end (K)', t: 'num', d: 0 }, { k: 'where', l: 'Where it is kept' },
    { t: 'h', l: 'If it was sold or scrapped' }, { k: 'sold', l: 'Sold on', t: 'date' }, { k: 'soldFor', l: 'Sold for (K)', t: 'num' }];
  U.edit({ title: rec?.id ? rec.name : 'New fixed asset', fields: F, rec: rec || { date: B.today(), funded: 'Bank', life: 5 }, coll: 'assets', wide: true, onSave: o => { if (o) B.log(`Fixed asset ${o.name} saved`); after(); } });
};
// pay a supplier what we owe: posts straight away as an approved journal against creditors
BF.paySupplier = after => {
  const F = [{ k: 'supplier', l: 'Supplier', t: 'sel', req: true, o: U.refOpts('suppliers') }, { k: 'date', l: 'Date', t: 'date', req: true, d: B.today() }, { k: 'amount', l: 'Amount paid (K)', t: 'num', req: true }, { k: 'from', l: 'Paid from', t: 'sel', o: [['1010', 'Bank'], ['1000', 'Cash'], ['1020', 'Mobile money']] }, { k: 'ref', l: 'Bank reference' }];
  const sh = U.sheet({ title: 'Pay a supplier', body: U.form(F, { from: '1010' }), foot: '<span class="sp"></span><button class="btn cancel">Cancel</button><button class="btn dark sv">Post the payment</button>' });
  U.$('.cancel', sh.el).onclick = sh.close;
  U.$('.sv', sh.el).onclick = () => { const o = U.read(sh.el, F, {}); if (!o) return; if (!guard(sh.el, o.date)) return;
    const j = { no: 'JNL-' + B.pad(B.next('jnl'), 4), date: o.date, memo: `Paid ${B.name('suppliers', o.supplier)}${o.ref ? ' · ' + o.ref : ''}`, supplier: o.supplier, lines: [{ acc: '2000', dr: o.amount }, { acc: o.from, cr: o.amount }], status: 'Approved', by: B.session, approvedBy: B.session, approvedAt: B.today() };
    B.put('journals', j); B.log(`Supplier payment ${B.money(o.amount)} to ${B.name('suppliers', o.supplier)}`); sh.close(); after(); U.toast('Payment posted'); };
};
// chart of accounts: rename or add accounts
BF.account = (a, after) => {
  const F = [{ k: 'code', l: 'Code', req: true, ph: 'e.g. 6170' }, { k: 'name', l: 'Name', req: true, wide: true }, { k: 'type', l: 'Kind', t: 'sel', o: Object.entries(BK.TYPES).map(([k, v]) => [k, v]) }];
  const sh = U.sheet({ title: a ? `${a.code} · ${a.name}` : 'New account', body: U.form(F, a || { type: 'expense' }), foot: '<span class="sp"></span><button class="btn cancel">Cancel</button><button class="btn dark sv">Save account</button>' });
  if (a) U.$('#f_code', sh.el).disabled = true;
  U.$('.cancel', sh.el).onclick = sh.close;
  U.$('.sv', sh.el).onclick = () => { const o = U.read(sh.el, F, { ...(a || {}) }); if (!o) return; if (!/^\d{4}$/.test(o.code)) { U.toast('Use a 4-digit code'); return; }
    const s = B.D.settings; s.coa = (s.coa || []).filter(x => x.code !== o.code).concat([{ code: o.code, name: o.name, type: o.type }]); B.save(); B.log(`Account ${o.code} ${o.name} saved`); sh.close(); after(); };
};
// close a period: nothing dated on or before it can be added to the books afterwards
BF.close = async after => {
  const s = B.D.settings, cur = s.booksLock, lastMonthEnd = B.ymd(new Date(new Date().getFullYear(), new Date().getMonth(), 0));
  const r = await U.dialog({ title: 'Close the books', text: cur ? `Closed up to ${B.d(cur)} now.` : 'Nothing is closed yet.', ok: 'Close up to this date', html: `<div class="form" style="margin-top:10px"><div class="f wide"><label for="bl">Close everything up to and including</label><input id="bl" type="date" value="${lastMonthEnd}"><span class="hint">Journals, credit and debit notes and assets on or before this date can't be added afterwards. Leave empty to reopen everything.</span></div></div>` });
  if (!r) return; s.booksLock = r.bl || ''; B.save(); B.log(r.bl ? `Books closed up to ${B.d(r.bl)}` : 'Books reopened'); after(); U.toast(r.bl ? `Closed up to ${B.d(r.bl)}` : 'Books reopened');
};
})();
