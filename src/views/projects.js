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
    ${money ? `<h3 style="margin:20px 0 8px">Spending</h3>${U.table([{ l: 'Date', v: e => B.d(e.date) }, { l: 'What', v: e => `${E(e.cat)}<span class="sub">${E(e.payee || '')}</span>` }, { l: 'Amount', r: 1, v: e => B.money(e.amount) }], ex.slice(0, 10), 'Nothing spent yet.')}` : ''}`,
    foot: `<button class="btn ghost ed">${B.ic('edit')}Edit</button><span class="sp"></span>${B.can('expenses') ? '<button class="btn sp2">Add spending</button>' : ''}${B.can('invoices') && p.status !== 'Completed' ? '<button class="btn pri cl">Progress claim</button>' : ''}` });
  U.$('.ed', sh.el).onclick = () => { sh.close(); U.edit({ title: p.name, fields: FIELDS, rec: p, coll: 'projects', wide: true, onSave: again }); };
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
  U.$('.add', root).onclick = () => U.edit({ title: 'New project', fields: FIELDS, rec: { status: 'Planning', progress: 0, start: B.today() }, coll: 'projects', wide: true, onSave: again });
  if (arg && B.get('projects', arg)) open(arg, again);
};

})();