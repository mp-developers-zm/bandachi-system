/* views/parts */
(()=>{
/* Parts store: spares in and out (issued to a truck), value at average cost, and bills owed to parts suppliers and garages */
const U = B.ui, E = B.esc, L = B.logi;
let tab = 'parts', ps = '';
const PF = [{ k: 'photo', l: 'Photo of the part', t: 'photo', wide: true }, { k: 'name', l: 'Part', req: true, wide: true }, { k: 'code', l: 'Part number' }, { k: 'unit', l: 'Unit', d: 'each' }, { k: 'min', l: 'Keep at least', t: 'num', d: 1 }, { k: 'fits', l: 'Fits', ph: 'e.g. Actros 2645, all Howo' }, { k: 'shelf', l: 'Shelf or bin' }];
const truckOpts = U.refOpts('trucks', 'reg', t => t.type !== 'Service vehicle');
const bills = () => [
  ...B.D.parts.flatMap(p => (p.moves || []).filter(m => m.type === 'in' && m.credit).map(m => ({ id: 'p|' + p.id + '|' + m.at, kind: 'Parts', what: `${B.fmt(m.qty, 0)} × ${p.name}`, who: m.supplier || 'Supplier', date: m.date, due: m.due, amount: B.round(B.n(m.qty) * B.n(m.cost)), paid: m.paid, ref: m }))),
  ...B.D.services.filter(s => s.credit).map(s => ({ id: 's|' + s.id, kind: 'Workshop', what: `${B.get('trucks', s.truck)?.reg || ''}: ${s.work}`, who: s.garage || 'Garage', date: s.date, due: s.due, amount: B.n(s.cost), paid: s.paid, ref: s }))
].sort((a, b) => (a.paid ? 1 : 0) - (b.paid ? 1 : 0) || (a.due || a.date).localeCompare(b.due || b.date));

const move = async (p, type, again) => {
  const st = L.partStock(p), inn = type === 'in';
  const v = await U.dialog({ title: inn ? `Stock in: ${p.name}` : `Issue to a truck: ${p.name}`, ok: inn ? 'Add to store' : 'Issue', html: `<div class="form">
    <div class="f"><label for="mQ">How many (${E(p.unit || 'each')})${inn ? '' : `, ${B.fmt(st.q, 0)} in the store`}</label><input id="mQ" inputmode="decimal" value="1"></div><div class="f"><label for="mD">Date</label><input id="mD" type="date" value="${B.today()}"></div>
    ${inn ? `<div class="f"><label for="mC">Cost each (K)</label><input id="mC" inputmode="decimal" value="${st.avg || ''}"></div><div class="f"><label for="mS">Supplier</label><input id="mS" list="supl"><datalist id="supl">${B.D.suppliers.map(s => `<option value="${E(s.name)}">`).join('')}</datalist></div>
    <div class="f"><label for="mK">Bought on credit? Pay by (leave empty if paid now)</label><input id="mK" type="date"></div>` : `<div class="f"><label for="mT">Truck</label><select id="mT">${truckOpts().map(([v2, l]) => `<option value="${E(v2)}">${E(l)}</option>`).join('')}</select></div><div class="f"><label for="mN">What for</label><input id="mN" placeholder="e.g. Brake job"></div>`}</div>` });
  if (!v) return; const q = B.n(v.mQ);
  if (q <= 0) return U.toast('Enter how many.');
  if (!inn && q > st.q + 0.0001) return U.toast(`Only ${B.fmt(st.q, 0)} in the store.`);
  if (!inn && !v.mT) return U.toast('Choose the truck.');
  const m = { type, qty: q, date: v.mD || B.today(), at: B.uid() };
  if (inn) { m.cost = B.n(v.mC); m.supplier = v.mS || ''; if (v.mK) { m.credit = true; m.due = v.mK; } else if (m.cost) B.put('expenses', { date: m.date, division: 'Logistics', cat: 'Parts', amount: B.round(q * m.cost), payee: m.supplier, note: `${B.fmt(q, 0)} × ${p.name}`, receipt: '' }); }
  else { m.truck = v.mT; m.note = v.mN || ''; m.cost = st.avg; }
  p.moves = p.moves || []; p.moves.push(m); B.save(); B.log(inn ? `${B.fmt(q, 0)} × ${p.name} into the parts store` : `${B.fmt(q, 0)} × ${p.name} issued to ${B.get('trucks', m.truck)?.reg}`); U.toast(inn ? 'Added to the store' : 'Issued'); again();
};

const openPart = (id, again) => {
  const p = B.get('parts', id); if (!p) return; const st = L.partStock(p), money = B.sees('money');
  const sh = U.sheet({ title: p.name, wide: true, body: `<div class="mini-figs"><div><b>${B.fmt(st.q, 0)}</b>In the store</div><div><b>${B.fmt(p.min || 0, 0)}</b>Keep at least</div>${money ? `<div><b>${B.money(st.avg)}</b>Average cost</div><div><b>${B.money(st.v)}</b>Value</div>` : ''}</div>
    ${U.dl([['Part number', E(p.code || '—')], ['Fits', E(p.fits || '—')], ['Shelf', E(p.shelf || '—')]])}
    <h3 class="tv-h">In and out</h3><div class="tv-list">${(p.moves || []).slice().reverse().map(m => `<div><span>${B.d(m.date)}</span><b>${m.type === 'in' ? '+' : '−'}${B.fmt(m.qty, 0)}</b><small>${m.type === 'in' ? E(m.supplier || 'Stock in') + (m.credit ? ` · on credit${m.paid ? ', paid' : ''}` : '') : `${E(B.get('trucks', m.truck)?.reg || '')} ${E(m.note || '')}`}${money ? ` · ${B.money(m.cost)} each` : ''}</small></div>`).join('') || '<p class="muted">Nothing yet.</p>'}</div>`,
    foot: `<button class="btn ghost ed">${B.ic('edit')}Edit</button><span class="sp"></span><button class="btn out">${B.ic('truck')}Issue to a truck</button><button class="btn dark in">${B.ic('plus')}Stock in</button>` });
  U.$('.ed', sh.el).onclick = () => { sh.close(); U.edit({ title: `Edit ${p.name}`, fields: PF, rec: p, coll: 'parts', wide: true, onSave: again }); };
  const re = () => { again(); openPart(id, again); };
  U.$('.in', sh.el).onclick = () => { sh.close(); move(p, 'in', re); };
  U.$('.out', sh.el).onclick = () => { sh.close(); move(p, 'out', re); };
};

const payBill = async (b, again) => {
  if (!B.sees('money')) return;
  if (!(await U.dialog({ title: `Mark as paid: ${B.money(b.amount)} to ${b.who}?`, text: 'It is added to expenses with today\'s date.', ok: 'Mark paid' }))) return;
  b.ref.paid = B.today(); B.put('expenses', { date: B.today(), division: 'Logistics', cat: b.kind === 'Parts' ? 'Parts' : 'Repairs', amount: b.amount, payee: b.who, note: b.what, receipt: '' });
  B.log(`Paid ${b.who} ${B.money(b.amount)}`); U.toast('Marked paid'); again();
};

B.views.parts = (root, arg) => {
  const again = () => B.views.parts(root), money = B.sees('money');
  const rows = B.D.parts.map(p => ({ ...p, _s: L.partStock(p) })), low = rows.filter(p => p._s.q <= B.n(p.min)), BL = bills(), owing = BL.filter(b => !b.paid);
  const mon = B.month(B.today()), issued = B.D.parts.reduce((t, p) => t + (p.moves || []).filter(m => m.type === 'out' && B.month(m.date) === mon).reduce((a, m) => a + B.n(m.qty) * B.n(m.cost), 0), 0);
    const body = tab === 'parts' ? U.table([{ l: 'Part', v: p => `${U.thumb(p.photo, '', 'li')}<b>${E(p.name)}</b><span class="sub">${E(p.code || '')}${p.fits ? ' · ' + E(p.fits) : ''}</span>` }, { l: 'In store', r: 1, v: p => `${B.fmt(p._s.q, 0)} ${E(p.unit || '')}` }, { l: 'Keep at least', r: 1, v: p => B.fmt(p.min || 0, 0) }, money && { l: 'Value', r: 1, v: p => B.money(p._s.v) }, { l: '', v: p => p._s.q <= B.n(p.min) ? U.pill(p._s.q <= 0 ? 'Out' : 'Low', p._s.q <= 0 ? 'bad' : 'warn') : U.pill('OK', 'ok') }].filter(Boolean), rows, 'No parts yet.')
    : U.table([{ l: 'Owed to', v: b => `<b>${E(b.who)}</b><span class="sub">${E(b.kind)}</span>` }, { l: 'For', v: b => E(b.what) }, { l: 'Pay by', v: b => b.due ? B.d(b.due) : '—' }, { l: 'Amount', r: 1, v: b => B.money(b.amount) }, { l: '', v: b => b.paid ? U.pill('Paid', 'ok') : U.pill(b.due && b.due < B.today() ? 'Late' : 'Owing', b.due && b.due < B.today() ? 'bad' : 'warn') }], BL, 'No bills on credit.');
  root.innerHTML = U.band({ title: 'Parts store', sub: 'Spares bought, issued to trucks, and what each truck used. Parts issued count in profit per truck.', acts: `<button class="btn white add">${B.ic('plus')}New part</button>`,
    figs: [{ l: 'Parts listed', v: String(rows.length) }, { l: 'Running low', v: String(low.length), hot: !!low.length }, money && { l: 'Value in the store', v: B.kshort(rows.reduce((t, p) => t + p._s.v, 0)) }, money && { l: 'Issued this month', v: B.kshort(issued) }, money && { l: 'Owed to suppliers', v: B.kshort(owing.reduce((t, b) => t + b.amount, 0)), hot: owing.some(b => b.due && b.due < B.today()) }].filter(Boolean) }) + `
  <div class="content"><div class="card"><div class="tools">${U.tabs([['parts', 'Parts'], ...(money ? [['bills', `Bills on credit${owing.length ? ` (${owing.length})` : ''}`]] : [])], tab)}${tab === 'parts' ? U.searchBox('ps', ps, 'Search parts') : ''}</div>${body}</div></div>`;
  U.bindTabs(root, t => { tab = t; again(); });
  if (tab === 'parts') { U.bindSearch(root, 'ps', v => { ps = v; U.filterRows(root, v); }); U.filterRows(root, ps); }
  U.rowClicks(root, id => tab === 'parts' ? openPart(id, again) : payBill(BL.find(b => b.id === id), again));
  U.$('.add', root).onclick = () => U.edit({ title: 'New part', fields: PF, coll: 'parts', wide: true, onSave: (o, isNew) => { if (o && isNew) { o.moves = []; B.save(); } again(); } });
  if (arg && B.get('parts', arg)) openPart(arg, again);
};

})();