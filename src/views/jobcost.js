/* views/jobcost */
(()=>{
/* Job costs on the Orders page: put in what each item will cost us, send it to the admin, then mark it as bought.
   Helps: profit before approving, old prices beside each item, the real price and receipt, and a buying list. */
const U = B.ui, E = B.esc, J = B.jobcost;
let tab = 'all', qs = '';
const who = id => B.get('users', id)?.name || 'Someone';
const cli = jc => B.name('clients', jc.client);
const supOpts = v => `<option value="">Supplier…</option>${[...B.D.suppliers].sort((a, b) => String(a.name).localeCompare(String(b.name))).map(s => `<option value="${E(s.id)}" ${s.id === v ? 'selected' : ''}>${E(s.name)}</option>`).join('')}`;

// old prices: the last one we paid or were quoted, and whether this one is higher
const oldPrice = (desc, product, cost) => {
  const last = B.prices.last(desc, product); if (!last) return '<span class="muted">No old price for this item yet</span>';
  const up = B.n(cost) > 0 ? Math.round((B.n(cost) / last.price - 1) * 100) : 0;
  return `<span class="muted">${E(B.prices.hint(desc, product))}</span>${up >= 1 ? ` <b class="jc-up">${up}% more than last time</b>` : up <= -1 ? ` <b class="jc-dn">${-up}% less than last time</b>` : ''}`;
};
// profit on the order, for the admin only
const profit = (jc, cost = J.now(jc)) => {
  const o = B.isAdmin() && B.get('orders', jc.order); if (!o) return null;
  const sell = B.calc.totals({ lines: o.lines || [], vatIncl: o.vatIncl }).sub, p = B.round(sell - cost);
  return { sell, cost, p, pct: sell > 0 ? Math.round(p / sell * 100) : 0 };
};
const profitNote = (jc, cost) => {
  const x = profit(jc, cost); if (!x || !(x.cost > 0)) return '';
  const k = x.p < 0 ? 'bad' : x.pct < 10 ? 'warn' : 'good';
  return `<div class="note jc-profit ${k}"><b>${x.p < 0 ? `This order loses ${B.money(-x.p)}` : `Profit ${B.money(x.p)} (${x.pct}%)`}</b><span>We sell for ${B.money(x.sell)} before VAT and it costs us ${B.money(x.cost)}.${x.p >= 0 && x.pct < 10 ? ' That is a thin profit.' : ''} Only you see this.</span></div>`;
};

// put in the costs
J.edit = (id, after = () => {}) => {
  const was = B.get('jobcosts', id); if (!was) return;
  const jc = structuredClone(was), admin = B.isAdmin();
  if (jc.status === 'Approved' && !admin) return U.toast('Already approved. Ask the admin to open it again.');
  const row = (l = {}) => { const got = !!(l.id && J.got(jc, l)); return `<div class="jcl" data-id="${E(l.id || B.uid())}" data-product="${E(l.product || '')}" data-unit="${E(l.unit || '')}" data-detail="${E(l.detail || '')}">
    <input class="jd" list="jc-items" value="${E(l.desc || '')}" placeholder="Item, transport, clearing…" aria-label="Item" ${got ? 'readonly' : ''}><select class="js" aria-label="Supplier" ${got ? 'disabled' : ''}>${supOpts(l.supplier)}</select>
    <input class="jq" inputmode="decimal" value="${E(l.qty ?? 1)}" aria-label="Quantity" ${got ? 'readonly' : ''}><input class="jp pc" inputmode="decimal" value="${E(l.cost || '')}" placeholder="Cost each" aria-label="Cost each" ${got ? 'readonly' : ''}><b class="jt num"></b>
    ${got ? `<span title="Bought">${B.ic('check')}</span>` : `<button class="btn icon ghost jrm" aria-label="Remove">${B.ic('x')}</button>`}<small class="jh">${got ? 'Already bought' : oldPrice(l.desc, l.product, l.cost)}</small></div>`; };
  const sh = U.sheet({ title: `Job cost for ${jc.no}`, wide: true, body: `<p class="muted" style="margin-top:0">Put in what we will pay to get each item for ${E(cli(jc))}. Remove anything we already have. Add transport or clearing as its own line.</p>
    ${jc.reason ? `<div class="note warn" style="margin-bottom:12px"><b>The admin sent this back:</b> ${E(jc.reason)}</div>` : ''}${jc.changed ? '<div class="note warn" style="margin-bottom:12px"><b>The order changed</b> after these costs were put in. Check the items and quantities.</div>' : ''}
    <datalist id="jc-items">${[...new Set(B.prices.all().map(x => x.item))].map(x => `<option value="${E(x)}">`).join('')}</datalist>
    <div class="jc-lines">${((jc.lines || []).length ? jc.lines : [{}]).map(row).join('')}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn sm jadd">${B.ic('plus')}Add a cost</button><button class="btn sm ghost jsup">${B.ic('plus')}New supplier</button></div>
    <div class="totals" style="margin-top:14px"><span>Total cost</span><b class="jsum num"></b></div><div class="jc-pr" style="margin-top:12px"></div>
    <div style="margin-top:16px">${U.form([{ k: 'jfiles', l: 'Supplier quotations or photos', t: 'files', wide: true }, { k: 'jnote', l: 'Note for the admin', wide: true }], { jfiles: jc.files || [], jnote: jc.note || '' })}</div>`,
    foot: `<button class="btn cancel">Cancel</button><span class="sp"></span>${jc.status === 'Approved' ? '' : `<button class="btn jlater">${jc.status === 'Waiting' ? 'Save' : 'Save for later'}</button>`}<button class="btn dark jgo">${B.ic('check')}${admin ? 'Save and approve' : 'Send for approval'}</button>` });
  const el = sh.el, box = U.$('.jc-lines', el);
  const read = () => U.$$('.jcl', box).map(w => ({ id: w.dataset.id, desc: U.$('.jd', w).value.trim(), detail: w.dataset.detail, qty: B.n(U.$('.jq', w).value), unit: w.dataset.unit, product: w.dataset.product, supplier: U.$('.js', w).value, cost: B.n(U.$('.jp', w).value) || '' })).filter(l => l.desc || l.cost);
  const sum = () => {
    U.$$('.jcl', box).forEach(w => (U.$('.jt', w).textContent = B.money(B.n(U.$('.jq', w).value) * B.n(U.$('.jp', w).value))));
    const t = J.total({ lines: read() }); U.$('.jsum', el).textContent = B.money(t); U.$('.jc-pr', el).innerHTML = profitNote(jc, J.now({ ...jc, lines: read() }));
  };
  const hint = w => { if (!U.$('.jrm', w)) return; U.$('.jh', w).innerHTML = oldPrice(U.$('.jd', w).value, w.dataset.product, U.$('.jp', w).value); };
  box.addEventListener('input', e => { const w = e.target.closest('.jcl'); if (w) { if (e.target.classList.contains('jd')) w.dataset.product = B.D.products.find(p => p.name === e.target.value.trim())?.id || ''; hint(w); } sum(); });
  box.addEventListener('click', e => { const b = e.target.closest('.jrm'); if (b) { b.closest('.jcl').remove(); if (!U.$('.jcl', box)) box.insertAdjacentHTML('beforeend', row()); sum(); } });
  U.$('.jadd', el).onclick = () => { box.insertAdjacentHTML('beforeend', row()); U.$$('.jd', box).at(-1).focus(); };
  U.$('.jsup', el).onclick = () => B.supplierEdit(null, s => { U.$$('.js', box).forEach(x => x.insertAdjacentHTML('beforeend', `<option value="${E(s.id)}">${E(s.name)}</option>`)); const w = U.$$('.jcl', box).find(x => !U.$('.js', x).value); if (w) U.$('.js', w).value = s.id; });
  U.$('.cancel', el).onclick = sh.close;
  const keep = strict => {
    const ls = read();
    if (!ls.length) { U.shake(box); U.toast('Add at least one cost first'); return null; }
    if (strict) { const w = U.$$('.jcl', box).find(x => (U.$('.jd', x).value.trim() || B.n(U.$('.jp', x).value)) && !(U.$('.jd', x).value.trim() && B.n(U.$('.jq', x).value) > 0 && B.n(U.$('.jp', x).value) > 0)); if (w) { U.shake(w); U.toast('Each line needs an item, a quantity and a cost'); return null; } }
    // take the newest copy, so what others did while this was open is kept
    const now = B.get('jobcosts', id); if (!now || (now.status === 'Approved' && !admin)) { U.toast('This was approved while you had it open'); return null; }
    let files = []; try { files = JSON.parse(U.$('#f_jfiles', el).value || '[]'); } catch {}
    return Object.assign(structuredClone(now), { lines: ls, files, note: U.$('#f_jnote', el).value.trim(), costedBy: B.session || '' });
  };
  const done = m => { sh.close(); after(); U.toast(m); J.open(id, after); };
  U.$('.jlater', el)?.addEventListener('click', () => { const o = keep(false); if (!o) return; if (admin) delete o.changed; J.note(o, 'Costs saved'); J.save(o); done('Costs saved'); });
  U.$('.jgo', el).onclick = async () => {
    const o = keep(true); if (!o) return;
    if (!admin) { J.send(o); return done('Sent to the admin for approval'); }
    const x = profit(o); if (x && x.p < 0 && !(await U.dialog({ title: 'This order loses money', text: `It costs ${B.money(x.cost)} and sells for ${B.money(x.sell)}. Approve it anyway?`, ok: 'Approve anyway', danger: true }))) return;
    J.approve(o); done('Approved. It is now in Job costs in Money.');
  };
  sum();
};

const approveAsk = async jc => {
  const x = profit(jc), t = J.total(jc);
  if (!(await U.dialog({ title: `Approve ${B.money(t)} for ${jc.no}?`, text: `${x ? (x.p < 0 ? `This order loses ${B.money(-x.p)}. ` : `Profit is ${B.money(x.p)} (${x.pct}%). `) : ''}Staff can then go and buy, and it goes to Job costs in Money.`, ok: 'Approve', danger: !!x && x.p < 0 }))) return false;
  return J.approve(jc);
};

// mark one line as bought, with what was really paid
const boughtForm = (id, line, back) => {
  const jc = B.get('jobcosts', id), l = jc?.lines.find(x => x.id === line); if (!l) return;
  const g = J.got(jc, l) || {}, F = [{ k: 'paid', l: 'Total paid (K)', t: 'num', req: true, hint: `Approved: ${B.money(J.amount(l))}` }, { k: 'date', l: 'Date bought', t: 'date', req: true }, { k: 'method', l: 'Paid from', t: 'sel', o: ['Bank', 'Cash', 'Mobile money'] }, { k: 'receipt', l: 'Receipt number' }, { k: 'files', l: 'Photo of the receipt', t: 'files', wide: true }];
  const sh = U.sheet({ title: `Bought: ${l.desc}`, body: U.form(F, { paid: J.amount(l), date: B.today(), method: 'Bank', ...g }), foot: `${g.at ? '<button class="btn ghost danger undo">Not bought after all</button>' : ''}<span class="sp"></span><button class="btn cancel">Cancel</button><button class="btn dark save">Save</button>` });
  const shut = () => { sh.close(); back(); };
  U.$('.x', sh.el).onclick = shut; U.$('.dim', sh.el).onclick = shut; U.$('.cancel', sh.el).onclick = shut;
  const put = fn => { const now = structuredClone(B.get('jobcosts', id)); now.bought = now.bought || {}; fn(now); J.save(now); shut(); };
  U.$('.undo', sh.el)?.addEventListener('click', () => put(now => { delete now.bought[line]; J.note(now, `${l.desc}: not bought after all`); }));
  U.$('.save', sh.el).onclick = () => {
    const v = U.read(sh.el, F, {}); if (!v) return; if (!(v.paid > 0)) { U.toast('Type how much was paid'); return; }
    const over = B.round(v.paid - J.amount(l));
    put(now => { now.bought[line] = { ...v, at: new Date().toISOString(), by: B.session || '' }; J.note(now, `Bought ${l.desc} for ${B.money(v.paid)}${over > 0 ? `, ${B.money(over)} over what was approved` : ''}`); });
    B.log(`${jc.no}: bought ${l.desc} for ${B.money(v.paid)}`); U.toast(over > 0 ? `Saved. ${B.money(over)} over what was approved.` : 'Saved as bought');
  };
};

// the buying list: what is left to buy, supplier by supplier, as plain text to copy
J.listText = jc => {
  const g = {}; J.left(jc).forEach(l => (g[l.supplier || ''] = g[l.supplier || ''] || []).push(l));
  return [`Buying list for ${jc.no}, ${cli(jc)}`, ...Object.entries(g).map(([s, ls]) => { const p = B.get('suppliers', s); return `\n${p ? p.name : 'Supplier not chosen yet'}${p?.phone ? ` (${p.phone})` : ''}\n${ls.map(l => `- ${B.fmt(l.qty, Number.isInteger(B.n(l.qty)) ? 0 : 2)} x ${l.desc}${l.detail ? ', ' + l.detail : ''}: ${B.money(l.cost)} each, ${B.money(J.amount(l))}`).join('\n')}`; }), `\nApproved to spend: ${B.money(J.left(jc).reduce((s, l) => s + J.amount(l), 0))}`].join('\n');
};

// look at one job cost
J.open = (id, after = () => {}) => {
  const jc = B.get('jobcosts', id); if (!jc) return U.toast('That job cost is no longer here');
  const [st, k] = J.step(jc), admin = B.isAdmin(), ok = jc.status === 'Approved' && !jc.cancelled, started = J.started(jc), total = J.total(jc), now = J.now(jc), any = Object.keys(jc.bought || {}).length > 0;
  const files = jc.files || [];
  const body = `${jc.reason ? `<div class="note warn" style="margin-bottom:12px"><b>Sent back:</b> ${E(jc.reason)}</div>` : ''}${jc.changed && !jc.cancelled ? '<div class="note warn" style="margin-bottom:12px"><b>The order changed</b> after these costs were put in. Check the items and quantities.</div>' : ''}
    ${U.dl([['Step', U.pill(st, k)], ['Client', E(cli(jc))], jc.title && ['For', E(jc.title)], jc.need && ['Needed by', B.d(jc.need)], jc.sentBy && ['Costs from', E(who(jc.sentBy))], ok && ['Approved by', `${E(who(jc.approvedBy))}, ${B.d(String(jc.approvedAt).slice(0, 10))}`], jc.note && ['Note', E(jc.note)]])}
    <h4 class="fsec" style="margin:20px 0 8px">What it costs us</h4>
    <div class="list">${(jc.lines || []).map(l => { const g = J.got(jc, l), over = g ? B.round(B.n(g.paid) - J.amount(l)) : 0; return `<div class="li jcv"><span class="ic ${g ? 'ok' : ''}">${B.ic(g ? 'check' : 'box')}</span><span class="t"><b>${E(l.desc)}</b><span>${B.fmt(l.qty, Number.isInteger(B.n(l.qty)) ? 0 : 2)} × ${B.n(l.cost) ? B.money(l.cost) : 'no cost yet'} · ${E(J.supplier(l))}</span>${g ? `<span>Paid ${B.money(g.paid)} on ${B.d(g.date)}${g.receipt ? ` · receipt ${E(g.receipt)}` : (g.files || []).length ? ' · receipt attached' : ' · no receipt'}${over > 0 ? ` · <b class="jc-up">${B.money(over)} over</b>` : over < 0 ? ` · <b class="jc-dn">${B.money(-over)} saved</b>` : ''}</span>` : jc.status !== 'Approved' && l.desc ? `<span>${oldPrice(l.desc, l.product, l.cost)}</span>` : ''}</span><b class="num">${B.money(g ? g.paid : J.amount(l))}</b>${ok || g ? `<button class="btn sm ${g ? 'ghost' : 'dark'} jb" data-l="${E(l.id)}">${g ? 'Change' : 'Bought'}</button>` : ''}</div>`; }).join('') || '<p class="muted">No items yet.</p>'}</div>
    <div class="totals" style="margin-top:12px">${any ? `<span>Approved ${B.money(jc.approvedTotal ?? total)}</span><span>Paid so far ${B.money(J.paid(jc))}</span>` : ''}<span>${any ? 'Now comes to' : 'Total cost'}</span><b class="num ${ok && now > B.n(jc.approvedTotal) + 0.005 ? 'neg' : ''}">${B.money(now)}</b></div>
    <div style="margin-top:12px">${profitNote(jc)}</div>
    ${files.length ? `<h4 class="fsec" style="margin:20px 0 8px">Quotations and photos</h4><div class="list">${files.map((f, i) => `<button class="li jf" data-i="${i}"><span class="ic">${B.ic('doc')}</span><span class="t"><b>${E(f.name || 'File')}</b><span>${E(B.logi?.kind?.(f) || 'File')}</span></span></button>`).join('')}</div>` : ''}
    <h4 class="fsec" style="margin:20px 0 8px">History</h4><div class="otl">${[...(jc.log || [])].reverse().map(x => `<div class="oti"><b>${E(x.t)}</b><span class="muted">${E(who(x.by))} · ${B.dt ? B.dt(x.at) : B.d(x.at.slice(0, 10))}</span></div>`).join('') || '<p class="muted">Nothing yet.</p>'}</div>`;
  const edit = `<button class="btn ${started ? '' : 'dark'} je">${B.ic('edit')}${started ? 'Change costs' : 'Put in our costs'}</button>`, list = ok && J.left(jc).length ? `<button class="btn jl">${B.ic('copy')}Copy buying list</button>` : '';
  const foot = jc.cancelled ? '' : ok ? `${admin ? '<button class="btn ghost jt-b">Take back approval</button>' : ''}<span class="sp"></span>${list}` : jc.status === 'Waiting' ? `${admin ? '<button class="btn ghost jback">Send back</button>' : ''}<span class="sp"></span>${edit}${admin ? `<button class="btn dark jok">${B.ic('check')}Approve</button>` : ''}` : `<span class="sp"></span>${edit}`;
  const sh = U.sheet({ title: `Job cost for ${jc.no}`, wide: true, body, foot }), el = sh.el, again = () => { after(); J.open(id, after); };
  const fresh = fn => { const o = structuredClone(B.get('jobcosts', id)); fn(o); sh.close(); again(); };
  U.$$('.jb', el).forEach(b => (b.onclick = () => { sh.close(); boughtForm(id, b.dataset.l, again); }));
  U.$$('.jf', el).forEach(b => (b.onclick = () => B.viewFile(files[+b.dataset.i], files[+b.dataset.i].name || 'File')));
  U.$('.je', el)?.addEventListener('click', () => { sh.close(); J.edit(id, after); });
  U.$('.jl', el)?.addEventListener('click', () => U.copy(J.listText(B.get('jobcosts', id)), 'Buying list copied'));
  U.$('.jok', el)?.addEventListener('click', async () => { if (await approveAsk(structuredClone(B.get('jobcosts', id)))) { sh.close(); again(); U.toast('Approved. It is now in Job costs in Money.'); } });
  U.$('.jback', el)?.addEventListener('click', async () => { const v = await U.dialog({ title: 'Send the costs back?', text: 'Say what to change.', ok: 'Send back', html: '<textarea id="jw" maxlength="300" aria-label="What to change" style="width:100%;min-height:80px;margin-top:10px"></textarea>' }); if (v) fresh(o => J.sendBack(o, v.jw.trim())); });
  U.$('.jt-b', el)?.addEventListener('click', async () => { if (await U.dialog({ title: 'Take back the approval?', text: 'It leaves Job costs in Money, except what is already bought, and waits for your approval again.', ok: 'Take back', danger: true })) fresh(J.takeBack); });
};

// the short version shown inside a client order
J.section = o => {
  const jc = J.of(o.id), [st, k] = J.step(jc), started = J.started(jc);
  return `<h4 class="fsec" style="margin:20px 0 8px">Job cost</h4><button class="li jc-card" type="button"><span class="ic">${B.ic('cart')}</span><span class="t"><b>${started ? `Costs us ${B.money(J.now(jc))}` : 'Put in what we pay for these items'}</b><span>${started ? `${jc.lines.length} ${jc.lines.length === 1 ? 'cost' : 'costs'}. Tap to see, change or approve.` : 'You approve it before anyone buys.'}</span></span>${U.pill(st, k)}</button>${started ? `<div style="margin-top:10px">${profitNote(jc)}</div>` : ''}`;
};

// the Job costs side of the Orders page
J.view = (root, again, tabs) => {
  J.ensureAll();
  const admin = B.isAdmin(), all = [...B.D.jobcosts].filter(j => admin || !j.cancelled).sort((a, b) => String(b.no).localeCompare(String(a.no)));
  const ok = all.filter(j => j.status === 'Approved' && !j.cancelled), buy = ok.filter(j => J.left(j).length), need = J.toCost(), wait = J.waiting();
  const list = { need: all.filter(j => need.includes(j)), wait: all.filter(j => wait.includes(j)), buy, done: ok.filter(j => !J.left(j).length) }[tab] || all;
  root.innerHTML = U.band({ title: 'Orders', sub: admin ? 'Job costs: what we pay to get the things on each order. Approve the costs before anyone buys; they then go to Job costs in Money.' : 'Job costs: put in what we will pay for the things on each order. The admin approves before you buy.',
    figs: [{ l: 'Costs needed', v: String(need.length), hot: !admin && need.length > 0 }, { l: 'Waiting for approval', v: String(wait.length), s: wait.length ? B.kshort(wait.reduce((s, j) => s + J.total(j), 0)) : '', hot: admin && wait.length > 0 }, { l: 'Approved, left to buy', v: B.kshort(buy.reduce((s, j) => s + J.left(j).reduce((t, l) => t + J.amount(l), 0), 0)) }, { l: 'Bought', v: B.kshort(all.reduce((s, j) => s + J.paid(j), 0)) }] }) + `
  <div class="content">${tabs}<div class="card"><div class="tools"><div class="chips">${[['all', 'All'], ['need', 'Costs needed'], ['wait', 'Waiting'], ['buy', 'To buy'], ['done', 'Bought']].map(([k, l]) => `<button class="chip ${k === tab ? 'on' : ''}" data-jt="${k}">${l}</button>`).join('')}</div>${U.searchBox('js', qs, 'Search job costs')}</div>
  ${U.table([{ l: 'Order', v: j => `<b>${E(j.no)}</b><span class="sub">${E(cli(j))}</span>` }, { l: 'What for', v: j => `${E(j.title || (j.lines || []).map(l => l.desc).slice(0, 2).join(', '))}<span class="sub">${(j.lines || []).length} ${(j.lines || []).length === 1 ? 'item' : 'items'}</span>` }, { l: 'Needed by', v: j => j.need ? B.d(j.need) : '' }, { l: 'Costs us', r: 1, v: j => J.started(j) ? B.money(J.now(j)) : '' }, ...(admin ? [{ l: 'Profit', r: 1, v: j => { const x = J.started(j) && profit(j); return x ? `<b class="${x.p < 0 ? 'neg' : ''}">${B.money(x.p)}</b><span class="sub">${x.pct}%</span>` : ''; } }] : []), { l: 'Step', v: j => U.pill(...J.step(j)) }], list, all.length ? 'Nothing at this step.' : 'No job costs yet. They show here once there is a client order.')}</div></div>`;
  U.$$('[data-jt]', root).forEach(b => (b.onclick = () => { tab = b.dataset.jt; again(); }));
  U.bindSearch(root, 'js', v => { qs = v; U.filterRows(root, v); }); U.filterRows(root, qs);
  U.rowClicks(root, id => J.open(id, again));
};

// the admin's Approvals page lists job costs first
const approvals = B.views.approvals;
B.views.approvals = (root, arg) => {
  approvals(root, arg); if (!B.isAdmin()) return;
  const w = J.waiting(); if (!w.length) return;
  U.$('.content', root)?.insertAdjacentHTML('afterbegin', `<div class="card"><header><h2>Job costs to approve</h2></header><div class="list">${w.map(j => { const x = profit(j); return `<div class="li jca"><span class="ic">${B.ic('cart')}</span><span class="t"><b>${E(j.no)} for ${E(cli(j))}</b><span>From ${E(who(j.sentBy))}${x ? ` · ${x.p < 0 ? `<b class="jc-up">loses ${B.money(-x.p)}</b>` : `profit ${B.money(x.p)} (${x.pct}%)`}` : ''}</span></span><b class="num">${B.money(J.total(j))}</b><button class="btn sm dark jc-see" data-id="${E(j.id)}">Look and approve</button></div>`; }).join('')}</div></div>`);
  U.$$('.jc-see', root).forEach(b => (b.onclick = () => J.open(b.dataset.id, () => B.views.approvals(root))));
};
})();
