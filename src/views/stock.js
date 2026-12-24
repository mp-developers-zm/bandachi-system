/* views/stock */
(()=>{
/* Stock, suppliers and purchase orders */
const U = B.ui, E = B.esc;
let tab = 'stock', ss = '';
const CATS = ['Rock drilling tools', 'Chemicals & pumps', 'Valves & fittings', 'HDPE', 'Hoses & fittings', 'Electrical power', 'Renewable energy', 'Locomotive spares', 'Shotcreting', 'Pneumatic & hydraulic components', 'Water treatment', 'Other'];
const PFIELDS = () => [{ k: 'photo', l: 'Photo of the item', t: 'photo', wide: true }, { k: 'name', l: 'Item', req: true, wide: true }, { k: 'sku', l: 'Code' }, { k: 'cat', l: 'Category', t: 'sel', o: CATS }, { k: 'unit', l: 'Unit', d: 'each' }, { k: 'stock', l: 'In the store', t: 'num', d: 0 }, { k: 'reorder', l: 'Order more when down to', t: 'num', d: 0 }, { k: 'price', l: 'Selling price (K)', t: 'num' }, ...(B.sees('money') ? [{ k: 'cost', l: 'Cost price (K)', t: 'num' }] : []), { k: 'supplier', l: 'Usual supplier', t: 'sel', o: U.refOpts('suppliers') }];
const SFIELDS = [{ t: 'h', l: 'Supplier' }, { k: 'name', l: 'Supplier', req: true, wide: true }, { k: 'cat', l: 'What they supply' }, { k: 'tpin', l: 'Their TPIN', inputmode: 'numeric' }, { k: 'country', l: 'Country', d: 'Zambia' }, { k: 'town', l: 'Town' },
  { t: 'h', l: 'Person to deal with' }, { k: 'contact', l: 'Contact person' }, { k: 'phone', l: 'Phone', inputmode: 'tel' }, { k: 'whatsapp', l: 'WhatsApp, if different', inputmode: 'tel' }, { k: 'email', l: 'Email', inputmode: 'email' },
  { t: 'h', l: 'Buying from them' }, { k: 'lead', l: 'Days to deliver', t: 'num' }, { k: 'terms', l: 'They give us (days to pay)', t: 'num' }, { k: 'currency', l: 'They charge in', t: 'sel', o: [['ZMW', 'Kwacha'], ['USD', 'US dollars'], ['ZAR', 'Rand']] }, { k: 'rating', l: 'How good they are', t: 'sel', o: ['', 'Very reliable', 'Reliable', 'Sometimes late', 'Avoid'] }, { k: 'notes', l: 'Notes', t: 'area', wide: true }];
const poTotal = p => p.lines.reduce((s, l) => s + B.n(l.qty) * B.n(l.cost), 0);

const editPO = (rec, again) => {
  const isNew = !rec?.id, r = rec ? structuredClone(rec) : { date: B.today(), status: 'Draft', lines: [] };
  if (isNew) B.D.products.filter(p => B.n(p.stock) <= B.n(p.reorder)).forEach(p => r.lines.push({ product: p.id, qty: Math.max(1, B.n(p.reorder) * 2 - B.n(p.stock)), cost: p.cost }));
  const fields = [{ k: 'supplier', l: 'Supplier', t: 'sel', o: U.refOpts('suppliers'), req: true }, { k: 'date', l: 'Date', t: 'date', req: true }];
  const row = l => `<div class="lrow" style="grid-template-columns:minmax(0,3fr) 80px 120px 34px"><select class="pp" aria-label="Item">${B.D.products.map(p => `<option value="${E(p.id)}" ${p.id === l.product ? 'selected' : ''}>${E(p.name)} (${p.stock} in store)</option>`).join('')}</select><input class="pq" inputmode="decimal" value="${E(l.qty || 1)}" aria-label="Quantity"><input class="pc" inputmode="decimal" value="${E(l.cost ?? '')}" aria-label="Cost each"><button class="btn icon ghost lrm" aria-label="Remove">${B.ic('x')}</button></div>`;
  const sh = U.sheet({ title: isNew ? 'New purchase order' : r.no, wide: true, body: `${U.form(fields, r)}${isNew && r.lines.length ? '<p class="note" style="margin-top:12px">Items running low are already added.</p>' : ''}<h3 style="margin:18px 0 8px">Items</h3><div class="lines">${r.lines.map(row).join('')}</div><button class="btn sm addl" style="margin-top:10px">${B.ic('plus')}Add an item</button>`, foot: `<span class="sp"></span><button class="btn cancel">Cancel</button><button class="btn dark save">Save order</button>` });
  const box = U.$('.lines', sh.el);
  U.$('.addl', sh.el).onclick = () => box.insertAdjacentHTML('beforeend', row({ product: B.D.products[0].id, cost: B.D.products[0].cost }));
  box.addEventListener('click', e => e.target.closest('.lrm')?.closest('.lrow').remove());
  box.addEventListener('change', e => { if (e.target.classList.contains('pp')) e.target.closest('.lrow').querySelector('.pc').value = B.get('products', e.target.value)?.cost || ''; });
  U.$('.cancel', sh.el).onclick = sh.close;
  U.$('.save', sh.el).onclick = () => {
    const o = U.read(sh.el, fields, r); if (!o) return;
    o.lines = U.$$('.lrow', box).map(x => ({ product: U.$('.pp', x).value, qty: B.n(U.$('.pq', x).value), cost: B.n(U.$('.pc', x).value) })).filter(l => l.qty > 0);
    if (!o.lines.length) { U.shake(box); return; }
    if (isNew) o.no = 'PO-' + B.pad(B.next('po'), 4);
    B.put('pos', o); B.log(`Purchase order ${o.no} saved`); sh.close(); again(); openPO(o.id, again);
  };
};
const openPO = B.openPO = (id, again = () => {}) => {
  const p = B.get('pos', id), html = B.doc('po', p);
  const imp = p.origin === 'import', land = B.n(p.freight) + B.n(p.duty) + B.n(p.clearing), goods = (p.lines || []).reduce((s, l) => s + B.n(l.qty) * B.n(l.cost), 0);
  const usdN = p.usdTotal ? `<div class="note" style="margin-bottom:8px">Priced in US dollars: <b>$${B.fmt(p.usdTotal)}</b>${p.fx ? ` at K${B.fmt(p.fx)} per $1 = ${B.money(goods)}` : ''}${p.terms ? ` · ${E(p.terms)}` : ''}${p.incoterm ? ` · ${E(p.incoterm)}` : ''}</div>` : '';
  const forC = p.client ? `<div class="note" style="margin-bottom:8px">For client: <b>${E(B.name('clients', p.client))}</b>${p.order && B.isAdmin() ? ` · client order ${E(B.name('orders', p.order, 'no'))}` : ''}</div>` : '';
  const info = usdN + forC + (imp ? `<div class="note warn" style="margin-bottom:12px"><b>Imported${p.country ? ' from ' + E(p.country) : ''}</b>${p.ship ? ' · ' + E(p.ship) : ''}${p.eta ? ` · expected ${B.d(p.eta)}` : ''}${p.track ? ` · tracking ${E(p.track)}` : ''}${p.agent ? ` · clearing agent ${E(p.agent)}` : ''}${land ? `<br>Goods ${B.money(goods)} + freight ${B.money(p.freight || 0)} + duty ${B.money(p.duty || 0)} + clearing ${B.money(p.clearing || 0)} = <b>landed cost ${B.money(goods + land)}</b>` : ''}</div>` : `<div class="note" style="margin-bottom:12px">Bought in Zambia.</div>`);
  const sh = U.sheet({ title: `${p.no} · ${p.status}`, wide: true, body: info + B.docView(html), foot: `<button class="btn ghost ed">${B.ic('edit')}Edit</button><span class="sp"></span><button class="btn pr">${B.ic('print')}Print</button><button class="btn dlw">${B.ic('doc')}Download Word</button><button class="btn dlp">${B.ic('down')}Download PDF</button>${p.status === 'Draft' ? '<button class="btn dark st">Mark as ordered</button>' : p.status === 'Ordered' ? '<button class="btn pri rc">Goods received</button>' : ''}` });
  requestAnimationFrame(() => B.fitDoc(U.$('.docwrap', sh.el)));
  U.$('.pr', sh.el).onclick = () => B.print(html);
  U.$('.dlp', sh.el).onclick = () => B.pdf(html, B.pdfName(p.no, B.name('suppliers', p.supplier)));
  U.$('.dlw', sh.el).onclick = () => B.docx(html, B.pdfName(p.no, B.name('suppliers', p.supplier)));
  U.$('.ed', sh.el).onclick = () => { sh.close(); B.poEdit(p, again); };
  const st = U.$('.st', sh.el); if (st) st.onclick = () => { p.status = 'Ordered'; B.save(); B.log(`${p.no} ordered`); sh.close(); again(); };
  const rc = U.$('.rc', sh.el); if (rc) rc.onclick = () => { p.lines.forEach(l => { const pr = B.get('products', l.product); if (pr) { pr.stock = B.n(pr.stock) + B.n(l.qty); pr.cost = l.cost || pr.cost; } }); p.status = 'Received'; p.received = B.today(); B.save(); B.log(`${p.no} received, stock updated`); sh.close(); again(); U.success('Stock updated', `${p.lines.length} items added to the store.`); };
};

B.views.stock = root => {
  const again = () => B.views.stock(root), money = B.sees('money');
  const low = B.D.products.filter(p => B.n(p.stock) <= B.n(p.reorder));
  const value = B.D.products.reduce((s, p) => s + B.n(p.stock) * B.n(money ? p.cost : p.price), 0);
  let body = '', add = '';
  if (tab === 'stock') { add = 'New item'; body = U.table([{ l: 'Item', v: p => `${U.thumb(p.photo, '', 'li')}<b>${E(p.name)}</b><span class="sub">${E(p.sku)} · ${E(p.cat)}</span>` }, { l: 'In store', r: 1, v: p => `${B.fmt(p.stock, 0)} ${E(p.unit)}` }, { l: 'Price', r: 1, v: p => B.money(p.price) }, money && { l: 'Cost', r: 1, v: p => B.money(p.cost) }, { l: '', v: p => B.n(p.stock) <= B.n(p.reorder) ? U.pill('Order more', 'warn') : '' }].filter(Boolean), [...B.D.products].sort((a, b) => a.cat.localeCompare(b.cat))); }
  if (tab === 'suppliers') { add = 'New supplier'; body = U.table([{ l: 'Supplier', v: s => `<b>${E(s.name)}</b><span class="sub">${E(s.cat || '')}</span>` }, { l: 'Country', v: s => E(s.country || '') }, { l: 'Delivers in', v: s => s.lead ? `${s.lead} days` : '' }, { l: 'Items', r: 1, v: s => String(B.D.products.filter(p => p.supplier === s.id).length) }], B.D.suppliers); }
  if (tab === 'orders') { add = 'New order'; body = U.table([{ l: 'Order', v: p => `<b>${E(p.no)}</b>` }, { l: 'Supplier', v: p => E(B.name('suppliers', p.supplier)) }, { l: 'Date', v: p => B.d(p.date) }, { l: 'Total', r: 1, v: p => B.money(poTotal(p)) }, { l: 'Status', v: p => U.pill(p.status, p.status === 'Received' ? 'ok' : p.status === 'Ordered' ? 'blue' : '') }], [...B.D.pos].sort((a, b) => b.date.localeCompare(a.date))); }
  root.innerHTML = U.band({ title: 'Stock and buying', sub: 'What is in the store, who supplies it, and orders to restock. Selling from a quotation takes items out of stock when it becomes an invoice.', acts: `<button class="btn white add">${B.ic('plus')}${add}</button>`,
    figs: [{ l: 'Items', v: String(B.D.products.length) }, { l: 'Running low', v: String(low.length), hot: low.length > 0 }, { l: money ? 'Stock value at cost' : 'Stock value at selling price', v: B.kshort(value) }, { l: 'Orders on the way', v: String(B.D.pos.filter(p => p.status === 'Ordered').length) }] }) + `
  <div class="content"><div class="card"><div class="tools">${U.tabs([['stock', 'Stock'], ['suppliers', 'Suppliers'], ['orders', 'Purchase orders']], tab)}${U.searchBox('ss', ss, 'Search')}</div>${body}</div></div>`;
  U.bindTabs(root, t => { tab = t; again(); });
  U.bindSearch(root, 'ss', v => { ss = v; U.filterRows(root, v); }); U.filterRows(root, ss);
  U.rowClicks(root, id => tab === 'orders' ? openPO(id, again) : U.edit({ title: 'Edit', fields: tab === 'stock' ? PFIELDS() : SFIELDS, rec: B.get(tab === 'stock' ? 'products' : 'suppliers', id), coll: tab === 'stock' ? 'products' : 'suppliers', wide: true, onSave: again }));
  U.$('.add', root).onclick = () => tab === 'orders' ? editPO(null, again) : U.edit({ title: add, fields: tab === 'stock' ? PFIELDS() : SFIELDS, coll: tab === 'stock' ? 'products' : 'suppliers', wide: true, onSave: again });
};

})();