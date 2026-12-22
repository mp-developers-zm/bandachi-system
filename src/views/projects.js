/* views/projects */
(()=>{
/* Projects: building, electrical, HDPE, solar and shotcreting jobs with budget, spending and progress */
const U = B.ui, E = B.esc, C = B.calc;
const FIELDS = [
  { k: 'name', l: 'Project', req: true, wide: true }, { k: 'code', l: 'Code' }, { k: 'client', l: 'Client', t: 'sel', o: U.refOpts('clients'), req: true },
  { k: 'type', l: 'Kind of work', t: 'sel', o: ['Supply of goods', 'Building (NCC 6B)', 'Electrical (NCC 5E)', 'HDPE pipeline', 'Solar', 'Water treatment', 'Shotcreting', 'Supply and installation', 'Other'] }, { k: 'site', l: 'Site' },
  { k: 'value', l: 'Contract value (K)', t: 'num' }, { k: 'budget', l: 'Budget to spend (K)', t: 'num' },
  { k: 'start', l: 'Start', t: 'date' }, { k: 'end', l: 'Finish', t: 'date' }, { k: 'progress', l: 'Work done (%)', t: 'num' },
  { k: 'status', l: 'Stage', t: 'sel', o: ['Planning', 'Mobilising', 'In progress', 'On hold', 'Completed'] }, { k: 'lead', l: 'Site lead', t: 'sel', o: U.refOpts('staff') }, { k: 'notes', l: 'Notes', t: 'area', wide: true }
];
// the goods and services a project covers, line by line; their total becomes the contract value
const itemsTotal = its => B.round((its || []).reduce((s, i) => s + B.n(i.qty) * B.n(i.price), 0));
B.projEdit = (rec, again) => {
  const sh = U.edit({ title: rec.id ? rec.name : 'New project', fields: FIELDS, rec, coll: 'projects', wide: true, onSave: (o, isNew) => { if (o) { const its = B.__pitems; B.__pitems = null; if (its) o.items = its; else delete o.items; B.put('projects', o); B.log(`Project ${o.name} ${isNew ? 'added' : 'changed'}`); } again(); } });
  const el = sh.el, val = U.$('#f_value', el), site = U.$('#f_site', el).closest('.f');
  const row = (it = {}) => `<div class="lrow pit" style="grid-template-columns:110px minmax(0,3fr) 70px 80px 130px 110px 34px"><select class="pk" aria-label="Goods or service">${['Goods', 'Service'].map(k => `<option ${k === (it.kind || 'Goods') ? 'selected' : ''}>${k}</option>`).join('')}</select><input class="pd" value="${E(it.desc || '')}" placeholder="What it is" aria-label="Description"><input class="pq" inputmode="decimal" value="${E(it.qty ?? 1)}" aria-label="Quantity"><input class="pu" value="${E(it.unit || '')}" placeholder="Unit" aria-label="Unit"><input class="pip" inputmode="decimal" value="${E(it.price ?? '')}" placeholder="Price each" aria-label="Price each"><b class="tot num">0.00</b><button type="button" class="btn icon ghost prm" aria-label="Remove">${B.ic('x')}</button></div>`;
  site.insertAdjacentHTML('afterend', `<div class="f wide pitems"><label>Goods and services in this project <small class="muted">(list what you supply or do; the contract value is added up for you)</small></label><div class="plist">${(rec.items || []).map(row).join('')}</div><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px"><button type="button" class="btn sm padd" data-k="Goods">${B.ic('plus')}Add goods</button><button type="button" class="btn sm padd" data-k="Service">${B.ic('plus')}Add a service</button><span class="sp"></span><b class="psum num"></b></div></div>`);
  const pl = U.$('.plist', el);
  const items = () => U.$$('.pit', pl).map(r => ({ kind: U.$('.pk', r).value, desc: U.$('.pd', r).value.trim(), qty: B.n(U.$('.pq', r).value) || 1, unit: U.$('.pu', r).value.trim(), price: B.n(U.$('.pip', r).value) })).filter(i => i.desc || i.price);
  const sum = () => { U.$$('.pit', pl).forEach(r => (U.$('.tot', r).textContent = B.fmt((B.n(U.$('.pq', r).value) || 1) * B.n(U.$('.pip', r).value)))); const its = items(), g = its.filter(i => i.kind === 'Goods'), s = its.filter(i => i.kind === 'Service');
    U.$('.psum', el).textContent = its.length ? `Goods ${B.money(itemsTotal(g))} · Services ${B.money(itemsTotal(s))} · Total ${B.money(itemsTotal(its))}` : ''; if (val) { val.readOnly = its.length > 0; if (its.length) val.value = itemsTotal(its); } };
  el.addEventListener('click', e => { const a = e.target.closest('.padd'), r = e.target.closest('.prm'); if (a) { pl.insertAdjacentHTML('beforeend', row({ kind: a.dataset.k })); U.$$('.pd', pl).at(-1).focus(); sum(); } if (r) { r.closest('.pit').remove(); sum(); } });
  pl.addEventListener('input', sum); pl.addEventListener('change', sum); sum();
  U.$('.save', el).addEventListener('click', () => { const its = items(); B.__pitems = its.length ? its : null; }, true);
  return sh;
};
const spent = p => B.round(B.D.expenses.filter(e => e.project === p.id).reduce((s, e) => s + B.n(e.amount), 0));
const billed = p => B.round(B.D.invoices.filter(i => i.project === p.id && !i.void).reduce((s, i) => s + C.totals(i).sub, 0));

const claim = (p, again) => {
  const left = B.round(B.n(p.value) - billed(p));
  const fields = [{ k: 'pct', l: 'Claim this share of the contract (%)', t: 'num', d: Math.max(0, Math.round(B.n(p.progress) - billed(p) / Math.max(1, B.n(p.value)) * 100)) }];
  const sh = U.sheet({ title: `Progress claim · ${p.name}`, body: `<p class="muted" style="margin-top:0">Billed so far ${B.money(billed(p))} of ${B.money(p.value)}. Work done ${p.progress}%.</p>${U.form(fields, {})}`, foot: `<span class="sp"></span><button class="btn cancel">Cancel</button><button class="btn pri go">Make invoice</button>` });
  U.$('.cancel', sh.el).onclick = sh.close;
  U.$('.go', sh.el).onclick = () => {
    const o = U.read(sh.el, fields, {}); if (!o) return;
    const amt = Math.min(left, B.round(B.n(p.value) * o.pct / 100)); if (amt <= 0) { U.shake(U.$('.f', sh.el)); return; }
    const k = B.D.invoices.filter(i => i.project === p.id).length + 1, s = B.D.settings;
    const iv = B.put('invoices', { no: 'INV-' + B.next('invoice'), date: B.today(), due: B.addDays(B.today(), s.payDays), client: p.client, division: 'Projects', project: p.id, vat: s.vatDefault, title: p.name, lines: [{ desc: `${p.name}: progress claim ${k}`, detail: `${p.code || ''} · ${o.pct}% of contract`, qty: 1, unit: 'claim', price: amt }] });
    B.log(`Progress claim ${iv.no} for ${p.name}`); sh.close(); again(); B.openDoc('invoice', iv.id, again);
  };
};
const open = (id, again) => {
  const p = B.get('projects', id), money = B.sees('money'), sp = spent(p);
  const ex = B.D.expenses.filter(e => e.project === id).sort((a, b) => b.date.localeCompare(a.date));
  const sh = U.sheet({ title: p.name, wide: true, body: `<div class="bar" style="height:10px"><i style="width:${Math.min(100, p.progress)}%"></i></div><p class="muted">${p.progress}% done · ${E(p.status)}</p>
    ${U.dl([['Client', E(B.name('clients', p.client))], ['Kind of work', E(p.type)], ['Site', E(p.site || '')], ['Dates', `${B.d(p.start)} to ${B.d(p.end)}`], ['Contract value', money ? B.money(p.value) : B.hidden], ['Billed so far', money ? B.money(billed(p)) : B.hidden], money && ['Spent', `${B.money(sp)} of ${B.money(p.budget)} budget`], money && ['Expected profit', B.money(B.n(p.value) - Math.max(sp, B.n(p.budget)))]])}
    ${(p.items || []).length ? `<h3 style="margin:20px 0 8px">Goods and services</h3>${U.table([{ l: 'Type', v: i => U.pill(i.kind || 'Goods', i.kind === 'Service' ? 'blue' : '') }, { l: 'What', v: i => `<b>${E(i.desc)}</b>` }, { l: 'Qty', r: 1, v: i => `${B.fmt(i.qty, 0)} ${E(i.unit || '')}` }, money && { l: 'Price each', r: 1, v: i => B.money(i.price) }, money && { l: 'Amount', r: 1, v: i => B.money(B.n(i.qty) * B.n(i.price)) }].filter(Boolean), p.items)}${money ? `<p class="muted" style="margin:6px 0 0">Goods ${B.money(itemsTotal(p.items.filter(i => i.kind !== 'Service')))} · Services ${B.money(itemsTotal(p.items.filter(i => i.kind === 'Service')))} · Total ${B.money(itemsTotal(p.items))}</p>` : ''}` : ''}
    ${money ? `<h3 style="margin:20px 0 8px">Spending</h3>${U.table([{ l: 'Date', v: e => B.d(e.date) }, { l: 'What', v: e => `${E(e.cat)}<span class="sub">${E(e.payee || '')}</span>` }, { l: 'Amount', r: 1, v: e => B.money(e.amount) }], ex.slice(0, 10), 'Nothing spent yet.')}` : ''}`,
    foot: `<button class="btn ghost ed">${B.ic('edit')}Edit</button><span class="sp"></span>${B.can('expenses') ? '<button class="btn sp2">Add spending</button>' : ''}${B.can('invoices') && (p.items || []).length ? '<button class="btn inv">Invoice these items</button>' : ''}${B.can('invoices') && p.status !== 'Completed' ? '<button class="btn pri cl">Progress claim</button>' : ''}` });
  U.$('.ed', sh.el).onclick = () => { sh.close(); B.projEdit(p, again); };
  U.$('.inv', sh.el)?.addEventListener('click', () => { sh.close(); const s = B.D.settings; B.editDoc('invoice', { client: p.client, division: 'Projects', project: p.id, vat: s.vatDefault, title: p.name, lines: p.items.map(i => ({ desc: i.desc, detail: i.kind, qty: i.qty, unit: i.unit, price: i.price })) }, again); });
  const cl = U.$('.cl', sh.el); if (cl) cl.onclick = () => { sh.close(); claim(p, again); };
  const s2 = U.$('.sp2', sh.el); if (s2) s2.onclick = () => { sh.close(); B.expenseSheet({ project: p.id, division: 'Projects', cat: 'Project materials' }, again); };
};

B.views.projects = (root, arg) => {
  const again = () => B.views.projects(root), money = B.sees('money');
  const live = B.D.projects.filter(p => p.status !== 'Completed');
  root.innerHTML = U.band({ title: 'Projects', sub: 'Building, electrical, pipeline, solar and shotcreting work. Spending is checked against the budget as you go.', acts: `<button class="btn white add">${B.ic('plus')}New project</button>`,
    figs: [{ l: 'Running', v: String(live.length) }, money && { l: 'Contract value running', v: B.kshort(live.reduce((s, p) => s + B.n(p.value), 0)) }, money && { l: 'Still to bill', v: B.kshort(live.reduce((s, p) => s + B.n(p.value) - billed(p), 0)) }].filter(Boolean) }) + `
  <div class="content"><div class="fgrid">${B.D.projects.map(p => { const sp = spent(p), over = money && sp > B.n(p.budget) * B.n(p.progress) / 100 * 1.15 && p.progress > 0;
    return `<button class="fcard tilt" data-id="${E(p.id)}"><div class="fh"><b>${E(p.name)}</b>${U.pill(p.status, p.status === 'Completed' ? 'ok' : p.status === 'On hold' ? 'bad' : 'blue')}</div><span class="muted">${E(B.name('clients', p.client))} · ${E(p.site || '')}</span>
    <div class="bar" style="margin:12px 0 6px"><i style="width:${Math.min(100, p.progress)}%"></i></div><small>${p.progress}% done · finish ${B.d(p.end)}${money ? ` · spent ${B.kshort(sp)} of ${B.kshort(p.budget)}` : ''}</small>${over ? '<small style="color:var(--bad);display:block;margin-top:4px">Spending is ahead of the work done</small>' : ''}</button>`; }).join('')}</div></div>`;
  U.tilt(root);
  U.$$('.fcard', root).forEach(b => (b.onclick = () => open(b.dataset.id, again)));
  U.$('.add', root).onclick = () => B.projEdit({ status: 'Planning', progress: 0, start: B.today() }, again);
  if (arg && B.get('projects', arg)) open(arg, again);
};

})();