/* views/tenders */
(()=>{
/* Tenders: every bid from first sight to delivery, what is supplied, where it comes from, and whether the papers are ready */
const U = B.ui, E = B.esc, C = B.calc;
const STAGES = ['Found', 'Preparing', 'Submitted', 'Evaluation', 'Won', 'Delivering', 'Completed', 'Lost'];
let stage = 'Open';
const FIELDS = [
  { k: 'title', l: 'Tender', req: true, wide: true }, { k: 'ref', l: 'Reference number', req: true }, { k: 'entity', l: 'Buyer', req: true },
  { k: 'cat', l: 'Category' }, { k: 'status', l: 'Stage', t: 'sel', o: STAGES }, { k: 'clarify', l: 'Questions close', t: 'date' }, { k: 'site', l: 'Site visit', t: 'date' },
  { k: 'closing', l: 'Closing date', t: 'date', req: true }, { k: 'security', l: 'Bid security (K)', t: 'num' },   { k: 'owner', l: 'Person in charge', t: 'sel', o: U.refOpts('staff') }, { k: 'notes', l: 'Notes', t: 'area', wide: true }, { k: 'files', l: 'Tender documents', t: 'files', wide: true, hint: 'The tender document, bid forms, price schedule, certificates. Photos, PDFs, Word or Excel, up to 10 MB each.' }
];
const val = t => B.round((t.items || []).reduce((s, i) => s + B.n(i.qty) * B.n(i.price), 0));
const cost = t => B.round((t.items || []).reduce((s, i) => s + B.n(i.qty) * B.n(i.cost), 0));
const ready = t => (t.need || []).map(n => { const d = B.D.docs.find(x => x.name === n); const ok = d && (!d.expires || B.date(d.expires) >= B.date(t.closing)); return { n, ok, d }; });
// the bid's journey, worked out from what has been done, so nobody has to type a percentage
const STEPS = ['Papers', 'Items', 'Supplier prices', 'Our prices', 'Submitted', 'Result'];
const track = t => {
  const r = ready(t), it = t.items || [], st = STAGES.indexOf(t.status);
  const done = [r.length > 0 && r.every(x => x.ok), it.length > 0, it.length > 0 && it.every(i => i.supplier === '' || B.n(i.cost) > 0), it.length > 0 && it.every(i => B.n(i.price) > 0), st >= 2, st >= 4];
  const n = done.filter(Boolean).length, now = done.indexOf(false);
  return { done, n, pct: Math.round(n / STEPS.length * 100), next: now < 0 ? '' : STEPS[now] };
};
B.tenderTrack = track; B.tenderSteps = STEPS;
const trackBar = (t, big) => { const k = track(t), d = B.daysTo(t.closing), open = ['Found', 'Preparing'].includes(t.status), late = open && d < 0;
  return `<div class="tdk ${big ? 'big' : ''}" title="${k.pct}% done${k.next ? ', next: ' + E(k.next) : ''}"><div class="tdk-steps">${STEPS.map((x, i) => `<i class="${k.done[i] ? 'on' : i === k.done.indexOf(false) ? 'now' : ''}" style="--i:${i}">${big ? `<span>${E(x)}</span>` : ''}</i>`).join('')}</div><small><b>${k.pct}%</b>${k.next ? ` · next: ${E(k.next.toLowerCase())}` : ' · done'}${open ? ` · <em class="${late ? 'late' : d <= (B.n(B.D.settings.tenderAlert) || 7) ? 'soon' : ''}">${late ? 'closed ' + -d + ' days ago' : d === 0 ? 'closes today' : d + ' days to closing'}</em>` : ''}</small></div>`; };
B.tenderBar = trackBar;
const kind = s => ({ Found: '', Preparing: 'blue', Submitted: 'blue', Evaluation: 'warn', Won: 'ok', Delivering: 'ok', Completed: 'ok', Lost: 'bad' }[s]);

const itemsTab = (t, money) => `<div class="tw"><table><thead><tr><th>Item</th><th class="r">Qty</th><th>Source</th>${money ? '<th class="r">Cost</th>' : ''}<th class="r">Our price</th>${money ? '<th class="r">Margin</th>' : ''}<th></th></tr></thead><tbody>${(t.items || []).map((i, k) => `<tr><td><b>${E(i.desc)}</b></td><td class="r">${B.fmt(i.qty, 0)} ${E(i.unit || '')}</td><td>${E(i.supplier ? B.name('suppliers', i.supplier) : 'Bandachi team')}</td>${money ? `<td class="r">${B.money(i.cost)}</td>` : ''}<td class="r">${B.money(i.price)}</td>${money ? `<td class="r">${i.price ? Math.round((1 - i.cost / i.price) * 100) + '%' : ''}</td>` : ''}<td><button class="btn icon ghost sm irm" data-k="${k}" aria-label="Remove item">${B.ic('x')}</button></td></tr>`).join('')}</tbody></table></div>
  <div class="totals" style="margin-top:10px"><span>Bid value ${B.money(val(t))} before VAT</span>${money ? `<span>Cost ${B.money(cost(t))} · profit ${B.money(val(t) - cost(t))}</span>` : ''}</div>
  <div class="form" style="margin-top:14px;grid-template-columns:2fr 70px 1fr 1fr 1fr auto;align-items:end"><div class="f"><label>Item</label><input class="nd"></div><div class="f"><label>Qty</label><input class="nq" inputmode="decimal" value="1"></div><div class="f"><label>Source</label><select class="ns"><option value="">Bandachi team</option>${B.D.suppliers.map(s => `<option value="${E(s.id)}">${E(s.name)}</option>`).join('')}</select></div><div class="f"><label>Cost each</label><input class="nc" inputmode="decimal"></div><div class="f"><label>Our price each</label><input class="np2" inputmode="decimal"></div><button class="btn dark addi">${B.ic('plus')}Add</button></div>`;
const papersTab = t => { const r = ready(t); return `<div class="list">${r.map(x => `<div class="li"><span class="ic ${x.ok ? 'ok' : 'bad'}">${B.ic(x.ok ? 'check' : 'x')}</span><span class="t"><b>${E(x.n)}</b><span>${x.d ? (x.ok ? `Valid at closing${x.d.expires ? `, to ${B.d(x.d.expires)}` : ''}` : `Expires ${B.d(x.d.expires)}, before closing on ${B.d(t.closing)}. Renew it first.`) : 'Not in the compliance papers yet.'}</span></span></div>`).join('') || '<p class="muted">No papers listed.</p>'}</div>
  <div style="display:flex;gap:8px;margin-top:12px"><select class="addn" style="flex:1;height:40px;border-radius:10px"><option value="">Add a paper the buyer asks for…</option>${B.D.docs.filter(d => !(t.need || []).includes(d.name)).map(d => `<option>${E(d.name)}</option>`).join('')}</select></div>`; };
const diaryTab = t => `<div class="list">${[...(t.log || [])].reverse().map(l => `<div class="li"><span class="ic">${B.ic('flag')}</span><span class="t"><b>${E(l.text)}</b><span>${B.d(l.date)}</span></span></div>`).join('')}</div><div style="display:flex;gap:8px;margin-top:12px"><input class="dl" placeholder="What happened, e.g. clarification sent" style="flex:1;height:42px;border-radius:10px;padding:0 12px"><button class="btn dark adl">Add</button></div>`;

const open = (id, again, tab = 'over') => {
  const t = B.get('tenders', id), money = B.sees('money'), r = ready(t), d = B.daysTo(t.closing);
  const over = `${U.dl([['Buyer', E(t.entity)], ['Reference', E(t.ref)], ['Category', E(t.cat || '')], ['Stage', U.pill(t.status, kind(t.status))], ['Closing', `${B.d(t.closing)} ${d >= 0 && ['Found', 'Preparing'].includes(t.status) ? `<b>(${d} days left)</b>` : ''}`], ['Questions close', B.d(t.clarify)], ['Site visit', t.site ? B.d(t.site) : 'None'], ['Bid security', t.security ? B.money(t.security) : 'Not needed'], ['Bid value', B.money(val(t))], ['Papers ready', `${r.filter(x => x.ok).length} of ${r.length}`], ['In charge', E(B.name('staff', t.owner))]])}
    <h3 style="margin:18px 0 10px">Bid progress</h3>${trackBar(t, true)}${t.notes ? `<p class="note">${E(t.notes)}</p>` : ''}`;
  const filesTab = `<p class="muted" style="margin-top:0">The tender document, bid forms, price schedules and anything else for this bid. Photos, PDFs, Word or Excel files, up to 10 MB each. They are kept on the server, so attach them while online.</p><div data-att>${U.attach(t.files || [])}<input type="hidden" class="tf" value="${E(JSON.stringify(t.files || []))}"><span class="msg" aria-live="polite" style="color:var(--bad)"></span></div>`;
  const body = { over, items: itemsTab(t, money), papers: papersTab(t), files: filesTab, diary: diaryTab(t) }[tab];
  const sh = U.sheet({ title: t.title, wide: true, body: U.tabs([['over', 'Overview'], ['items', 'What we supply'], ['papers', 'Papers'], ['files', `Files${(t.files || []).length ? ' (' + t.files.length + ')' : ''}`], ['diary', 'Diary']], tab) + body,
    foot: `<button class="btn ghost ed">${B.ic('edit')}Edit</button><span class="sp"></span><button class="btn mv">Change stage</button>${(t.items || []).length && B.can('quotes') ? `<button class="btn bq">${B.ic('quote')}Price list</button>` : ''}${t.status === 'Won' ? `<button class="btn pri po">${B.ic('cart')}Order the items</button>` : ''}` });
  const re = k => { sh.close(); open(id, again, k); };
  U.$('.tf', sh.el)?.addEventListener('change', e => { let fl = []; try { fl = JSON.parse(e.target.value || '[]'); } catch {} const n = (t.files || []).length; t.files = fl; B.put('tenders', t); B.log(`Tender ${t.ref}: ${fl.length > n ? 'file added' : 'file removed'}`); const tb = U.$('[data-tab="files"]', sh.el); if (tb) tb.textContent = `Files${fl.length ? ' (' + fl.length + ')' : ''}`; });
  U.bindTabs(sh.el, k => re(k));
  U.$('.ed', sh.el).onclick = () => { sh.close(); U.edit({ title: t.title, fields: FIELDS, rec: t, coll: 'tenders', wide: true, onSave: again }); };
  U.$('.mv', sh.el).onclick = e => U.menu(e.currentTarget, STAGES.filter(s => s !== t.status).map(s => ({ label: s, icon: 'arrow', fn: () => { t.status = s; (t.log = t.log || []).push({ date: B.today(), text: `Moved to ${s.toLowerCase()}` }); B.save(); B.log(`Tender ${t.ref} moved to ${s.toLowerCase()}`); again(); re(tab); if (s === 'Won') U.confetti(U.$('.mv', document)); } })));
  const bq = U.$('.bq', sh.el); if (bq) bq.onclick = () => { sh.close(); const cl = B.D.clients.find(c => c.name === t.entity); B.editDoc('quote', { client: cl?.id || '', division: 'Projects', label: `Bid for ${t.ref}`, eyebrow: 'Tender price schedule', vat: B.D.settings.vatDefault, lines: t.items.map(i => ({ desc: i.desc, qty: i.qty, unit: i.unit, price: i.price })) }, again); };
  const po = U.$('.po', sh.el); if (po) po.onclick = () => {
    const by = {}; t.items.filter(i => i.supplier).forEach(i => (by[i.supplier] = by[i.supplier] || []).push(i));
    Object.entries(by).forEach(([sp, items]) => B.put('pos', { no: 'PO-' + B.pad(B.next('po'), 4), date: B.today(), supplier: sp, status: 'Draft', tender: t.id, lines: items.map(i => ({ product: B.D.products.find(p => p.name === i.desc)?.id || '', desc: i.desc, qty: i.qty, cost: i.cost })) }));
    t.status = 'Delivering'; (t.log = t.log || []).push({ date: B.today(), text: `${Object.keys(by).length} purchase orders drafted` }); B.save(); sh.close(); again(); U.success('Orders drafted', `${Object.keys(by).length} draft purchase orders are in Stock and buying, one per supplier.`);
  };
  const ai = U.$('.addi', sh.el); if (ai) ai.onclick = () => { const g = c => U.$(c, sh.el).value; if (!g('.nd').trim()) return U.shake(U.$('.nd', sh.el).closest('.f')); (t.items = t.items || []).push({ desc: g('.nd').trim(), qty: B.n(g('.nq')), unit: 'each', supplier: g('.ns'), cost: B.n(g('.nc')), price: B.n(g('.np2')) }); B.save(); re('items'); };
  U.$$('.irm', sh.el).forEach(b => (b.onclick = () => { t.items.splice(+b.dataset.k, 1); B.save(); re('items'); }));
  const an = U.$('.addn', sh.el); if (an) an.onchange = () => { if (an.value) { (t.need = t.need || []).push(an.value); B.save(); re('papers'); } };
  const al = U.$('.adl', sh.el); if (al) al.onclick = () => { const v = U.$('.dl', sh.el).value.trim(); if (v) { (t.log = t.log || []).push({ date: B.today(), text: v }); B.save(); re('diary'); } };
};

B.views.tenders = (root, arg) => {
  const again = () => B.views.tenders(root), all = B.D.tenders;
  const openOnes = all.filter(t => ['Found', 'Preparing', 'Submitted', 'Evaluation'].includes(t.status)), decided = all.filter(t => ['Won', 'Delivering', 'Completed', 'Lost'].includes(t.status));
  const won = decided.filter(t => t.status !== 'Lost').length;
  const list = all.filter(t => stage === 'All' || (stage === 'Open' ? openOnes.includes(t) : t.status === stage)).sort((a, b) => a.closing.localeCompare(b.closing));
  root.innerHTML = U.band({ title: 'Tenders', sub: 'Each bid with its dates, what Bandachi will supply, where it comes from, and a check that every paper the buyer asks for is still valid on closing day.', acts: `<button class="btn white add">${B.ic('plus')}New tender</button>`,
    figs: [{ l: 'Open bids', v: String(openOnes.length), s: B.kshort(openOnes.reduce((s, t) => s + val(t), 0)) }, { l: 'Won', v: decided.length ? Math.round(won / decided.length * 100) + '%' : '—', s: `${won} of ${decided.length} decided` }, { l: 'Next closing', v: openOnes.filter(t => B.daysTo(t.closing) >= 0).length ? `${Math.min(...openOnes.filter(t => B.daysTo(t.closing) >= 0).map(t => B.daysTo(t.closing)))} days` : '—', hot: true }] }) + `
  <div class="content"><div class="card"><div class="tools">${B.isAdmin() ? `<button class="btn ghost sm tal" style="order:2;margin-left:auto">${B.ic('bell')}Warn me ${B.n(B.D.settings.tenderAlert) || 7} days before closing</button>` : ''}<div class="chips">${['Open', 'All', ...STAGES].map(s => `<button class="chip ${s === stage ? 'on' : ''}" data-s="${s}">${s}</button>`).join('')}</div></div>
  ${U.table([{ l: 'Tender', v: t => `<b>${E(t.title)}</b><span class="sub">${E(t.ref)} · ${E(t.entity)}</span>` }, { l: 'Closing', v: t => { const open = ['Found', 'Preparing'].includes(t.status), [txt, k] = B.x2.daysPill(B.daysTo(t.closing)); return `${B.d(t.closing)}${open ? `<span class="sub">${U.pill(txt, k)}</span>` : ''}`; } }, { l: 'Value', r: 1, v: t => B.money(val(t), 0) }, { l: 'Progress', v: t => trackBar(t) }, { l: 'Papers', v: t => { const r = ready(t), ok = r.filter(x => x.ok).length; return U.pill(`${ok} of ${r.length}`, ok === r.length ? 'ok' : 'bad'); } }, { l: 'Stage', v: t => U.pill(t.status, kind(t.status)) }], list, 'No tenders here.')}</div></div>`;
  U.$$('[data-s]', root).forEach(b => (b.onclick = () => { stage = b.dataset.s; again(); }));
  U.rowClicks(root, id => open(id, again));
  U.$('.add', root).onclick = () => U.edit({ title: 'New tender', fields: FIELDS, rec: { status: 'Found', progress: 0, items: [], need: ['Tax clearance certificate', 'NAPSA compliance certificate', 'ZPPA supplier registration', 'PACRA annual return 2026'], log: [{ date: B.today(), text: 'Tender added' }] }, coll: 'tenders', wide: true, onSave: o => { again(); if (o) open(o.id, again, 'items'); } });
  if (arg && B.get('tenders', arg)) open(arg, again);
  U.$('.tal', root)?.addEventListener('click', async () => { const v = await U.dialog({ title: 'Tender warnings', ok: 'Save', html: `<div class="form"><div class="f wide"><label for="ta">Days before closing to start warning</label><input id="ta" inputmode="numeric" value="${B.n(B.D.settings.tenderAlert) || 7}"><span class="hint">Questions closing and site visits get 3 days' warning. Two days before closing it turns red.</span></div></div>` }); if (!v) return; const d = Math.max(1, Math.min(60, Math.round(B.n(v.ta)) || 7)); B.D.settings.tenderAlert = d; B.save(); B.log(`Tender warnings set to ${d} days`); again(); });
};

})();