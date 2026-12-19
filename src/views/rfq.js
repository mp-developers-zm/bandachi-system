/* views/rfq */
(()=>{
/* Supplier prices: ask several suppliers to quote the same items, put their prices side by side,
   see the cheapest for each item and overall, then turn the best one into a purchase order */
const U = B.ui, E = B.esc, X = B.x;

const FIELDS = () => [{ k: 'title', l: 'What it is for', req: true, wide: true, ph: 'e.g. Drill rods for the Kansanshi tender' }, { k: 'due', l: 'Replies needed by', t: 'date', d: B.addDays(B.today(), 3) },
  { k: 'tender', l: 'Tender (if any)', t: 'sel', o: () => [['', 'None'], ...B.D.tenders.map(t => [t.id, t.title])] }];

const editItems = (q, again) => {
  const row = (it = {}) => `<div class="rq-it"><input class="d" placeholder="Item" value="${E(it.desc || '')}" list="rq-prod" aria-label="Item"><input class="q" inputmode="decimal" placeholder="Qty" value="${E(it.qty || '')}" aria-label="Quantity"><input type="hidden" class="i" value="${E(it.id || '')}"><button class="btn icon ghost sm rm" aria-label="Remove item">${B.ic('x')}</button></div>`;
  const sh = U.sheet({ title: q.id ? `Change ${q.no}` : 'Ask suppliers for prices', wide: true, body: U.form(FIELDS(), q) + `<h3 style="margin:20px 0 8px">Items</h3><div class="rq-items">${(q.items?.length ? q.items : [{}]).map(row).join('')}</div><button class="btn ghost sm ad">${B.ic('plus')}Add an item</button>
    <datalist id="rq-prod">${B.D.products.map(p => `<option value="${E(p.name)}">`).join('')}</datalist>
    <h3 style="margin:20px 0 8px">Suppliers to ask</h3><div class="chips">${B.D.suppliers.map(s => `<button class="chip sp ${(q.quotes || []).some(x => x.supplier === s.id) ? 'on' : ''}" data-s="${s.id}">${E(s.name)}</button>`).join('')}</div>`,
    foot: `<span class="sp"></span><button class="btn cancel">Cancel</button><button class="btn dark sv">Save</button>` });
  const box = U.$('.rq-items', sh.el), bind = () => U.$$('.rm', box).forEach(b => (b.onclick = () => { b.parentElement.remove(); }));
  bind();
  U.$('.ad', sh.el).onclick = () => { box.insertAdjacentHTML('beforeend', row()); bind(); U.$$('.d', box).at(-1).focus(); };
  U.$$('.sp', sh.el).forEach(b => (b.onclick = () => b.classList.toggle('on')));
  U.$('.cancel', sh.el).onclick = sh.close;
  U.$('.sv', sh.el).onclick = () => {
    const o = U.read(sh.el, FIELDS(), { ...q }); if (!o) return;
    o.items = U.$$('.rq-it', box).map(r => ({ id: U.$('.i', r).value || 'i' + B.uid(), desc: U.$('.d', r).value.trim(), qty: B.n(U.$('.q', r).value) })).filter(i => i.desc && i.qty > 0);
    if (!o.items.length) return U.toast('Add at least one item with a quantity');
    const picked = U.$$('.sp.on', sh.el).map(b => b.dataset.s); if (picked.length < 2) return U.toast('Pick at least two suppliers to compare');
    o.quotes = picked.map(s => (q.quotes || []).find(x => x.supplier === s) || { supplier: s, prices: {}, days: '' });
    if (!o.id) { o.no = 'RFQ-' + B.pad(B.next('rfq'), 4); o.date = B.today(); o.status = 'Waiting'; }
    B.put('rfqs', o); B.log(`Price request ${o.no} saved`); sh.close(); again(); openRfq(o.id, again);
  };
};

const prices = (q, s, again) => {
  const sp = B.get('suppliers', s.supplier) || {};
  const sh = U.sheet({ title: `${sp.name || 'Supplier'}'s prices`, body: `<div class="form">${(q.items || []).map(it => `<div class="f wide"><label for="p_${E(it.id)}">${E(it.desc)} · ${E(it.qty)} needed (K each)</label><input id="p_${E(it.id)}" inputmode="decimal" value="${E(s.prices?.[it.id] ?? '')}"></div>`).join('')}
    <div class="f"><label for="p_days">Delivery (days)</label><input id="p_days" inputmode="numeric" value="${E(s.days ?? '')}"></div><div class="f"><label for="p_note">Note</label><input id="p_note" value="${E(s.note || '')}"></div></div>`,
    foot: `<span class="sp"></span><button class="btn cancel">Cancel</button><button class="btn dark sv">Save prices</button>` });
  U.$('.cancel', sh.el).onclick = sh.close;
  U.$('.sv', sh.el).onclick = () => {
    s.prices = Object.fromEntries((q.items || []).map(it => { const v = U.$('#p_' + CSS.escape(it.id), sh.el).value.trim(); return [it.id, v === '' ? '' : B.n(v)]; }));
    s.days = U.$('#p_days', sh.el).value.trim(); s.note = U.$('#p_note', sh.el).value.trim();
    if (q.status === 'Waiting' && q.quotes.filter(x => Object.values(x.prices || {}).some(v => v !== '')).length >= 2) q.status = 'Comparing';
    B.save(); B.log(`Prices from ${sp.name} added to ${q.no}`); sh.close(); again(); openRfq(q.id, again);
  };
};

const order = async (q, again) => {
  const best = X.rfqBest(q); if (!best) return;
  const sp = B.get('suppliers', best.sup);
  if (!(await U.dialog({ title: `Order from ${sp?.name}?`, text: `This makes a draft purchase order for ${B.money(best.total)}. Nothing is sent to the supplier.`, ok: 'Make the order' }))) return;
  const s = q.quotes.find(x => x.supplier === best.sup);
  const po = B.put('pos', { no: 'PO-' + B.pad(B.next('po'), 4), date: B.today(), supplier: best.sup, status: 'Draft', tender: q.tender || '', rfq: q.id,
    lines: q.items.map(it => ({ product: B.D.products.find(p => p.name === it.desc)?.id || '', desc: it.desc, qty: it.qty, cost: B.n(s.prices[it.id]) })) });
  q.status = 'Ordered'; q.po = po.id; B.save(); B.log(`Purchase order ${po.no} made from ${q.no}`);
  U.success('Purchase order made', `${po.no} for ${sp?.name} is in Stock and buying as a draft.`); again();
};

const openRfq = (id, again) => {
  const q = B.get('rfqs', id); if (!q) return;
  const tots = X.rfqTotals(q), best = X.rfqBest(q), sup = s => B.get('suppliers', s)?.name || 'Supplier';
  const sh = U.sheet({ title: `${q.no} · ${q.title}`, wide: true, body: `<p class="muted" style="margin-top:0">Replies needed by ${E(B.d(q.due))}${q.tender ? ` · for ${E(B.name('tenders', q.tender, 'title'))}` : ''}. The cheapest price for each item is marked.</p>
    <div class="tw"><table class="rq-grid"><thead><tr><th>Item</th><th class="r">Qty</th>${q.quotes.map(s => `<th class="r"><button class="btn sm ghost ep" data-s="${E(s.supplier)}">${E(sup(s.supplier))}</button></th>`).join('')}</tr></thead>
    <tbody>${q.items.map(it => { const c = X.cheapest(q, it.id); return `<tr><td><b>${E(it.desc)}</b></td><td class="r num">${E(it.qty)}</td>${q.quotes.map(s => { const p = s.prices?.[it.id]; return `<td class="r num ${c && c.sup === s.supplier ? 'best' : ''}">${p === '' || p == null ? '<span class="faint">—</span>' : B.money(p)}</td>`; }).join('')}</tr>`; }).join('')}</tbody>
    <tfoot><tr><td><b>Total</b></td><td></td>${tots.map(t => `<td class="r num ${best && best.sup === t.sup ? 'best' : ''}"><b>${t.total ? B.money(t.total) : '—'}</b>${t.missing ? `<small>${t.missing} missing</small>` : ''}${t.days ? `<small>${E(t.days)} days</small>` : ''}</td>`).join('')}</tr></tfoot></table></div>
    ${best ? `<p style="margin:14px 0 0"><b>${E(sup(best.sup))}</b> is cheapest overall at ${B.money(best.total)}${tots.filter(t => !t.missing && t.total > best.total).map(t => `, ${B.money(t.total - best.total)} less than ${E(sup(t.sup))}`).slice(0, 1).join('')}.</p>` : '<p class="muted">Add prices from at least one supplier for every item to compare totals.</p>'}`,
    foot: `<button class="btn ghost ed">${B.ic('edit')}Change</button><button class="btn ghost pr">${B.ic('print')}Request to print</button><span class="sp"></span>${q.po ? `<a class="btn ghost" href="#stock">Order ${E(B.name('pos', q.po, 'no'))} made</a>` : best ? `<button class="btn pri od">${B.ic('cart')}Order from ${E(sup(best.sup))}</button>` : ''}` });
  U.$$('.ep', sh.el).forEach(b => (b.onclick = () => { sh.close(); prices(q, q.quotes.find(x => x.supplier === b.dataset.s), again); }));
  U.$('.ed', sh.el).onclick = () => { sh.close(); editItems(q, again); };
  U.$('.pr', sh.el).onclick = () => U.menu(U.$('.pr', sh.el), q.quotes.map(s => ({ label: sup(s.supplier), icon: 'print', fn: () => B.print(B.doc('rfq', { ...q, sup: B.get('suppliers', s.supplier) })) })));
  U.$('.od', sh.el)?.addEventListener('click', () => { sh.close(); order(q, again); });
};

B.views.rfq = (root, arg) => {
  const again = () => B.views.rfq(root), list = [...B.D.rfqs].sort((a, b) => b.date.localeCompare(a.date));
  const saved = list.filter(q => q.status === 'Ordered').reduce((t, q) => { const tt = X.rfqTotals(q).filter(x => !x.missing && x.total).map(x => x.total); return t + (tt.length > 1 ? Math.max(...tt) - Math.min(...tt) : 0); }, 0);
  root.innerHTML = U.band({ title: 'Supplier prices', sub: 'Ask several suppliers for the same items and buy from the best one.', acts: `<button class="btn white add">${B.ic('plus')}Ask for prices</button>`,
    figs: [{ l: 'Waiting for prices', v: String(list.filter(q => q.status === 'Waiting').length) }, { l: 'Ready to compare', v: String(list.filter(q => q.status === 'Comparing').length) }, { l: 'Ordered', v: String(list.filter(q => q.status === 'Ordered').length) }, { l: 'Saved by comparing', v: B.kshort(saved) }] }) + `
  <div class="content"><div class="card">${U.table([{ l: 'Request', v: q => `<b>${E(q.no)} · ${E(q.title)}</b><span class="sub">${q.items.length} items · ${q.quotes.length} suppliers</span>` }, { l: 'Replies by', v: q => B.d(q.due) },
    { l: 'Best total', r: 1, v: q => { const b = X.rfqBest(q); return b ? `${B.money(b.total)}<span class="sub">${E(B.name('suppliers', b.sup))}</span>` : '—'; } }, { l: '', v: q => U.pill(q.status, q.status === 'Ordered' ? 'ok' : q.status === 'Comparing' ? 'blue' : B.daysTo(q.due) < 0 ? 'warn' : '') }], list, 'No price requests yet.')}</div></div>`;
  U.rowClicks(root, id => openRfq(id, again));
  U.$('.add', root).onclick = () => editItems({}, again);
  if (arg && B.get('rfqs', arg)) openRfq(arg, again);
};

})();