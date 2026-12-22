/* views/orders */
(()=>{
/* Orders: staff draft an order, send it for approval, and the admin's approval turns it into a sale (an invoice).
   Each order keeps its documents and photos, a stock check, a needed-by date with delivery, and a history with notes. */
const U = B.ui, E = B.esc, C = B.calc;
const O = B.orders = {};
let tab = '', qs = '', side = 'client', sf = 'all';
const KIND = { Draft: '', Waiting: 'warn', Approved: 'ok', Rejected: 'bad', Cancelled: '' };
const SHOW = { Draft: 'Draft', Waiting: 'Waiting for approval', Approved: 'Approved, sale made', Rejected: 'Sent back', Cancelled: 'Cancelled' };
const isImg = f => /^image\/(jpeg|png|webp|gif)$/.test(f?.type || '');
const who = id => B.get('users', id)?.name || 'Someone';
const S = () => B.D.settings;

O.waiting = () => B.D.orders.filter(o => o.status === 'Waiting');
O.late = o => !!o.need && o.need < B.today() && !o.delivered && ['Draft', 'Waiting', 'Approved'].includes(o.status);
// lines from stock asking for more than is on the shelf
O.short = o => (o.lines || []).filter(l => l.product).map(l => ({ l, p: B.get('products', l.product) })).filter(x => x.p && B.n(x.l.qty) > B.n(x.p.stock));
const note = (o, t) => { (o.log = o.log || []).push({ at: new Date().toISOString(), by: B.session || '', t }); };
const canEdit = o => B.isAdmin() || ['Draft', 'Waiting', 'Rejected'].includes(o.status);

const FIELDS = [
  { t: 'h', l: 'Client and dates' },
  { k: 'client', l: 'Client', t: 'sel', o: U.refOpts('clients'), req: true },
  { k: 'ref', l: 'Their order (PO) number' },
  { k: 'date', l: 'Order date', t: 'date', req: true },
  { k: 'need', l: 'Needed by', t: 'date', hint: 'The order shows as late after this date until it is delivered.' },
  { k: 'division', l: 'Part of the business', t: 'sel', o: ['Supply', 'Logistics', 'Projects'] },
  { k: 'title', l: 'What it is for', ph: 'e.g. Drill rods for Konkola', wide: true },
  { k: 'vat', l: `Add VAT`, t: 'check', wide: true },
  { k: 'files', l: 'Documents and photos', t: 'files', wide: true, hint: 'The client\'s purchase order, drawings, photos of the goods. Photos, PDFs, Word or Excel, up to 10 MB each.' }
];

// make or change an order
O.edit = (rec, after = () => {}) => {
  const isNew = !rec?.id, r = rec ? structuredClone(rec) : {};
  if (isNew) Object.assign(r, { date: B.today(), division: 'Supply', vat: S().vatDefault, lines: [{}], files: [], ...r });
  if (!r.lines?.length) r.lines = [{}];
  const stockOpts = B.D.products.map(p => `<option value="${E(p.id)}">${E(p.name)} · ${B.fmt(p.stock, 0)} in stock · K${B.fmt(p.price)}</option>`).join('');
  const body = `${U.form(FIELDS, r)}<h4 class="fsec" style="margin:22px 0 10px">What they ordered</h4><div class="lines">${r.lines.map(B.lineRow).join('')}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn sm addl">${B.ic('plus')}Add a line</button>${B.D.products.length ? `<select class="addp" aria-label="Add from stock" style="max-width:300px;height:36px;border-radius:10px"><option value="">Add from stock…</option>${stockOpts}</select>` : ''}</div>
    <div class="ord-short note warn" hidden style="margin-top:12px"></div>
    <div class="totals" style="margin-top:16px"><span class="tsub"></span><span class="tvat"></span><b class="ttot num"></b></div>
    <div style="margin-top:16px">${U.form([{ k: 'memo', l: 'Note with this change (shows in the order history)', wide: true }], {})}</div>`;
  const admin = B.isAdmin();
  const sh = U.sheet({ title: isNew ? 'New order' : `Edit order ${r.no}`, wide: true, body,
    foot: `<button class="btn ghost newc">${B.ic('plus')}New client</button><span class="sp"></span><button class="btn cancel">Cancel</button><button class="btn draft">Save as draft</button><button class="btn dark send">${admin ? 'Approve and make the sale' : 'Send for approval'}</button>` });
  const el = sh.el, box = U.$('.lines', el);
  const readLines = () => U.$$('.lrow', el).map(row => ({ desc: U.$('.ld', row).value.trim(), detail: U.$('.lx', row).value.trim(), qty: B.n(U.$('.lq', row).value), price: B.n(U.$('.lp', row).value), unit: row.dataset.unit, product: row.dataset.product || undefined })).filter(l => l.desc || l.price);
  const sum = () => {
    U.$$('.lrow', el).forEach(row => (U.$('.tot', row).textContent = B.fmt(B.n(U.$('.lq', row).value) * B.n(U.$('.lp', row).value))));
    const t = C.totals({ lines: readLines(), vat: U.$('#f_vat', el).checked });
    U.$('.tsub', el).textContent = `Subtotal K${B.fmt(t.sub)}`; U.$('.tvat', el).textContent = t.vat ? `VAT K${B.fmt(t.vat)}` : 'No VAT'; U.$('.ttot', el).textContent = `K${B.fmt(t.total)}`;
    const sh2 = O.short({ lines: readLines() }), w = U.$('.ord-short', el);
    w.hidden = !sh2.length; w.innerHTML = sh2.length ? `<b>Not enough in stock:</b> ${sh2.map(x => `${E(x.p.name)} (ordered ${B.fmt(x.l.qty, 0)}, ${B.fmt(x.p.stock, 0)} in stock)`).join('; ')}` : '';
  };
  el.addEventListener('input', sum); el.addEventListener('change', sum);
  el.addEventListener('click', e => { const rm = e.target.closest('.lrm'); if (rm) { rm.closest('.lrow').remove(); if (!U.$('.lrow', el)) box.insertAdjacentHTML('beforeend', B.lineRow()); sum(); } });
  U.$('.addl', el).onclick = () => { box.insertAdjacentHTML('beforeend', B.lineRow()); U.$('.lrow:last-child .ld', box).focus(); };
  const ap = U.$('.addp', el);
  if (ap) ap.onchange = () => { const p = B.get('products', ap.value); if (!p) return; const first = U.$('.lrow', el); if (first && !U.$('.ld', first).value && !U.$('.lp', first).value) first.remove(); box.insertAdjacentHTML('beforeend', B.lineRow({ desc: p.name, detail: p.sku, qty: 1, unit: p.unit, price: p.price, product: p.id })); ap.value = ''; sum(); };
  U.$('.newc', el).onclick = () => B.clientSheet(null, c => { if (!c) return; const sel = U.$('#f_client', el); sel.insertAdjacentHTML('beforeend', `<option value="${E(c.id)}">${E(c.name)}</option>`); sel.value = c.id; });
  U.$('.cancel', el).onclick = sh.close;
  const save = async send => {
    const o = U.read(el, FIELDS, r); if (!o) return;
    o.lines = readLines();
    if (send && !o.lines.length) { U.shake(box); U.toast('Add at least one line before sending the order'); return; }
    const memo = (U.$('#f_memo', el)?.value || '').trim();
    if (isNew) { o.no = 'ORD-' + B.pad(B.next('order'), 4); o.by = B.session || ''; note(o, 'Order started'); }
    if (memo) note(o, memo);
    if (send && admin) { sh.close(); return O.approve(o, after); }
    o.status = send ? 'Waiting' : 'Draft';
    if (!isNew) note(o, send ? 'Sent for approval' : 'Changed and kept as a draft'); else if (send) note(o, 'Sent for approval');
    delete o.reason;
    B.put('orders', o); B.log(`Order ${o.no} ${send ? 'sent for approval' : 'saved as a draft'}`);
    sh.close(); after(); U.toast(send ? `Order ${o.no} sent to the admin for approval` : `Order ${o.no} saved in Drafts`);
    O.open(o.id, after);
  };
  U.$('.draft', el).onclick = () => save(false);
  U.$('.send', el).onclick = () => save(true);
  sum();
};

// the admin approves: the order becomes a sale (an invoice), and stock goes down
O.approve = async (o, after = () => {}) => {
  if (!B.isAdmin()) return;
  const short = O.short(o);
  if (short.length && !(await U.dialog({ title: 'Not enough in stock', text: `${short.map(x => `${x.p.name}: ordered ${B.fmt(x.l.qty, 0)}, ${B.fmt(x.p.stock, 0)} in stock`).join('. ')}. Approve and make the sale anyway?`, ok: 'Approve anyway' }))) { if (!B.get('orders', o.id)) { o.status = 'Draft'; B.put('orders', o); after(); } return; }
  const n = 'INV-' + B.next('invoice'), cl = B.get('clients', o.client);
  const iv = B.put('invoices', { no: n, date: B.today(), due: B.addDays(B.today(), cl?.terms || S().payDays), client: o.client, division: o.division, vat: o.vat, order: o.id, quote: o.quote, title: o.title || `Order ${o.no}`, ref: o.ref, lines: structuredClone(o.lines || []), by: B.me()?.name || S().preparedBy });
  (o.lines || []).filter(l => l.product).forEach(l => { const p = B.get('products', l.product); if (p) p.stock = B.n(p.stock) - B.n(l.qty); });
  if (o.quote) { const q = B.get('quotes', o.quote); if (q) { q.status = 'Invoiced'; q.invoice = iv.id; } }
  Object.assign(o, { status: 'Approved', invoice: iv.id, approvedBy: B.session || '', approvedAt: new Date().toISOString() }); delete o.reason;
  note(o, `Approved. Sale made: invoice ${n}`);
  B.put('orders', o); B.save(); B.log(`Order ${o.no} approved and turned into invoice ${n}`);
  after(); U.toast(`Order ${o.no} approved. Invoice ${n} made.`);
  B.openDoc('invoice', iv.id, after);
};

O.reject = async (o, after) => {
  const v = await U.dialog({ title: `Send ${o.no} back?`, ok: 'Send back', danger: true, html: `<div class="form"><div class="f wide"><label for="oRs">What needs changing</label><input id="oRs" placeholder="e.g. Price for line 2 is too low"></div></div>` });
  if (!v) return;
  o.status = 'Rejected'; o.reason = (v.oRs || '').trim(); note(o, `Sent back${o.reason ? ': ' + o.reason : ''}`);
  B.put('orders', o); B.log(`Order ${o.no} sent back`); after(); O.open(o.id, after);
};

// start an order from a quotation the client accepted
O.fromQuote = (q, after = () => {}) => {
  const open = B.D.orders.find(o => o.quote === q.id && o.status !== 'Cancelled');
  if (open) { U.toast(`Order ${open.no} was already made from this quotation`); return O.open(open.id, after); }
  O.edit({ client: q.client, quote: q.id, ref: q.ref, division: q.division, vat: q.vat, title: q.label || (q.from ? `${q.from} to ${q.to}` : ''), lines: structuredClone(q.lines || []), files: [] }, after);
};

const thumbs = (el, files) => files.forEach((f, i) => {
  const img = U.$(`.ogal img[data-i="${i}"]`, el); if (!img) return;
  if (f.sb) B.supa?.download(f.sb).then(b => { img.src = URL.createObjectURL(b); }).catch(() => { img.alt = 'Photo not reachable offline'; });
  else { const s = B.fileSrc?.(f); if (s) img.src = s; }
});

// what we are buying from suppliers for this order, the old prices, and the expected profit
const buying = o => {
  if (!B.prices) return '';
  const sq = B.D.squotes.filter(q => q.order === o.id), po = B.D.pos.filter(p => p.order === o.id);
  const cost = (o.lines || []).map(l => { const p = po.flatMap(x => x.lines || []).find(x => (x.product && x.product === l.product) || String(x.desc || '').toLowerCase() === String(l.desc || '').toLowerCase()); const last = B.prices.last(l.desc, l.product); return { l, each: p ? B.n(p.cost) : last?.price, last }; });
  const known = cost.filter(c => c.each > 0), sale = C.totals({ lines: o.lines || [], vat: false }).total, buy = known.reduce((s, c) => s + B.n(c.l.qty) * c.each, 0) + po.reduce((s, p) => s + B.n(p.freight) + B.n(p.duty) + B.n(p.clearing), 0);
  const money = B.isAdmin() || B.sees('money');
  return `<h4 class="fsec" style="margin:20px 0 8px">Buying for this order</h4>
    ${U.table([{ l: 'Item', v: c => `<b>${E(c.l.desc)}</b>` }, { l: 'We sell at', r: 1, v: c => B.money(c.l.price) }, { l: 'Last bought at', r: 1, v: c => c.last ? `${B.money(c.last.price)}<span class="sub">${E(B.name('suppliers', c.last.supplier))} · ${B.d(c.last.date)}</span>` : '<span class="muted">No price yet</span>' }], cost, '')}
    ${money && known.length ? `<p class="note ${sale - buy < 0 ? 'bad' : ''}" style="margin-top:10px">Expected profit: <b>${B.money(sale - buy)}</b> on ${known.length === cost.length ? 'all items' : `${known.length} of ${cost.length} items`} (selling ${B.money(sale)}, buying about ${B.money(buy)} before VAT, with freight, duty and clearing on imports).</p>` : ''}
    <div class="list" style="margin-top:10px">${sq.map(q => `<button class="li osq" data-id="${E(q.id)}"><span class="ic">${B.ic('quote')}</span><span class="t"><b>Quotation from ${E(B.name('suppliers', q.supplier))}</b><span>${E(q.ref || q.no)} · ${B.d(q.date)} · ${E(q.status)}</span></span></button>`).join('')}${po.map(p => `<button class="li opo" data-id="${E(p.id)}"><span class="ic">${B.ic('cart')}</span><span class="t"><b>${E(p.no)} to ${E(B.name('suppliers', p.supplier))}</b><span>${B.d(p.date)} · ${E(p.status)} · ${E(B.poOrigin ? B.poOrigin(p) : '')}${p.eta && p.status !== 'Received' ? ' · due ' + B.d(p.eta) : ''}</span></span></button>`).join('')}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn sm brq">${B.ic('plus')}Record a supplier quotation</button><button class="btn sm bpo">${B.ic('cart')}Order from a supplier</button></div>`;
};

// look at one order
O.open = (id, after = () => {}) => {
  const o = B.get('orders', id); if (!o) return;
  const t = C.totals(o), files = o.files || [], pics = files.map((f, i) => [f, i]).filter(([f]) => isImg(f)), docs = files.map((f, i) => [f, i]).filter(([f]) => !isImg(f));
  const short = o.status === 'Approved' ? [] : O.short(o), admin = B.isAdmin(), iv = o.invoice && B.get('invoices', o.invoice);
  const body = `${o.status === 'Rejected' && o.reason ? `<div class="note bad" style="margin-bottom:14px"><b>Sent back by the admin:</b> ${E(o.reason)}</div>` : ''}
    ${short.length ? `<div class="note warn" style="margin-bottom:14px"><b>Not enough in stock:</b> ${short.map(x => `${E(x.p.name)} (ordered ${B.fmt(x.l.qty, 0)}, ${B.fmt(x.p.stock, 0)} in stock)`).join('; ')}</div>` : ''}
    ${U.dl([['Status', U.pill(SHOW[o.status] || o.status, KIND[o.status])], ['Client', E(B.name('clients', o.client))], o.ref && ['Their order number', E(o.ref)], ['Order date', B.d(o.date)],
      o.need && ['Needed by', `${B.d(o.need)}${O.late(o) ? ' ' + U.pill('Late', 'bad') : ''}`], o.delivered && ['Delivered', B.d(o.delivered)], o.title && ['For', E(o.title)],
      o.quote && ['From quotation', E(B.get('quotes', o.quote)?.no || '—')], iv && ['Sale', `Invoice ${E(iv.no)}`], ['Made by', E(who(o.by))]])}
    <h4 class="fsec" style="margin:20px 0 8px">What they ordered</h4>
    ${U.table([{ l: 'Item', v: l => `<b>${E(l.desc)}</b>${l.detail ? `<span class="sub">${E(l.detail)}</span>` : ''}` }, { l: 'Qty', r: 1, v: l => B.fmt(l.qty, 0) }, { l: 'Price', r: 1, v: l => B.money(l.price) }, { l: 'Amount', r: 1, v: l => B.money(B.n(l.qty) * B.n(l.price)) }], o.lines || [], 'No lines yet.')}
    <div class="totals" style="margin-top:10px"><span>Subtotal ${B.money(t.sub)}</span><span>${t.vat ? 'VAT ' + B.money(t.vat) : 'No VAT'}</span><b class="num">${B.money(t.total)}</b></div>
    <h4 class="fsec" style="margin:20px 0 8px">Photos</h4>${pics.length ? `<div class="ogal">${pics.map(([f, i]) => `<button class="ogp" data-f="${i}" aria-label="Open ${E(f.name)}"><img data-i="${i}" alt="${E(f.name)}"></button>`).join('')}</div>` : '<p class="muted">No photos yet.</p>'}
    <h4 class="fsec" style="margin:20px 0 8px">Documents</h4>${docs.length ? `<div class="list">${docs.map(([f, i]) => `<button class="li ogd" data-f="${i}"><span class="ic">${B.ic('doc')}</span><span class="t"><b>${E(f.name)}</b><span>${E(B.logi?.kind?.(f) || 'File')}</span></span></button>`).join('')}</div>` : '<p class="muted">No documents yet.</p>'}
    <div style="margin-top:10px"><div data-att><input type="hidden" value="[]">${U.attach([])}</div></div>
    ${buying(o)}
    <h4 class="fsec" style="margin:20px 0 8px">History and notes</h4>
    <div class="otl">${[...(o.log || [])].reverse().map(x => `<div class="oti"><b>${E(x.t)}</b><span class="muted">${E(who(x.by))} · ${B.dt ? B.dt(x.at) : B.d(x.at.slice(0, 10))}</span></div>`).join('') || '<p class="muted">Nothing yet.</p>'}</div>
    <div class="onote" style="display:flex;gap:8px;margin-top:10px"><input class="onote-t" placeholder="Add a note, e.g. Client called to confirm" style="flex:1"><button class="btn onote-b">Add note</button></div>`;
  const acts = [];
  const go = fn => () => { sh.close(); fn(); };
  if (canEdit(o) && o.status !== 'Cancelled') acts.push({ label: 'Edit', icon: 'edit', fn: go(() => O.edit(o, after)) });
  if (o.status === 'Approved' && !o.delivered) acts.push({ label: 'Mark delivered', icon: 'truck', fn: () => { o.delivered = B.today(); note(o, 'Delivered to the client'); B.put('orders', o); B.log(`Order ${o.no} delivered`); sh.close(); after(); O.open(o.id, after); } });
  if (iv) acts.push({ label: `Open invoice ${iv.no}`, icon: 'invoice', fn: go(() => B.openDoc('invoice', iv.id, after)) });
  acts.push({ label: 'Copy as a new order', icon: 'copy', fn: go(() => { const n = structuredClone(o); ['id', 'no', 'status', 'invoice', 'log', 'reason', 'delivered', 'approvedBy', 'approvedAt', 'quote', 'by'].forEach(k => delete n[k]); n.date = B.today(); n.need = ''; O.edit(n, after); }) });
  if (['Draft', 'Waiting', 'Rejected'].includes(o.status)) acts.push({ label: 'Cancel this order', icon: 'x', fn: async () => { if (await U.dialog({ title: `Cancel ${o.no}?`, text: 'It stays in the list marked as cancelled.', ok: 'Cancel order', cancel: 'Keep it', danger: true })) { o.status = 'Cancelled'; note(o, 'Cancelled'); B.put('orders', o); B.log(`Order ${o.no} cancelled`); sh.close(); after(); } } });
  const main = o.status === 'Waiting' && admin ? `<button class="btn rej">Send back</button><button class="btn dark apv">${B.ic('check')}Approve and make the sale</button>`
    : ['Draft', 'Rejected'].includes(o.status) ? (admin ? `<button class="btn dark apv">${B.ic('check')}Approve and make the sale</button>` : `<button class="btn dark snd">Send for approval</button>`) : '';
  const sh = U.sheet({ title: `Order ${o.no}`, wide: true, body, foot: `<button class="btn ghost more-b">${B.ic('dots')}More</button><span class="sp"></span>${main}` });
  const el = sh.el;
  thumbs(el, files);
  U.$('.more-b', el).onclick = e => U.menu(e.currentTarget, acts);
  const blines = () => (o.lines || []).map(l => ({ desc: l.desc, product: l.product, qty: l.qty, price: B.prices.last(l.desc, l.product)?.price, cost: B.prices.last(l.desc, l.product)?.price }));
  const back = () => { after(); O.open(o.id, after); };
  U.$('.brq', el)?.addEventListener('click', () => { sh.close(); B.squoteEdit({ order: o.id, lines: blines() }, back); });
  U.$('.bpo', el)?.addEventListener('click', () => { sh.close(); B.poEdit({ order: o.id, lines: blines() }, back); });
  el.addEventListener('click', e => { const q = e.target.closest('.osq'), p = e.target.closest('.opo'); if (q) { sh.close(); B.squoteOpen(q.dataset.id, back); } if (p) { sh.close(); B.openPO(p.dataset.id, back); } });
  el.addEventListener('click', e => { const b = e.target.closest('.ogp, .ogd'); if (b) { const f = files[+b.dataset.f]; B.viewFile(f, f.name || 'File'); } });
  // files added here are saved on the order straight away
  const hid = U.$('[data-att] input[type=hidden]', el);
  hid.addEventListener('change', () => { let add = []; try { add = JSON.parse(hid.value || '[]'); } catch {} if (!add.length) return; o.files = [...(o.files || []), ...add].slice(0, 24); note(o, `Added ${add.length === 1 ? add[0].name : add.length + ' files'}`); B.put('orders', o); sh.close(); after(); O.open(o.id, after); U.toast('Saved on the order'); });
  const addNote = () => { const i = U.$('.onote-t', el), v = i.value.trim(); if (!v) return; note(o, v); B.put('orders', o); sh.close(); O.open(o.id, after); };
  U.$('.onote-b', el).onclick = addNote; U.$('.onote-t', el).onkeydown = e => { if (e.key === 'Enter') addNote(); };
  U.$('.apv', el)?.addEventListener('click', go(() => O.approve(o, after)));
  U.$('.rej', el)?.addEventListener('click', go(() => O.reject(o, after)));
  U.$('.snd', el)?.addEventListener('click', () => { if (!(o.lines || []).length) return U.toast('Add at least one line first'); o.status = 'Waiting'; delete o.reason; note(o, 'Sent for approval'); B.put('orders', o); B.log(`Order ${o.no} sent for approval`); sh.close(); after(); U.toast(`Order ${o.no} sent to the admin`); });
};

// supply orders: what we ordered from suppliers, in Zambia or from outside the country
const supplyView = (root, again) => {
  const imp = p => p.origin === 'import', tot = p => (p.lines || []).reduce((s, l) => s + B.n(l.qty) * B.n(l.cost), 0), land = p => B.n(p.freight) + B.n(p.duty) + B.n(p.clearing);
  const all = [...B.D.pos].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const late = p => imp(p) && p.eta && p.eta < B.today() && p.status !== 'Received';
  const open = all.filter(p => p.status !== 'Received'), way = all.filter(p => imp(p) && p.status !== 'Received');
  const list = all.filter(p => sf === 'all' || (sf === 'draft' && p.status === 'Draft') || (sf === 'open' && p.status === 'Ordered') || (sf === 'local' && !imp(p)) || (sf === 'import' && imp(p)) || (sf === 'way' && imp(p) && p.status !== 'Received') || (sf === 'got' && p.status === 'Received'));
  root.innerHTML = U.band({ title: 'Orders', sub: 'Client orders and supply orders: what clients ordered from us, and what we ordered from suppliers in Zambia and outside the country to supply it.', acts: `<button class="btn white add">${B.ic('plus')}New supply order</button>`,
    figs: [{ l: 'Supply orders not received', v: String(open.length), s: B.kshort(open.reduce((s, p) => s + tot(p) + land(p), 0)) }, { l: 'In Zambia', v: String(all.filter(p => !imp(p)).length) }, { l: 'Imported', v: String(all.filter(imp).length) }, { l: 'Imports on the way', v: String(way.length), s: way.filter(late).length ? `${way.filter(late).length} late` : '', hot: way.some(late) }] }) + `
  <div class="content"><div class="tools bare">${U.tabs([['client', 'Client orders'], ['supply', 'Supply orders']], 'supply')}</div><div class="card"><div class="tools"><div class="chips">${[['all', 'All'], ['draft', 'Drafts'], ['open', 'Ordered'], ['local', 'In Zambia'], ['import', 'Imported'], ['way', 'Imports on the way'], ['got', 'Received']].map(([k, l]) => `<button class="chip ${k === sf ? 'on' : ''}" data-sf="${k}">${l}</button>`).join('')}</div>${U.searchBox('ss', qs, 'Search supply orders')}</div>
  ${U.table([{ l: 'Order', v: p => `<b>${E(p.no)}</b><span class="sub">${p.client || p.order ? 'for ' + E(B.name('clients', p.client || B.get('orders', p.order)?.client)) : 'for stock'}${p.order ? ' · ' + E(B.name('orders', p.order, 'no')) : ''}</span>` }, { l: 'Supplier', v: p => `${E(B.name('suppliers', p.supplier))}<span class="sub">${E((p.lines || []).map(l => B.get('products', l.product)?.name || l.desc).filter(Boolean).slice(0, 2).join(', '))}</span>` },
    { l: 'From', v: p => imp(p) ? `${U.pill('Imported', 'warn')}<span class="sub">${E([p.country, p.ship].filter(Boolean).join(' · '))}</span>` : U.pill('In Zambia', 'ok') },
    { l: 'Date', v: p => `${B.d(p.date)}${imp(p) && p.eta && p.status !== 'Received' ? `<span class="sub">${late(p) ? '<b style="color:var(--bad)">late,</b> ' : ''}due ${B.d(p.eta)}</span>` : ''}` },
    { l: 'Total', r: 1, v: p => `${B.money(tot(p))}${land(p) ? `<span class="sub">landed ${B.money(tot(p) + land(p))}</span>` : ''}` }, { l: 'Status', v: p => U.pill(p.status, p.status === 'Received' ? 'ok' : p.status === 'Ordered' ? 'warn' : '') }], list, 'No supply orders here.')}</div></div>`;
  U.bindTabs(root, t => { side = t; again(); });
  U.$$('[data-sf]', root).forEach(b => (b.onclick = () => { sf = b.dataset.sf; again(); }));
  U.bindSearch(root, 'ss', v => { qs = v; U.filterRows(root, v); }); U.filterRows(root, qs);
  U.rowClicks(root, id => B.openPO(id, again));
  U.$('.add', root).onclick = () => B.poEdit(null, again);
};

B.views.orders = (root, arg) => {
  if (arg === 'supply') side = 'supply';
  if (side === 'supply' && !(arg && B.get('orders', arg))) return supplyView(root, () => B.views.orders(root));
  const again = () => B.views.orders(root), all = [...B.D.orders].sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.no).localeCompare(String(a.no)));
  const wait = all.filter(o => o.status === 'Waiting'), drafts = all.filter(o => ['Draft', 'Rejected'].includes(o.status)), late = all.filter(O.late), m = B.month(B.today());
  if (!tab) tab = B.isAdmin() && wait.length ? 'waiting' : 'all';
  const list = { drafts, waiting: wait, approved: all.filter(o => o.status === 'Approved'), late, all }[tab] || all;
  root.innerHTML = U.band({ title: 'Orders', sub: 'Client orders and supply orders. Draft a client order with its documents and photos; once approved it becomes a sale with its invoice.', acts: `<button class="btn white add">${B.ic('plus')}New client order</button>`,
    figs: [{ l: 'Drafts', v: String(drafts.length) }, { l: 'Waiting for approval', v: String(wait.length), s: B.kshort(wait.reduce((s, o) => s + C.totals(o).total, 0)), hot: B.isAdmin() && wait.length > 0 }, { l: 'Sales from orders this month', v: B.kshort(all.filter(o => o.status === 'Approved' && String(o.approvedAt || '').slice(0, 7) === m).reduce((s, o) => s + C.totals(o).total, 0)) }, { l: 'Late', v: String(late.length), hot: late.length > 0 }] }) + `
  <div class="content"><div class="tools bare sidesw">${U.tabs([['client', 'Client orders'], ['supply', 'Supply orders']], 'client')}</div><div class="card"><div class="tools">${U.tabs([['all', 'All'], ['drafts', `Drafts${drafts.length ? ' · ' + drafts.length : ''}`], ['waiting', `Waiting${wait.length ? ' · ' + wait.length : ''}`], ['approved', 'Approved'], ['late', 'Late']], tab)}${U.searchBox('os', qs, 'Search orders')}</div>
  ${U.table([{ l: 'Order', v: o => `<b>${E(o.no)}</b><span class="sub">${E(o.ref ? 'PO ' + o.ref : B.d(o.date))}</span>` }, { l: 'Client', v: o => `${E(B.name('clients', o.client))}<span class="sub">${E(o.title || '')}</span>` }, { l: 'Needed by', v: o => o.need ? `${B.d(o.need)}${O.late(o) ? ' ' + U.pill('Late', 'bad') : o.delivered ? ' ' + U.pill('Delivered', 'ok') : ''}` : '' }, { l: 'Files', v: o => (o.files || []).length ? `${B.ic('doc')} ${(o.files || []).length}` : '' }, { l: 'Total', r: 1, v: o => B.money(C.totals(o).total) }, { l: 'Status', v: o => U.pill(SHOW[o.status] || o.status, KIND[o.status]) }], list, tab === 'drafts' ? 'No drafts. Orders saved as a draft wait here.' : 'No orders here.')}</div></div>`;
  U.$$('.sidesw [data-tab]', root).forEach(b => (b.onclick = () => { side = b.dataset.tab; again(); }));
  U.$$('.card [data-tab]', root).forEach(b => (b.onclick = () => { tab = b.dataset.tab; again(); }));
  U.bindSearch(root, 'os', v => { qs = v; U.filterRows(root, v); }); U.filterRows(root, qs);
  U.rowClicks(root, id => O.open(id, again));
  U.$('.add', root).onclick = () => O.edit(null, again);
  if (arg === 'new') O.edit(null, again); else if (arg && B.get('orders', arg)) O.open(arg, again);
};

// the admin sees waiting orders among the alerts
const alerts = B.calc?.alerts;
if (alerts) B.calc.alerts = () => { const a = alerts(); const n = B.isAdmin() ? O.waiting().length : 0; if (n) a.unshift({ k: 'warn', ic: 'cart', t: `${n} ${n === 1 ? 'order' : 'orders'} to approve`, s: 'Approve them to make the sales', go: '#orders' }); return a; };

})();
