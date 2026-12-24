/* views/buying */
(()=>{
/* Suppliers and buying: each supplier with the quotations they gave us and what we bought from them,
   and a price history of every item so old prices are easy to look up. Linked to client orders. */
const U = B.ui, E = B.esc;
const P = B.prices = {};
let tab = 'suppliers', qs = '', of = 'all';
const key = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const sup = id => B.name('suppliers', id);
const isImg = f => /^image\//.test(f?.type || '');

// every price we were given or paid, newest first
P.all = () => {
  const out = [], add = (desc, product, price, date, supplier, src, ref, go) => { const nm = B.get('products', product)?.name || desc; if (!nm || !(B.n(price) > 0)) return; out.push({ item: nm, k: key(nm), product, price: B.n(price), date: date || '', supplier, src, ref, go }); };
  B.D.squotes.forEach(q => (q.lines || []).forEach(l => add(l.desc, l.product, l.price, q.date, q.supplier, 'Their quotation', q.ref || q.no, ['squote', q.id])));
  B.D.pos.forEach(p => (p.lines || []).forEach(l => add(l.desc, l.product, l.cost, p.date, p.supplier, p.status === 'Received' ? 'Bought' : 'Ordered', p.no, ['po', p.id])));
  (B.D.rfqs || []).forEach(r => (r.quotes || []).forEach(q => (r.items || []).forEach(it => add(it.desc, null, q.prices?.[it.id], r.date, q.supplier, 'Price request', r.no, ['rfq', r.id]))));
  (B.D.jobcosts || []).forEach(j => (j.lines || []).forEach(l => { const g = j.bought?.[l.id]; if (g && B.n(l.qty) > 0) add(l.desc, l.product, B.round(B.n(g.paid) / B.n(l.qty)), g.date, l.supplier, 'Bought', j.no, ['jobcost', j.id]); }));
  return out.sort((a, b) => String(b.date).localeCompare(String(a.date)));
};
P.of = (desc, product) => { const k = key(B.get('products', product)?.name || desc); return k ? P.all().filter(x => x.k === k || (product && x.product === product)) : []; };
P.last = (desc, product) => P.of(desc, product)[0];
P.hint = (desc, product) => { const all = P.of(desc, product); if (!all.length) return ''; const l = all[0], lo = all.reduce((m, x) => x.price < m.price ? x : m, all[0]);
  return `Last ${B.money(l.price)} from ${sup(l.supplier)} on ${B.d(l.date)}${lo !== l ? ` · lowest ${B.money(lo.price)} from ${sup(lo.supplier)}` : ''}`; };

// a line list for supplier quotations and purchase orders, with the old price shown under each item
const row = (l = {}) => `<div class="blrow"><div class="lrow" style="grid-template-columns:minmax(0,3fr) 80px 120px 34px" data-product="${E(l.product || '')}"><input class="bd" list="bl-items" value="${E(B.get('products', l.product)?.name || l.desc || '')}" placeholder="Item" aria-label="Item"><input class="bq" inputmode="decimal" value="${E(l.qty ?? 1)}" aria-label="Quantity"><input class="bp" inputmode="decimal" value="${E(l.price ?? l.cost ?? '')}" placeholder="Price each" aria-label="Price each"><button class="btn icon ghost lrm" aria-label="Remove">${B.ic('x')}</button></div><small class="muted bh">${E(P.hint(l.desc, l.product))}</small></div>`;
const lineBox = lines => `<datalist id="bl-items">${[...new Set([...B.D.products.map(p => p.name), ...P.all().map(x => x.item)])].map(n => `<option value="${E(n)}">`).join('')}</datalist><div class="lines blines">${(lines?.length ? lines : [{}]).map(row).join('')}</div><button class="btn sm addl" style="margin-top:10px">${B.ic('plus')}Add an item</button><div class="totals" style="margin-top:12px"><b class="btot num"></b></div>`;
const bindLines = (el, priceKey) => {
  const box = U.$('.blines', el);
  const total = () => { U.$('.btot', el).textContent = 'Total ' + B.money(U.$$('.lrow', box).reduce((s, r) => s + B.n(U.$('.bq', r).value) * B.n(U.$('.bp', r).value), 0)); };
  U.$('.addl', el).onclick = () => { box.insertAdjacentHTML('beforeend', row()); U.$$('.bd', box).at(-1).focus(); };
  box.addEventListener('click', e => { const rm = e.target.closest('.lrm'); if (rm) { rm.closest('.blrow').remove(); total(); } });
  box.addEventListener('input', total);
  box.addEventListener('change', e => { if (!e.target.classList.contains('bd')) return; const r = e.target.closest('.lrow'), p = B.D.products.find(x => x.name === e.target.value.trim()); r.dataset.product = p?.id || ''; e.target.closest('.blrow').querySelector('.bh').textContent = P.hint(e.target.value, p?.id); });
  total();
  return () => U.$$('.lrow', box).map(r => ({ desc: U.$('.bd', r).value.trim(), product: r.dataset.product || undefined, qty: B.n(U.$('.bq', r).value), [priceKey]: B.n(U.$('.bp', r).value) })).filter(l => l.desc && l.qty > 0);
};
const cliOpts = () => [['', 'Not for a particular client (for stock)'], ...[...B.D.clients].sort((a, b) => String(a.name).localeCompare(String(b.name))).map(c => [c.id, c.name])];
const ordOpts = () => [['', 'Not for a client order'], ...(B.isAdmin() ? B.D.orders : []).filter(o => o.status !== 'Cancelled').map(o => [o.id, `${o.no} · ${B.name('clients', o.client)}`])];


// picking a client order fills in its client; picking a client shows only that client's orders
const linkClient = el => {
  const c = U.$('#f_client', el), o = U.$('#f_order', el); if (!c || !o) return;
  const all = [...o.options].map(x => [x.value, x.textContent]);
  const narrow = () => { const v = o.value; o.innerHTML = all.filter(([id]) => !id || !c.value || B.get('orders', id)?.client === c.value).map(([id, t]) => `<option value="${E(id)}">${E(t)}</option>`).join(''); o.value = [...o.options].some(x => x.value === v) ? v : ''; };
  o.addEventListener('change', () => { const od = B.get('orders', o.value); if (od?.client) { c.value = od.client; narrow(); o.value = od.id; } });
  c.addEventListener('change', narrow); narrow();
};

// a quotation a supplier gave us
const QF = () => [{ k: 'supplier', l: 'Supplier', t: 'sel', o: U.refOpts('suppliers'), req: true }, { k: 'ref', l: 'Their quotation number' }, { k: 'date', l: 'Date of their quotation', t: 'date', req: true }, { k: 'valid', l: 'Prices valid until', t: 'date' },
  { k: 'client', l: 'For client', t: 'sel', o: cliOpts }, { k: 'order', l: 'For client order', t: 'sel', o: ordOpts }, { k: 'days', l: 'Days to deliver', t: 'num' }, { k: 'files', l: 'Their quotation (PDF or photo)', t: 'files', wide: true }, { k: 'notes', l: 'Notes', wide: true }];
B.squoteEdit = (rec, after = () => {}) => {
  const isNew = !rec?.id, r = rec ? structuredClone(rec) : {}; if (isNew) Object.assign(r, { date: B.today(), status: 'Received', files: [], ...r }); if (!r.client && r.order) r.client = B.get('orders', r.order)?.client;
  const sh = U.sheet({ title: isNew ? 'Record a supplier quotation' : `Change ${r.no}`, wide: true, body: `${U.form(QF(), r)}<h4 class="fsec" style="margin:20px 0 8px">Their prices</h4>${lineBox(r.lines)}`, foot: `<button class="btn ghost newsup">${B.ic('plus')}New supplier</button><span class="sp"></span><button class="btn cancel">Cancel</button><button class="btn dark save">Save</button>` });
  const read = bindLines(sh.el, 'price'); linkClient(sh.el);
  U.$('.newsup', sh.el).onclick = () => B.supplierEdit(null, s => { const sel = U.$('#f_supplier', sh.el); sel.insertAdjacentHTML('beforeend', `<option value="${E(s.id)}">${E(s.name)}</option>`); sel.value = s.id; });
  U.$('.cancel', sh.el).onclick = sh.close;
  U.$('.save', sh.el).onclick = () => {
    const o = U.read(sh.el, QF(), r); if (!o) return; o.lines = read();
    if (!o.lines.length) return U.toast('Add at least one item with its price');
    if (isNew) { o.no = 'SQ-' + B.pad(B.next('squote'), 4); o.by = B.session || ''; }
    B.put('squotes', o); B.log(`Supplier quotation ${o.no} from ${sup(o.supplier)} saved`); sh.close(); after(); B.squoteOpen(o.id, after);
  };
};
B.squoteOpen = (id, after = () => {}) => {
  const q = B.get('squotes', id); if (!q) return;
  const tot = (q.lines || []).reduce((s, l) => s + B.n(l.qty) * B.n(l.price), 0), od = B.isAdmin() && q.order && B.get('orders', q.order), po = q.po && B.get('pos', q.po);
  const sh = U.sheet({ title: `${sup(q.supplier)} quotation ${q.ref || q.no}`, wide: true, body: `${U.dl([['Supplier', E(sup(q.supplier))], ['Their number', E(q.ref || '—')], ['Date', B.d(q.date)], q.valid && ['Valid until', `${B.d(q.valid)}${q.valid < B.today() ? ' ' + U.pill('Expired', 'bad') : ''}`], q.days && ['Delivers in', `${E(q.days)} days`], q.client && ['For client', E(B.name('clients', q.client))], od && ['For client order', `${E(od.no)} · ${E(B.name('clients', od.client))}`], ['Status', U.pill(q.status, q.status === 'Accepted' ? 'ok' : q.status === 'Declined' ? 'bad' : 'warn')], po && ['Ordered on', E(po.no)], q.notes && ['Notes', E(q.notes)]])}
    <h4 class="fsec" style="margin:18px 0 8px">Their prices</h4>${U.table([{ l: 'Item', v: l => `<b>${E(B.get('products', l.product)?.name || l.desc)}</b><span class="sub">${E(P.hint(l.desc, l.product))}</span>` }, { l: 'Qty', r: 1, v: l => B.fmt(l.qty, 0) }, { l: 'Price each', r: 1, v: l => B.money(l.price) }, { l: 'Amount', r: 1, v: l => B.money(B.n(l.qty) * B.n(l.price)) }], q.lines || [])}
    <div class="totals" style="margin-top:8px"><b class="num">${B.money(tot)}</b></div>
    <h4 class="fsec" style="margin:18px 0 8px">Their documents</h4>${(q.files || []).length ? `<div class="list">${q.files.map((f, i) => `<button class="li of" data-f="${i}"><span class="ic">${B.ic('doc')}</span><span class="t"><b>${E(f.name)}</b><span>${E(B.logi?.kind?.(f) || 'File')}</span></span></button>`).join('')}</div>` : '<p class="muted">None attached.</p>'}`,
    foot: `<button class="btn ghost ed">${B.ic('edit')}Change</button>${q.status === 'Received' ? '<button class="btn ghost dc">Declined</button>' : ''}<span class="sp"></span>${po ? `<button class="btn opo">Open ${E(po.no)}</button>` : `<button class="btn dark mk">${B.ic('cart')}Order from them</button>`}` });
  sh.el.addEventListener('click', e => { const b = e.target.closest('.of'); if (b) { const f = q.files[+b.dataset.f]; B.viewFile(f, f.name); } });
  U.$('.ed', sh.el).onclick = () => { sh.close(); B.squoteEdit(q, after); };
  U.$('.dc', sh.el)?.addEventListener('click', () => { q.status = 'Declined'; B.put('squotes', q); sh.close(); after(); U.toast('Marked declined. The prices stay in the price history.'); });
  U.$('.opo', sh.el)?.addEventListener('click', () => { sh.close(); B.openPO(po.id, after); });
  U.$('.mk', sh.el)?.addEventListener('click', () => { sh.close(); B.poEdit({ supplier: q.supplier, client: q.client, order: q.order, squote: q.id, lines: (q.lines || []).map(l => ({ desc: l.desc, product: l.product, qty: l.qty, cost: l.price })) }, after); });
};

// a purchase order to a supplier: what we are buying from them
const ORIGINS = [['local', 'In Zambia (local supplier)'], ['import', 'From outside Zambia (imported)']];
const IMP = ['country', 'ship', 'eta', 'track', 'agent', 'freight', 'duty', 'clearing'];
const OF = () => [{ k: 'supplier', l: 'Supplier', t: 'sel', o: U.refOpts('suppliers'), req: true }, { k: 'date', l: 'Date', t: 'date', req: true }, { k: 'client', l: 'For client', t: 'sel', o: cliOpts }, { k: 'order', l: 'For client order', t: 'sel', o: ordOpts },
  { k: 'origin', l: 'Where it comes from', t: 'sel', o: ORIGINS, wide: true },
  { k: 'country', l: 'Country it comes from', ph: 'e.g. South Africa' }, { k: 'ship', l: 'Shipped by', t: 'sel', o: ['Road', 'Sea then road', 'Air', 'Rail', 'Courier'] },
  { k: 'eta', l: 'Expected in Zambia', t: 'date' }, { k: 'track', l: 'Tracking or bill of lading number' }, { k: 'agent', l: 'Clearing agent' },
  { k: 'freight', l: 'Freight and transport (K)', t: 'num' }, { k: 'duty', l: 'Duty and import VAT (K)', t: 'num' }, { k: 'clearing', l: 'Clearing and border fees (K)', t: 'num' },
  { k: 'files', l: 'Their invoice, delivery note, customs papers or photos', t: 'files', wide: true }];
const isImp = p => p.origin === 'import';
const landed = p => B.n(p.freight) + B.n(p.duty) + B.n(p.clearing);
B.poOrigin = p => isImp(p) ? `Imported${p.country ? ' from ' + p.country : ''}` : 'In Zambia';
B.poEdit = (rec, after = () => {}) => {
  const isNew = !rec?.id, r = rec ? structuredClone(rec) : {}; if (isNew) Object.assign(r, { date: B.today(), status: 'Draft', files: [], ...r }); if (!r.client && r.order) r.client = B.get('orders', r.order)?.client;
  const sh = U.sheet({ title: isNew ? 'New supply order' : `Change ${r.no}`, wide: true, body: `${U.form(OF(), r)}<h4 class="fsec" style="margin:20px 0 8px">What we are buying</h4>${lineBox(r.lines)}`, foot: `<button class="btn ghost newsup">${B.ic('plus')}New supplier</button><span class="sp"></span><button class="btn cancel">Cancel</button><button class="btn dark save">Save</button>` });
  const read = bindLines(sh.el, 'cost'); linkClient(sh.el);
  const el = sh.el, org = U.$('#f_origin', el), sel = U.$('#f_supplier', el), impF = IMP.map(k => U.$('#f_' + k, el)?.closest('.f')).filter(Boolean);
  const show = () => impF.forEach(f => (f.hidden = org.value !== 'import'));
  const fromSup = () => { const s = B.get('suppliers', sel.value); if (!s) return; const abroad = s.country && !/^zambia$/i.test(s.country.trim()); org.value = abroad ? 'import' : 'local'; const c = U.$('#f_country', el); if (abroad && c && !c.value) c.value = s.country; show(); };
  if (!r.origin) { org.value = 'local'; fromSup(); }
  org.addEventListener('change', show); sel.addEventListener('change', fromSup); show();
  U.$('.newsup', sh.el).onclick = () => B.supplierEdit(null, s => { sel.insertAdjacentHTML('beforeend', `<option value="${E(s.id)}">${E(s.name)}</option>`); sel.value = s.id; fromSup(); });
  U.$('.cancel', sh.el).onclick = sh.close;
  U.$('.save', sh.el).onclick = () => {
    const o = U.read(sh.el, OF(), r); if (!o) return; o.lines = read();
    if (o.origin !== 'import') IMP.forEach(k => delete o[k]);
    if (!o.lines.length) return U.toast('Add at least one item');
    if (isNew) { o.no = 'PO-' + B.pad(B.next('po'), 4); o.by = B.D.settings.preparedBy || ''; }
    if (o.squote && !o.client) o.client = B.get('squotes', o.squote)?.client;
    B.put('pos', o);
    if (o.squote) { const q = B.get('squotes', o.squote); if (q) { q.status = 'Accepted'; q.po = o.id; B.put('squotes', q); } }
    B.log(`Purchase order ${o.no} to ${sup(o.supplier)} saved`); sh.close(); after(); B.openPO(o.id, after);
  };
};

// suppliers: details, their quotations, what we bought and their prices
const SF = [{ t: 'h', l: 'Supplier' }, { k: 'name', l: 'Supplier', req: true, wide: true }, { k: 'cat', l: 'What they supply' }, { k: 'tpin', l: 'Their TPIN', inputmode: 'numeric' }, { k: 'country', l: 'Country', d: 'Zambia' }, { k: 'town', l: 'Town' },
  { t: 'h', l: 'Person to deal with' }, { k: 'contact', l: 'Contact person' }, { k: 'phone', l: 'Phone', inputmode: 'tel' }, { k: 'email', l: 'Email', inputmode: 'email' },
  { t: 'h', l: 'Buying from them' }, { k: 'lead', l: 'Days to deliver', t: 'num' }, { k: 'terms', l: 'They give us (days to pay)', t: 'num' }, { k: 'currency', l: 'They charge in', t: 'sel', o: [['ZMW', 'Kwacha'], ['USD', 'US dollars'], ['ZAR', 'Rand']] }, { k: 'rating', l: 'How good they are', t: 'sel', o: ['', 'Very reliable', 'Reliable', 'Sometimes late', 'Avoid'] }, { k: 'notes', l: 'Notes', t: 'area', wide: true }];
B.supplierEdit = (rec, done = () => {}) => U.edit({ title: rec?.id ? `Change ${rec.name}` : 'New supplier', fields: SF, rec: rec || {}, coll: 'suppliers', wide: true, del: B.isAdmin(), onSave: s => s && done(s) });
const poTotal = p => (p.lines || []).reduce((s, l) => s + B.n(l.qty) * B.n(l.cost), 0);
B.supplierOpen = (id, after = () => {}) => {
  const s = B.get('suppliers', id); if (!s) return;
  const qts = B.D.squotes.filter(q => q.supplier === id).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const pos = B.D.pos.filter(p => p.supplier === id).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const prices = P.all().filter(x => x.supplier === id), seen = new Set(), latest = prices.filter(x => !seen.has(x.k) && seen.add(x.k));
  const bought = pos.filter(p => p.status === 'Received').reduce((t, p) => t + poTotal(p), 0);
  const sh = U.sheet({ title: s.name, wide: true, body: `${U.dl([s.cat && ['Supplies', E(s.cat)], s.contact && ['Contact', E(s.contact)], s.phone && ['Phone', `<a href="tel:${E(s.phone)}">${E(s.phone)}</a>`], s.email && ['Email', `<a href="mailto:${E(s.email)}">${E(s.email)}</a>`], (s.town || s.country) && ['Where', E([s.town, s.country].filter(Boolean).join(', '))], s.lead && ['Delivers in', `${E(s.lead)} days`], s.terms && ['We pay within', `${E(s.terms)} days`], s.rating && ['Rating', E(s.rating)], ['Bought from them', B.money(bought)], s.notes && ['Notes', E(s.notes)]])}
    <h4 class="fsec" style="margin:18px 0 8px">Their latest prices</h4>${U.table([{ l: 'Item', v: x => `<b>${E(x.item)}</b>` }, { l: 'Price', r: 1, v: x => B.money(x.price) }, { l: 'When', v: x => `${B.d(x.date)}<span class="sub">${E(x.src)} ${E(x.ref || '')}</span>` }], latest, 'No prices from them yet.')}
    <h4 class="fsec" style="margin:18px 0 8px">Quotations they gave us</h4><div class="list">${qts.map(q => `<button class="li sq" data-id="${E(q.id)}"><span class="ic">${B.ic('quote')}</span><span class="t"><b>${E(q.ref || q.no)}</b><span>${B.d(q.date)} · ${E(q.status)}</span></span><b class="num">${B.money((q.lines || []).reduce((t, l) => t + B.n(l.qty) * B.n(l.price), 0))}</b></button>`).join('') || '<p class="muted">None yet.</p>'}</div>
    <h4 class="fsec" style="margin:18px 0 8px">What we ordered from them</h4><div class="list">${pos.map(p => `<button class="li po" data-id="${E(p.id)}"><span class="ic">${B.ic('cart')}</span><span class="t"><b>${E(p.no)}</b><span>${B.d(p.date)} · ${E(p.status)} · ${E(B.poOrigin(p))}</span></span><b class="num">${B.money(poTotal(p))}</b></button>`).join('') || '<p class="muted">Nothing yet.</p>'}</div>`,
    foot: `<button class="btn ghost ed">${B.ic('edit')}Change details</button><span class="sp"></span><button class="btn rq">Record their quotation</button><button class="btn dark mk">${B.ic('cart')}Order from them</button>` });
  const re = () => { after(); B.supplierOpen(id, after); };
  sh.el.addEventListener('click', e => { const q = e.target.closest('.sq'), p = e.target.closest('.po'); if (q) { sh.close(); B.squoteOpen(q.dataset.id, re); } if (p) { sh.close(); B.openPO(p.dataset.id, re); } });
  U.$('.ed', sh.el).onclick = () => { sh.close(); B.supplierEdit(s, re); };
  U.$('.rq', sh.el).onclick = () => { sh.close(); B.squoteEdit({ supplier: id }, re); };
  U.$('.mk', sh.el).onclick = () => { sh.close(); B.poEdit({ supplier: id }, re); };
};

// one item's whole price history
const itemOpen = k => {
  const all = P.all().filter(x => x.k === k); if (!all.length) return;
  const lo = all.reduce((m, x) => x.price < m.price ? x : m, all[0]);
  const sh = U.sheet({ title: all[0].item, wide: true, body: `<p class="muted" style="margin-top:0">Lowest: <b>${B.money(lo.price)}</b> from ${E(sup(lo.supplier))} on ${B.d(lo.date)}. Latest: <b>${B.money(all[0].price)}</b> from ${E(sup(all[0].supplier))}.</p>
    ${U.table([{ l: 'Date', v: x => B.d(x.date) }, { l: 'Supplier', v: x => `<b>${E(sup(x.supplier))}</b><span class="sub">${E(x.src)} ${E(x.ref || '')}</span>` }, { l: 'Price each', r: 1, v: x => `${B.money(x.price)}${x === lo ? ' ' + U.pill('Lowest', 'ok') : ''}` }], all)}`, foot: '<span class="sp"></span><button class="btn cancel">Close</button>' });
  U.$('.cancel', sh.el).onclick = sh.close;
};

B.views.suppliers = (root, arg) => {
  const again = () => B.views.suppliers(root), all = P.all();
  let body = '', add = '';
  if (tab === 'suppliers') { add = 'New supplier'; body = U.table([{ l: 'Supplier', v: s => `<b>${E(s.name)}</b><span class="sub">${E(s.cat || '')}</span>` }, { l: 'Contact', v: s => `${E(s.contact || '')}<span class="sub">${E(s.phone || '')}</span>` }, { l: 'Quotations', r: 1, v: s => String(B.D.squotes.filter(q => q.supplier === s.id).length) }, { l: 'Orders', r: 1, v: s => String(B.D.pos.filter(p => p.supplier === s.id).length) }, { l: 'Last bought', v: s => { const p = B.D.pos.filter(x => x.supplier === s.id).sort((a, b) => String(b.date).localeCompare(String(a.date)))[0]; return p ? B.d(p.date) : ''; } }], [...B.D.suppliers].sort((a, b) => String(a.name).localeCompare(String(b.name))), 'No suppliers yet. Add your first one.'); }
  if (tab === 'quotes') { add = 'Record a supplier quotation'; body = U.table([{ l: 'Supplier', v: q => `<b>${E(sup(q.supplier))}</b><span class="sub">${E(q.ref || q.no)}${q.client ? ' · for ' + E(B.name('clients', q.client)) : ''}${q.order && B.isAdmin() ? ' · ' + E(B.name('orders', q.order, 'no')) : ''}</span>` }, { l: 'Date', v: q => B.d(q.date) }, { l: 'Files', v: q => (q.files || []).length ? `${B.ic('doc')} ${q.files.length}` : '' }, { l: 'Total', r: 1, v: q => B.money((q.lines || []).reduce((t, l) => t + B.n(l.qty) * B.n(l.price), 0)) }, { l: 'Status', v: q => U.pill(q.status, q.status === 'Accepted' ? 'ok' : q.status === 'Declined' ? 'bad' : 'warn') }], [...B.D.squotes].sort((a, b) => String(b.date).localeCompare(String(a.date))), 'No supplier quotations yet.'); }
  if (tab === 'bought') {
    add = 'New purchase order';
    const pos = [...B.D.pos].sort((a, b) => String(b.date).localeCompare(String(a.date))).filter(p => of === 'all' || (of === 'import' ? isImp(p) : of === 'local' ? !isImp(p) : isImp(p) && p.status !== 'Received'));
    const late = p => isImp(p) && p.eta && p.eta < B.today() && p.status !== 'Received';
    body = `<div class="chips" style="margin-bottom:10px">${[['all', 'All'], ['local', 'In Zambia'], ['import', 'Imported'], ['way', 'Imports on the way']].map(([k, l]) => `<button class="chip ${k === of ? 'on' : ''}" data-of="${k}">${l}</button>`).join('')}</div>` + U.table([{ l: 'Order', v: p => `<b>${E(p.no)}</b><span class="sub">${p.client ? 'for ' + E(B.name('clients', p.client)) : 'for stock'}${p.order && B.isAdmin() ? ' · ' + E(B.name('orders', p.order, 'no')) : ''}</span>` }, { l: 'Supplier', v: p => E(sup(p.supplier)) },
      { l: 'From', v: p => isImp(p) ? `${U.pill('Imported', 'warn')}<span class="sub">${E([p.country, p.ship].filter(Boolean).join(' · '))}</span>` : U.pill('In Zambia', 'ok') },
      { l: 'Date', v: p => `${B.d(p.date)}${isImp(p) && p.eta && p.status !== 'Received' ? `<span class="sub">${late(p) ? '<b style="color:var(--bad)">late,</b> ' : ''}due ${B.d(p.eta)}</span>` : ''}` },
      { l: 'Total', r: 1, v: p => `${B.money(poTotal(p))}${isImp(p) && landed(p) ? `<span class="sub">landed ${B.money(poTotal(p) + landed(p))}</span>` : ''}` }, { l: 'Status', v: p => U.pill(p.status, p.status === 'Received' ? 'ok' : p.status === 'Ordered' ? 'warn' : '') }], pos, 'Nothing here.');
  }
  if (tab === 'prices') {
    const groups = {}; all.forEach(x => (groups[x.k] = groups[x.k] || []).push(x));
    const rows = Object.entries(groups).map(([k, xs]) => { const lo = xs.reduce((m, x) => x.price < m.price ? x : m, xs[0]); return { id: k, item: xs[0].item, last: xs[0], lo, n: xs.length, sups: new Set(xs.map(x => x.supplier)).size }; }).sort((a, b) => a.item.localeCompare(b.item));
    body = U.table([{ l: 'Item', v: r => `<b>${E(r.item)}</b><span class="sub">${r.n} price${r.n > 1 ? 's' : ''} from ${r.sups} supplier${r.sups > 1 ? 's' : ''}</span>` }, { l: 'Last price', r: 1, v: r => `${B.money(r.last.price)}<span class="sub">${E(sup(r.last.supplier))} · ${B.d(r.last.date)}</span>` }, { l: 'Lowest', r: 1, v: r => `${B.money(r.lo.price)}<span class="sub">${E(sup(r.lo.supplier))}</span>` }], rows, 'Prices show here once you record supplier quotations or purchase orders.');
  }
  root.innerHTML = U.band({ title: 'Suppliers and buying', sub: 'Your suppliers, the quotations they gave you, what you bought from them, and every price, so you can check what you paid before.', acts: add ? `<button class="btn white add">${B.ic('plus')}${add}</button>` : '',
    figs: [{ l: 'Suppliers', v: String(B.D.suppliers.length) }, { l: 'Supplier quotations', v: String(B.D.squotes.length) }, { l: 'Bought this year', v: B.kshort(B.D.pos.filter(p => p.status === 'Received' && String(p.date).slice(0, 4) === B.today().slice(0, 4)).reduce((t, p) => t + poTotal(p), 0)) }, { l: 'Imports on the way', v: String(B.D.pos.filter(p => isImp(p) && p.status !== 'Received').length) }, { l: 'Items with prices', v: String(new Set(all.map(x => x.k)).size) }] }) + `
  <div class="content"><div class="card"><div class="tools">${U.tabs([['suppliers', 'Suppliers'], ['quotes', 'Their quotations'], ['bought', 'What we bought'], ['prices', 'Price history']], tab)}${U.searchBox('bs', qs, tab === 'prices' ? 'Search an item' : 'Search')}</div>${body}</div></div>`;
  U.bindTabs(root, t => { tab = t; again(); });
  U.$$('[data-of]', root).forEach(b => (b.onclick = () => { of = b.dataset.of; again(); }));
  U.bindSearch(root, 'bs', v => { qs = v; U.filterRows(root, v); }); U.filterRows(root, qs);
  U.rowClicks(root, id => tab === 'suppliers' ? B.supplierOpen(id, again) : tab === 'quotes' ? B.squoteOpen(id, again) : tab === 'bought' ? B.openPO(id, again) : itemOpen(id));
  U.$('.add', root)?.addEventListener('click', () => tab === 'suppliers' ? B.supplierEdit(null, again) : tab === 'quotes' ? B.squoteEdit(null, again) : B.poEdit(null, again));
  if (arg && B.get('suppliers', arg)) B.supplierOpen(arg, again);
};

})();
