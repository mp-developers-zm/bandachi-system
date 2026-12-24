/* views/sales-edit */
(()=>{
/* Making and changing quotations and invoices, recording payments, and the trip price calculator */
const U = B.ui, E = B.esc, C = B.calc;
const S = () => B.D.settings;

const lineRow = (l = {}) => `<div class="lrow" data-unit="${E(l.unit || '')}" data-product="${E(l.product || '')}"><div class="d"><input class="ld" value="${E(l.desc)}" placeholder="What is it" aria-label="Description"><input class="lx" value="${E(l.detail)}" placeholder="Details (optional)" aria-label="Details" style="margin-top:6px;font-size:13px;min-height:34px"></div>
  <input class="lq" inputmode="decimal" value="${E(l.qty ?? 1)}" aria-label="Quantity"><input class="lp" inputmode="decimal" value="${E(l.price ?? '')}" placeholder="0.00" aria-label="Unit price"><div class="tot num">0.00</div><button class="btn icon ghost lrm" aria-label="Remove line">${B.ic('x')}</button></div>`;

B.lineRow = lineRow;

// the terms box: it opens with the words that will print, and keeps the VAT and fuel lines in step with the rest of the form
const termsField = { k: 'terms', l: 'Terms (one per line)', t: 'area', wide: true, hint: 'Change, add or remove any line. The words before the first full stop print in bold.' };
const termsForm = r => `<div class="tform">${U.form([termsField], { terms: r.terms || B.usualTerms(r) })}<button type="button" class="btn sm ghost tusual">Use the usual terms</button></div>`;
const tidy = t => String(t || '').split('\n').map(x => x.trim()).filter(Boolean).join('\n');
// the usual terms are kept as empty, so they still follow the days and VAT rate in Settings
const termsOf = (el, o) => { const t = tidy(U.$('#f_terms', el).value); return t === tidy(B.usualTerms(o)) ? '' : t; };
const bindTerms = (el, now) => {
  const ta = U.$('#f_terms', el), label = l => l.split('.')[0].trim().toLowerCase();
  let was = B.usualTerms(now());
  const fit = () => { ta.style.height = 'auto'; ta.style.height = Math.max(120, ta.scrollHeight + 4) + 'px'; };
  const sync = () => {
    const is = B.usualTerms(now());
    if (is !== was) {
      const a = was.split('\n'), b = is.split('\n'), gone = a.filter(l => !b.includes(l)), come = b.filter(l => !a.includes(l));
      if (tidy(ta.value) === tidy(was)) ta.value = is;
      else {
        const keep = tidy(ta.value).split('\n').filter(l => l && !gone.some(g => g === l || (label(g) === 'vat' && label(l) === 'vat')));
        ta.value = [...keep, ...come.filter(c => !keep.some(l => label(l) === label(c)))].join('\n');
      }
      was = is;
    }
    fit();
  };
  el.addEventListener('input', sync); el.addEventListener('change', sync);
  U.$('.tusual', el).onclick = () => { ta.value = B.usualTerms(now()); fit(); };
  requestAnimationFrame(fit);
};

// change only the terms of a saved quotation, from the quotation itself
B.editTerms = (r, after = () => {}) => {
  const sh = U.sheet({ title: `Terms on quotation ${r.no}`, wide: true, body: termsForm(r), foot: `<span class="sp"></span><button class="btn cancel">Cancel</button><button class="btn dark save">Save terms</button>` });
  bindTerms(sh.el, () => r);
  U.live(sh, () => B.doc('quote', { ...r, terms: termsOf(sh.el, r) }));
  U.$('.cancel', sh.el).onclick = () => { sh.close(); B.openDoc('quote', r.id, after); };
  U.$('.save', sh.el).onclick = () => {
    const q = B.get('quotes', r.id); if (!q) { sh.close(); U.toast('That quotation is no longer here'); return; }
    const t = termsOf(sh.el, q);
    if (t !== (q.terms || '')) { q.terms = t; B.save(); B.log(`Terms changed on quotation ${q.no}`); U.toast('Terms saved'); }
    sh.close(); after(); B.openDoc('quote', q.id, after);
  };
};
B.editDoc = (kind, rec, after = () => {}) => {
  const isNew = !rec?.id, s = S();
  const r = rec ? structuredClone(rec) : {};
  if (isNew) Object.assign(r, kind === 'quote'
    ? { date: B.today(), valid: B.addDays(B.today(), s.quoteDays), status: 'Draft', vat: s.vatDefault, division: 'Logistics', lines: [{}], ...r }
    : { date: B.today(), due: B.addDays(B.today(), s.payDays), vat: s.vatDefault, division: 'Logistics', lines: [{}], ...r });
  const fields = [
    { t: 'h', l: 'Client and dates' },
    { k: 'no', l: kind === 'quote' ? 'Quotation number' : 'Invoice number', ph: kind === 'quote' ? B.pad((B.D.counters.quote || 0) + 1, 6) : 'INV-' + ((B.D.counters.invoice || 0) + 1), hint: r.id ? 'Change it only if it must match a number already given out.' : 'Leave it to get the next number, or type the number you need.' },
    { k: 'client', l: 'Client', t: 'sel', o: U.refOpts('clients'), req: true },
    { k: 'division', l: 'Part of the business', t: 'sel', o: ['Logistics', 'Supply', 'Projects'] },
    { k: 'date', l: 'Date', t: 'date', req: true },
    kind === 'quote' ? { k: 'valid', l: 'Valid until', t: 'date' } : { k: 'due', l: 'Pay by', t: 'date' },
    { k: 'ref', l: kind === 'quote' ? 'Their enquiry or reference number' : 'Their order (PO) number' }, { k: 'attn', l: 'For the attention of', ph: 'Defaults to the client contact' },
    { t: 'h', l: 'What it is for' },
    kind === 'quote' ? { k: 'label', l: 'What it is for', ph: 'e.g. Refrigerated freight', wide: true } : { k: 'title', l: 'What it is for', ph: 'e.g. Lusaka to Mongu delivery', wide: true },
    kind === 'quote' && { k: 'from', l: 'From (trips only)', ph: 'Loading town' }, kind === 'quote' && { k: 'to', l: 'To (trips only)', ph: 'Delivery town' },
    kind === 'quote' && { k: 'km', l: 'Road distance one way (km, trips only)', t: 'num', wide: true }, kind === 'quote' && { k: 'showKm', l: 'Show the road distance and driving time on the quotation', t: 'check', wide: true },
    kind === 'quote' && { k: 'service', l: 'Truck or service', ph: 'e.g. Refrigerated truck with cooling unit', wide: true }, kind === 'quote' && { k: 'eyebrow', l: 'Small heading above the route', ph: 'e.g. Cold chain delivery' },
    kind === 'quote' && { k: 'cargo', l: 'Cargo or goods', ph: 'e.g. Frozen chicken, 28 t' }, kind === 'quote' && { k: 'delivery', l: 'Loading or delivery date', ph: 'e.g. Within 3 days of order' },
    { t: 'h', l: 'Money and sign-off' },
    { k: 'vat', l: `Add VAT at ${s.vatRate}%`, t: 'check', wide: true }, { k: 'vatIncl', l: `Prices already include VAT at ${s.vatRate}%`, t: 'check', wide: true, hint: 'The total stays as typed and the VAT inside it is shown.' },
    kind === 'quote' && { k: 'accept', l: 'Add a box for the client to sign and accept the quotation', t: 'check', wide: true },
    { k: 'by', l: 'Prepared by', d: s.preparedBy, hint: 'The name printed on the document. The usual name is set in Settings › Company.' }, { k: 'note', l: 'Note for the office (not printed)' }
  ].filter(Boolean);
  const stockOpts = B.D.products.map(p => `<option value="${E(p.id)}">${E(p.name)} · K${B.fmt(p.price)}</option>`).join('');
  const body = `${U.form(fields, r)}<h4 class="fsec" style="margin:22px 0 10px">Lines</h4><div class="lines">${r.lines.map(lineRow).join('')}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn sm addl">${B.ic('plus')}Add a line</button>${B.can('stock') || B.isAdmin() ? `<select class="addp" aria-label="Add from stock" style="max-width:280px;height:36px;border-radius:10px"><option value="">Add from stock…</option>${stockOpts}</select>` : ''}</div>
    <div class="totals" style="margin-top:16px"><span class="tsub"></span><span class="tvat"></span><b class="ttot num"></b></div>
    ${kind === 'quote' ? `<div style="margin-top:16px">${termsForm(r)}</div>` : ''}`;
  const sh = U.sheet({ title: isNew ? (kind === 'quote' ? 'New quotation' : 'New invoice') : `Edit ${r.no}`, wide: true, body, foot: `<button class="btn ghost newc">${B.ic('plus')}New client</button><span class="sp"></span><button class="btn cancel">Cancel</button><button class="btn dark save">${isNew ? 'Create' : 'Save'}</button>` });
  const el = sh.el, box = U.$('.lines', el);
  const readLines = () => U.$$('.lrow', el).map(row => ({ desc: U.$('.ld', row).value.trim(), detail: U.$('.lx', row).value.trim(), qty: B.n(U.$('.lq', row).value), price: B.n(U.$('.lp', row).value), unit: row.dataset.unit, product: row.dataset.product || undefined })).filter(l => l.desc || l.price);
  const sum = () => {
    U.$$('.lrow', el).forEach(row => (U.$('.tot', row).textContent = B.fmt(B.n(U.$('.lq', row).value) * B.n(U.$('.lp', row).value))));
    const t = C.totals({ lines: readLines(), vat: U.$('#f_vat', el).checked, vatIncl: U.$('#f_vatIncl', el)?.checked });
    U.$('.tsub', el).textContent = `${t.incl ? 'Before VAT' : 'Subtotal'} K${B.fmt(t.sub)}`; U.$('.tvat', el).textContent = t.vat ? `VAT K${B.fmt(t.vat)}${t.incl ? ' included' : ''}` : 'No VAT'; U.$('.ttot', el).textContent = `K${B.fmt(t.total)}`;
  };
  // VAT is either added on top or already inside the prices, never both
  el.addEventListener('change', e => { const o = { f_vat: '#f_vatIncl', f_vatIncl: '#f_vat' }[e.target.id]; if (o && e.target.checked && U.$(o, el)) U.$(o, el).checked = false; }, true);
  el.addEventListener('input', sum); el.addEventListener('change', sum);
  el.addEventListener('click', e => { const rm = e.target.closest('.lrm'); if (rm) { rm.closest('.lrow').remove(); if (!U.$('.lrow', el)) box.insertAdjacentHTML('beforeend', lineRow()); sum(); } });
  U.$('.addl', el).onclick = () => { box.insertAdjacentHTML('beforeend', lineRow()); U.$('.lrow:last-child .ld', box).focus(); };
  const ap = U.$('.addp', el);
  if (ap) ap.onchange = () => { const p = B.get('products', ap.value); if (!p) return; const first = U.$('.lrow', el); if (first && !U.$('.ld', first).value && !U.$('.lp', first).value) first.remove(); box.insertAdjacentHTML('beforeend', lineRow({ desc: p.name, detail: p.sku, qty: 1, unit: p.unit, price: p.price, product: p.id })); U.$('#f_division', el).value = 'Supply'; ap.value = ''; sum(); };
  U.$('.newc', el).onclick = () => B.clientSheet(null, c => { if (!c) return; const sel = U.$('#f_client', el); sel.insertAdjacentHTML('beforeend', `<option value="${E(c.id)}">${E(c.name)}</option>`); sel.value = c.id; });
  U.$('.cancel', el).onclick = sh.close;
  U.$('.save', el).onclick = () => {
    const o = U.read(el, fields, r); if (!o) return;
    if (kind === 'quote') o.terms = termsOf(el, o);
    o.lines = readLines();
    if (kind === 'quote') { const kd = U.$('#f_km', el)?.dataset.src; if (kd) o.kmSrc = kd === 'typed' ? 'typed' : 'osm'; if (o.kmSrc === 'typed') delete o.mins; }
    if (!o.lines.length) { U.shake(box); U.toast('Add at least one line with an amount'); return; }
    const coll = kind === 'quote' ? 'quotes' : 'invoices', typed = String(o.no || '').trim().replace(/\s+/g, ' ');
    if (typed.length > 30 || /[<>"]/.test(typed)) { U.shake(U.$('#f_no', el).closest('.f')); U.toast('Use letters, numbers and dashes for the number'); return; }
    if (typed && B.D[coll].some(x => x.id !== r.id && String(x.no).toLowerCase() === typed.toLowerCase())) { U.shake(U.$('#f_no', el).closest('.f')); U.toast(`${typed} is already used. Choose another number.`); return; }
    if (typed) {
      o.no = typed;
      // a typed number further on moves the counter, so the next automatic number follows it
      const ck = kind === 'quote' ? 'quote' : 'invoice', d = +(typed.match(/(\d+)\s*$/)?.[1] || 0);
      if (d > (B.D.counters[ck] || 0) && d < (B.D.counters[ck] || 0) + 100000) B.D.counters[ck] = d;
    } else o.no = isNew ? (kind === 'quote' ? B.pad(B.next('quote'), 6) : 'INV-' + B.next('invoice')) : r.no;
    if (!isNew && o.no !== r.no) B.log(`${kind === 'quote' ? 'Quotation' : 'Invoice'} ${r.no} renumbered to ${o.no}`);
    B.put(kind === 'quote' ? 'quotes' : 'invoices', o);
    B.log(`${kind === 'quote' ? 'Quotation' : 'Invoice'} ${o.no} ${isNew ? 'created' : 'changed'}`);
    sh.close(); after(); U.toast(`${kind === 'quote' ? 'Quotation' : 'Invoice'} ${o.no} saved`);
    B.openDoc(kind, o.id, after);
  };
  sum();
  if (kind === 'quote') bindTerms(el, () => U.peek(el, fields, r));
  if (kind === 'quote') B.roads.attach(el, { onFound: rt => { r.mins = rt.mins; r.kmSrc = rt.src === 'typed' ? 'typed' : 'osm'; const sk = U.$('#f_showKm', el); if (sk && !r.id) sk.checked = true; el.dispatchEvent(new Event('input', { bubbles: true })); } });
  // the finished quotation or invoice, beside the form
  const peekNo = () => (U.$('#f_no', el)?.value || '').trim() || r.no || (kind === 'quote' ? B.pad((B.D.counters.quote || 0) + 1, 6) : 'INV-' + ((B.D.counters.invoice || 0) + 1));
  U.live(sh, () => { const o = U.peek(el, fields, r); if (kind === 'quote') o.terms = termsOf(el, o); o.lines = readLines(); if (!o.lines.length) o.lines = [{ desc: 'Your first line shows here', qty: 1, price: 0 }]; o.no = peekNo(); if (o.vat === undefined) o.vat = false; return B.doc(kind, o); });
};

B.quoteToInvoice = (q, after) => {
  const n = 'INV-' + B.next('invoice');
  const iv = { no: n, date: B.today(), due: B.addDays(B.today(), B.get('clients', q.client)?.terms || S().payDays), client: q.client, division: q.division, vat: q.vat, vatIncl: q.vatIncl, quote: q.id, title: q.from ? `${q.from} to ${q.to}` : q.label, from: q.from, to: q.to, service: q.service, eyebrow: q.eyebrow, label: q.label, km: q.km, mins: q.mins, showKm: q.showKm, attn: q.attn, ref: q.ref, lines: structuredClone(q.lines) };
  B.put('invoices', iv); q.status = 'Invoiced'; q.invoice = iv.id; B.save();
  iv.lines.filter(l => l.product).forEach(l => { const p = B.get('products', l.product); if (p) p.stock = B.n(p.stock) - B.n(l.qty); });
  B.save(); B.log(`Quotation ${q.no} turned into invoice ${n}`); after(); U.toast(`Invoice ${n} made from quotation ${q.no}`);
  B.openDoc('invoice', iv.id, after);
};

B.payment = (inv, after = () => {}) => {
  const bal = C.balance(inv);
  const fields = [{ k: 'amount', l: 'Amount received (K)', t: 'num', req: true, d: bal }, { k: 'date', l: 'Date', t: 'date', d: B.today(), req: true }, { k: 'method', l: 'How they paid', t: 'sel', o: ['Bank transfer', 'Cheque', 'Mobile money', 'Cash'] }, { k: 'ref', l: 'Bank or mobile money reference' }];
  const sh = U.sheet({ title: `Payment for ${inv.no}`, body: `<p class="muted" style="margin-top:0">${E(B.name('clients', inv.client))} still owes <b>${B.money(bal)}</b>.</p>${U.form(fields, {})}`, foot: `<span class="sp"></span><button class="btn cancel">Cancel</button><button class="btn pri save">Record payment</button>` });
  U.$('.cancel', sh.el).onclick = sh.close;
  U.live(sh, () => { const o = U.peek(sh.el, fields, {}); return B.doc('receipt', { ...o, no: 'RCT-' + ((B.D.counters.receipt || 0) + 1), invoice: inv.id }); });
  U.$('.save', sh.el).onclick = async e => {
    const o = U.read(sh.el, fields, {}); if (!o) return;
    if (o.amount <= 0) { U.shake(U.$('[data-k=amount]', sh.el)); return; }
    if (o.amount > bal + 0.005 && !(await U.dialog({ title: 'More than what is owed?', text: `This is ${B.money(o.amount - bal)} more than the balance. Record it anyway?`, ok: 'Record it' }))) return;
    const p = B.put('payments', { ...o, no: 'RCT-' + B.next('receipt'), invoice: inv.id });
    B.log(`Payment ${B.money(o.amount)} recorded on ${inv.no}`);
    const paidOff = C.balance(inv) <= 0.005;
    if (paidOff) U.confetti(e.currentTarget);
    setTimeout(() => { sh.close(); after(); }, paidOff ? 500 : 0);
    await U.success(paidOff ? `${inv.no} is paid in full` : 'Payment recorded', `Receipt ${p.no} is ready.`);
    B.openDoc('receipt', p.id, after);
  };
};

B.freightCalc = (after = () => {}) => {
  const money = B.sees('money');
  const fields = [{ k: 'from', l: 'From', d: 'Lusaka', req: true }, { k: 'to', l: 'To', req: true, ph: 'Delivery town' }, { k: 'km', l: 'Distance one way (km)', t: 'num', req: true, wide: true, hint: 'Tap Find the distance for the real road distance, or type it yourself.' }, { k: 'days', l: 'Days on the road, one way', t: 'num', d: 1 }, { k: 'tolls', l: 'Tolls and fees (K)', t: 'num', d: 0 }, { k: 'service', l: 'Truck', t: 'sel', o: ['Refrigerated truck', 'Flatbed truck', 'Tipper', 'Tanker', 'Lowbed', 'Dropside truck'] }];
  const sh = U.sheet({ title: 'Trip price calculator', body: `${U.form(fields, {})}<div class="kmbig" hidden></div><div class="note res" style="margin-top:16px">Find or type the distance to see a price.</div>`, foot: `<span class="sp"></span><button class="btn cancel">Close</button><button class="btn pri mk">Make a quotation</button>` });
  const el = sh.el, res = U.$('.res', el), big = U.$('.kmbig', el), daysIn = U.$('#f_days', el);
  let found = null, daysTouched = false;
  daysIn.addEventListener('input', e => { if (e.isTrusted) daysTouched = true; });
  const calc = () => {
    const km = B.n(U.$('#f_km', el).value);
    big.hidden = !km;
    if (km) big.innerHTML = `<span>${E(U.$('#f_from', el).value || 'From')} to ${E(U.$('#f_to', el).value || 'to')}</span><b>${B.fmt(km, 0)} km</b><small>one way · ${B.fmt(km * 2, 0)} km there and back</small>`;
    if (!km) { res.textContent = 'Find or type the distance to see a price.'; return null; }
    const f = C.freight(km, B.n(daysIn.value) || 1, B.n(U.$('#f_tolls', el).value));
    res.innerHTML = `<b style="font-size:22px;color:var(--ink)">Suggested price ${B.money(f.price)}</b>${money ? `<br>Fuel ${f.litres} L there and back: ${B.money(f.fuel)} · Allowances ${B.money(f.allow)} · Upkeep ${B.money(f.upkeep)} · Cost ${B.money(f.cost)} · Margin ${S().margin}%` : '<br>Based on fuel at today\'s price, allowances, tolls and the usual margin.'}`;
    return f;
  };
  el.addEventListener('input', calc);
  B.roads.attach(el, { onFound: r => { found = r; if (!daysTouched) { daysIn.value = Math.max(1, Math.ceil(r.km / 500)); } calc(); } });
  U.$('.cancel', el).onclick = sh.close;
  U.$('.mk', el).onclick = () => {
    const o = U.read(el, fields, {}); if (!o) return; const f = calc();
    const src = U.$('#f_km', el).dataset.src;
    sh.close();
    B.editDoc('quote', { division: 'Logistics', from: o.from, to: o.to, service: o.service, km: o.km, kmSrc: src === 'typed' ? 'typed' : 'osm', mins: src !== 'typed' ? found?.mins : undefined, showKm: true, label: o.service.replace(' truck', '') + ' freight', vat: S().vatDefault, lines: [{ desc: `${o.service} hire, ${o.from} to ${o.to}`, qty: 1, unit: 'trip', price: f.price }] }, after);
  };
};

})();