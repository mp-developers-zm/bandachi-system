/* views/inv-split */
(()=>{
/* Invoices as a list on the left and the chosen invoice on the right, with a filter capsule (layout from the dark invoices reference) */
const U = B.ui, E = B.esc, C = B.calc;
const FILTERS = [['all', 'All invoices'], ['unpaid', 'Unpaid'], ['bad', 'Overdue'], ['ok', 'Paid']];
const keep = (f, i) => f === 'all' || (f === 'unpaid' ? ['blue', 'warn'].includes(C.invStatus(i)[1]) : C.invStatus(i)[1] === f);

const detail = i => {
  if (!i) return '<div class="isd-empty">Choose an invoice to see it here.</div>';
  const t = C.totals(i), paid = C.paid(i), bal = C.balance(i), [st, k] = C.invStatus(i), c = B.get('clients', i.client) || {};
  return `<div class="isd-in"><header><span class="av">${E(B.initials(c.name || '?'))}</span><div><b>${E(c.name || '—')}</b><small>${E(i.title || 'Invoice')}</small></div>${U.pill(st, k)}</header>
    <div class="isd-meta"><div><small>Invoice</small><b>${E(i.no)}</b></div><div><small>Issued</small><b>${B.d(i.date)}</b></div><div><small>Due</small><b>${B.d(i.due)}</b></div></div>
    <div class="isd-lines">${(i.lines || []).slice(0, 6).map(l => `<div><span>${E(l.desc || l.item || 'Item')}</span><b>${B.money(B.n(l.qty) * B.n(l.price))}</b></div>`).join('')}${(i.lines || []).length > 6 ? `<p class="muted">And ${(i.lines || []).length - 6} more lines</p>` : ''}</div>
    <dl class="isd-sum"><div><dt>Sub total</dt><dd>${B.money(t.sub)}</dd></div>${t.vat ? `<div><dt>VAT ${B.D.settings.vatRate}%</dt><dd>${B.money(t.vat)}</dd></div>` : ''}<div><dt>Total</dt><dd>${B.money(t.total)}</dd></div>${paid ? `<div><dt>Paid</dt><dd>${B.money(paid)}</dd></div>` : ''}<div class="due"><dt>Balance due</dt><dd>${U.np(B.money(bal))}</dd></div></dl>
    <div class="isd-acts"><button class="btn white open">${B.ic('doc')}Open invoice</button>${bal > 0.005 && !i.void ? `<button class="btn light pay">${B.ic('cash')}Record payment</button>` : ''}</div></div>`;
};

B.invSplit = (root, again, q) => {
  const host = U.$('.isplit', root); if (!host) return;
  const st = B.invSplit.st || (B.invSplit.st = { f: 'all', sel: '' });
  const list = [...B.D.invoices].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const shown = list.filter(i => keep(st.f, i));
  if (!shown.find(i => i.id === st.sel)) st.sel = shown[0]?.id || '';
  const count = f => list.filter(i => keep(f, i)).length;
  host.innerHTML = `<div class="isl"><div class="caps" role="tablist">${FILTERS.map(([f, l]) => `<button role="tab" data-f="${f}" class="${st.f === f ? 'on' : ''}" aria-selected="${st.f === f}">${l}${f === 'all' ? '' : ` <i>${count(f)}</i>`}</button>`).join('')}</div>
    <div class="irows">${shown.map(i => { const c = B.name('clients', i.client), [s, k] = C.invStatus(i); return `<button class="irow ${i.id === st.sel ? 'on' : ''}" data-id="${E(i.id)}"><span class="av">${E(B.initials(c))}</span><span class="t"><b>${E(c)}</b><small>${E(i.no)} · ${B.d(i.date)}</small></span><span class="r"><b class="num">${B.money(C.totals(i).total, 0)}</b><small class="${k}">${E(s)}</small></span></button>`; }).join('') || '<div class="empty">No invoices here.</div>'}</div></div>
    <div class="isd">${detail(B.get('invoices', st.sel))}</div>`;
  U.$$('.caps button', host).forEach(b => (b.onclick = () => { st.f = b.dataset.f; st.sel = ''; B.invSplit(root, again, q); }));
  U.$$('.irow', host).forEach(b => (b.onclick = () => {
    st.sel = b.dataset.id; U.$$('.irow', host).forEach(x => x.classList.toggle('on', x === b));
    const d = U.$('.isd', host); d.innerHTML = detail(B.get('invoices', st.sel)); wire(d);
    if (matchMedia('(max-width: 900px)').matches) d.scrollIntoView({ behavior: U.reduced() ? 'auto' : 'smooth', block: 'start' });
  }));
  const wire = d => {
    const i = B.get('invoices', st.sel); if (!i) return;
    U.$('.open', d)?.addEventListener('click', () => B.openDoc('invoice', i.id, again));
    U.$('.pay', d)?.addEventListener('click', () => B.payment(i, again));
  };
  wire(U.$('.isd', host));
  if (q) U.filterRows(root, q);
};

})();