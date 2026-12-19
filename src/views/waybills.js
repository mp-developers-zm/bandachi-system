/* views/waybills */
(()=>{
/* Delivery notes: what went on the truck, who received it, the signed copy */
const U = B.ui, E = B.esc, L = B.logi;
const ST = ['Scheduled', 'Dispatched', 'Delivered', 'Signed'];
const stK = s => ({ Scheduled: '', Dispatched: 'warn', Delivered: 'blue', Signed: 'ok' }[s] || '');
let wq = '';

const editDn = (rec, again) => {
  const isNew = !rec?.id, r = rec ? structuredClone(rec) : { date: B.today(), status: 'Scheduled', items: [{ desc: '', qty: 1, unit: '' }] };
  const fields = [{ k: 'client', l: 'Deliver to', t: 'sel', o: U.refOpts('clients'), req: true }, { k: 'date', l: 'Date', t: 'date', req: true }, { k: 'from', l: 'From', req: true }, { k: 'to', l: 'To', req: true },
    { k: 'truck', l: 'Truck', t: 'sel', o: U.refOpts('trucks', 'reg', t => t.type !== 'Trailer') }, { k: 'driver', l: 'Driver', t: 'sel', o: U.refOpts('staff', 'name', s => s.role === 'Driver') }, { k: 'po', l: 'Client order or PO' }, { k: 'status', l: 'Status', t: 'sel', o: ST }, { k: 'notes', l: 'Note on the delivery note', t: 'area', wide: true }];
  const row = l => `<div class="lrow" style="grid-template-columns:minmax(0,3fr) 90px 110px 34px"><input class="ld" value="${E(l.desc)}" placeholder="What is being delivered" aria-label="Item"><input class="lq" value="${E(l.qty)}" inputmode="decimal" aria-label="Quantity"><input class="lu" value="${E(l.unit || '')}" placeholder="bags, t, each" aria-label="Unit"><button class="btn icon ghost lrm" aria-label="Remove line">${B.ic('x')}</button></div>`;
  const sh = U.sheet({ title: isNew ? 'New delivery note' : r.no, wide: true, body: `${U.form(fields, r)}<h3 style="margin:18px 0 8px">Goods</h3><div class="lines">${r.items.map(row).join('')}</div><button class="btn ghost addl">${B.ic('plus')}Add a line</button>`,
    foot: `${!isNew ? `<button class="btn ghost danger del">${B.ic('trash')}Delete</button>` : ''}<span class="sp"></span><button class="btn cancel">Cancel</button><button class="btn dark save">Save</button>` });
  const box = U.$('.lines', sh.el);
  U.$('.addl', sh.el).onclick = () => box.insertAdjacentHTML('beforeend', row({ desc: '', qty: 1 }));
  box.addEventListener('click', e => e.target.closest('.lrm')?.closest('.lrow').remove());
  U.$('.cancel', sh.el).onclick = sh.close;
  U.$('.save', sh.el).onclick = () => {
    const o = U.read(sh.el, fields, r); if (!o) return;
    o.items = U.$$('.lrow', box).map(x => ({ desc: U.$('.ld', x).value.trim(), qty: U.$('.lq', x).value.trim(), unit: U.$('.lu', x).value.trim() })).filter(l => l.desc);
    if (!o.items.length) return U.toast('Add at least one line of goods');
    if (isNew) o.no = 'DN-' + B.pad(B.next('dn'), 4);
    B.put('waybills', o); B.log(`Delivery note ${o.no} ${isNew ? 'made' : 'changed'}`); sh.close(); again(); U.toast(`${o.no} saved`);
  };
  const d = U.$('.del', sh.el); if (d) d.onclick = async () => { if (await U.dialog({ title: `Delete ${r.no}?`, ok: 'Delete', danger: true })) { B.del('waybills', r.id); B.D.trips.forEach(t => { if (t.dn === r.id) t.dn = ''; }); B.save(); sh.close(); again(); } };
};

B.openDn = (id, again = () => {}) => {
  const w = B.get('waybills', id); if (!w) return;
  const sh = B.showDoc(`Delivery note ${w.no}`, B.doc('waybill', w)), foot = U.$('footer', sh.el), i = ST.indexOf(w.status);
  foot.insertAdjacentHTML('afterbegin', `<button class="btn ghost ed">${B.ic('edit')}Edit</button>${w.file ? `<button class="btn ghost vf">${B.ic('doc')}Signed copy</button>` : ''}<label class="btn ghost up">${B.ic('doc')}Upload signed copy<input type="file" accept="image/*,application/pdf" hidden></label>${i < 2 ? `<button class="btn nx">Mark ${ST[i + 1].toLowerCase()}</button>` : ''}${w.status !== 'Signed' ? `<button class="btn sg">${B.ic('check')}Signed by receiver</button>` : ''}`);
  const re = () => { sh.close(); again(); B.openDn(id, again); };
  U.$('.ed', foot).onclick = () => { sh.close(); editDn(w, again); };
  const nx = U.$('.nx', foot); if (nx) nx.onclick = () => { w.status = ST[i + 1]; B.save(); B.log(`${w.no} marked ${w.status.toLowerCase()}`); re(); };
  const sg = U.$('.sg', foot); if (sg) sg.onclick = async () => { const v = await U.dialog({ title: 'Who signed for the goods?', ok: 'Save', html: `<div class="form"><div class="f wide"><label for="rb">Name of the person who received</label><input id="rb"></div><div class="f"><label for="ro">Signed on</label><input id="ro" type="date" value="${B.today()}"></div></div>` }); if (!v || !v.rb) return; Object.assign(w, { status: 'Signed', receivedBy: v.rb, signedOn: v.ro }); const t = w.trip && B.get('trips', w.trip); if (t && !t.pod) t.pod = w.file || { at: v.ro }; if (t && t.status === 'Delivered') t.status = 'POD received'; B.save(); B.log(`${w.no} signed by ${v.rb}`); U.confetti(sg); re(); };
  const vf = U.$('.vf', foot); if (vf) vf.onclick = () => B.viewFile(w.file, `Signed ${w.no}`);
  const up = U.$('.up input', foot); up.onchange = async () => { try { w.file = await L.readFile(up.files[0]); const t = w.trip && B.get('trips', w.trip); if (t && !t.pod?.data) t.pod = w.file; B.save(); U.toast('Signed copy saved'); re(); } catch (e) { U.dialog({ title: 'That file did not upload', text: e.message, cancel: '', ok: 'OK' }); } };
};

B.views.waybills = (root, arg) => {
  const again = () => B.views.waybills(root), W = [...B.D.waybills].sort((a, b) => b.date.localeCompare(a.date));
  root.innerHTML = U.band({ title: 'Delivery notes', sub: 'Print one for every load, get it signed at the gate, and keep the signed copy with the trip.', acts: `<button class="btn white add">${B.ic('plus')}New delivery note</button>`,
    figs: ST.map(s => ({ l: s, v: String(W.filter(w => w.status === s).length), hot: s === 'Delivered' })) }) + `
  <div class="content"><div class="card"><div class="tools">${U.searchBox('wq', wq, 'Search notes, clients, towns')}</div>
  ${U.table([{ l: 'Note', v: w => `<b>${E(w.no)}</b><span class="sub">${E(w.from)} to ${E(w.to)}</span>` }, { l: 'Client', v: w => E(B.name('clients', w.client)) }, { l: 'Date', v: w => B.d(w.date) }, { l: 'Truck', v: w => E(w.hireReg || B.get('trucks', w.truck)?.reg || '') }, { l: 'Goods', v: w => E((w.items || []).map(l => l.desc).join(', ')) }, { l: 'Status', v: w => U.pill(w.status, stK(w.status)) + (w.receivedBy ? `<span class="sub">${E(w.receivedBy)}</span>` : '') }], W, 'No delivery notes yet.')}</div></div>`;
  U.bindSearch(root, 'wq', v => { wq = v; U.filterRows(root, v); }); U.filterRows(root, wq);
  U.rowClicks(root, id => B.openDn(id, again));
  U.$('.add', root).onclick = () => editDn(null, again);
  if (arg && B.get('waybills', arg)) B.openDn(arg, again);
};

})();