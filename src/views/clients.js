/* views/clients */
(()=>{
/* Clients: who Bandachi works for, what they owe, favourites first */
const U = B.ui, E = B.esc, C = B.calc;
let q = '';
const FIELDS = [
  { t: 'h', l: 'Company' },
  { k: 'name', l: 'Company name', req: true, wide: true }, { k: 'trade', l: 'Trading name, if different' }, { k: 'sector', l: 'Sector', t: 'sel', o: ['Mining', 'Construction', 'Food & agriculture', 'Energy', 'Engineering', 'Government', 'Transport', 'Retail', 'Other'] },
  { k: 'tpin', l: 'Client TPIN', inputmode: 'numeric' }, { k: 'regNo', l: 'PACRA registration number' },
  { t: 'h', l: 'Person to deal with' },
  { k: 'contact', l: 'Contact person' }, { k: 'contactRole', l: 'Their job title', ph: 'e.g. Procurement officer' }, { k: 'phone', l: 'Phone', ac: 'off', inputmode: 'tel' }, { k: 'whatsapp', l: 'WhatsApp, if different', inputmode: 'tel' },
  { k: 'email', l: 'Email', inputmode: 'email' }, { k: 'accEmail', l: 'Accounts email for invoices', inputmode: 'email' },
  { t: 'h', l: 'Where they are' },
  { k: 'address', l: 'Physical address', t: 'area', ph: 'Plot, street, area' }, { k: 'postal', l: 'Postal address', ph: 'P.O. Box' }, { k: 'town', l: 'Town' }, { k: 'country', l: 'Country', d: 'Zambia' },
  { t: 'h', l: 'Account' },
  { k: 'terms', l: 'Payment days', t: 'num', d: 30 }, { k: 'limit', l: 'Credit limit (K)', t: 'num', hint: 'Most they can owe at once. Leave empty for none.' }, { k: 'currency', l: 'Usually pays in', t: 'sel', o: [['ZMW', 'Kwacha'], ['USD', 'US dollars']] }, { k: 'source', l: 'How they found us', t: 'sel', o: ['', 'Referral', 'Tender', 'Walk-in', 'Phone call', 'Website', 'Social media', 'Existing contact'] },
  { k: 'notes', l: 'Notes', t: 'area', wide: true }
];
const owed = c => B.round(B.D.invoices.filter(i => i.client === c.id && !i.void).reduce((s, i) => s + Math.max(0, C.balance(i)), 0));
const sales = c => B.round(B.D.invoices.filter(i => i.client === c.id && !i.void).reduce((s, i) => s + C.totals(i).total, 0));

// every worker can add a client and change the ones they added; people with Clients in their role manage them all
B.clientMine = c => B.isAdmin() || B.can('clients') || (!!c?.addedBy && c.addedBy === B.session);
B.clientSheet = (rec, after) => U.edit({ title: rec?.id ? rec.name : 'New client', fields: FIELDS, rec: rec || { addedBy: B.session }, coll: 'clients', del: B.isAdmin() || B.can('clients'), onSave: after });

const open = (root, id) => {
  const c = B.get('clients', id); if (!c) return;
  const inv = B.D.invoices.filter(i => i.client === id), qs = B.D.quotes.filter(x => x.client === id), trips = B.D.trips.filter(t => t.client === id);
  const sh = U.sheet({ title: c.name, wide: true, body: `${U.dl([['Contact', E(c.contact || '—')], ['Phone', E(c.phone || '—')], ['Email', E(c.email || '—')], ['Town', E(c.town || '—')], ['Pays within', `${E(c.terms || 30)} days`], ...(B.can('invoices') ? [['Owes', `<b>${B.money(owed(c))}</b>`]] : []), ['Bought in total', B.money(sales(c))]])}
    ${B.can('invoices') ? `<h3 style="margin:22px 0 8px">Invoices</h3>${U.table([{ l: 'No.', v: i => E(i.no) }, { l: 'Date', v: i => B.d(i.date) }, { l: 'Total', r: 1, v: i => B.money(C.totals(i).total) }, { l: 'Status', v: i => U.pill(...C.invStatus(i)) }], inv.slice(0, 12), 'No invoices yet.')}` : ''}
    <p class="muted" style="margin-top:14px">${qs.length} quotations · ${trips.length} trips</p>`,
    foot: `${B.clientMine(c) ? `<button class="btn ghost ed">${B.ic('edit')}Edit</button>` : ''}<span class="sp"></span>${B.can('quotes') ? `<a class="btn" href="#quotes/new?client=${E(id)}">${B.ic('quote')}Quotation</a>` : ''}${owed(c) > 0 ? `<button class="btn dark wa">${B.ic('whats')}Payment reminder</button>` : ''}` });
  U.rowClicks(sh.el, iid => { sh.close(); location.hash = '#invoices/' + iid; });
  const ed = U.$('.ed', sh.el); if (ed) ed.onclick = () => { sh.close(); B.clientSheet(c, () => B.views.clients(root)); };
  const wa = U.$('.wa', sh.el);
  if (wa) wa.onclick = () => {
    const due = inv.filter(i => C.balance(i) > 0.005);
    U.copy(`Good day ${c.contact || ''},\n\nThis is a friendly reminder from Bandachi Enterprises. Our records show ${due.length > 1 ? 'these invoices are' : 'this invoice is'} still open:\n${due.map(i => `${i.no} of ${B.d(i.date)}: ${B.money(C.balance(i))}`).join('\n')}\n\nTotal: ${B.money(owed(c))}\nBank: ${B.D.settings.bank}, account ${B.D.settings.accNo}.\n\nThank you.`, 'Reminder copied. Paste it into WhatsApp or an email.');
  };
};

B.views.clients = (root, id) => {
  const list = [...B.D.clients].sort((a, b) => (b.fav ? 1 : 0) - (a.fav ? 1 : 0) || a.name.localeCompare(b.name));
  const total = B.round(B.D.clients.reduce((s, c) => s + owed(c), 0));
  root.innerHTML = U.band({ title: 'Clients', sub: 'Everyone Bandachi supplies, delivers for or builds for.', acts: `<button class="btn white add">${B.ic('plus')}New client</button>`, figs: [{ l: 'Clients', v: String(B.D.clients.length) }, ...(B.can('invoices') ? [{ l: 'They owe in total', v: B.kshort(total), hot: true }] : [])] }) + `
  <div class="content"><div class="card"><div class="tools">${U.searchBox('cq', q, 'Search clients')}</div>
  ${U.table([
    ...(B.isAdmin() || B.can('clients') ? [{ l: '', v: c => `<button class="star ${c.fav ? 'on' : ''}" data-star="${E(c.id)}" aria-label="Favourite" aria-pressed="${!!c.fav}">${B.ic('star')}</button>` }] : []),
    { l: 'Client', v: c => `<b>${E(c.name)}</b><span class="sub">${E(c.contact || '')}${c.town ? ' · ' + E(c.town) : ''}</span>` },
    { l: 'Sector', v: c => E(c.sector || '') },
    ...(B.can('invoices') ? [{ l: 'Owes', r: 1, v: c => { const o = owed(c); return o > 0 ? `<b>${B.money(o)}</b>` : '<span class="muted">Nothing</span>'; } }] : [])
  ], list, 'No clients match.')}</div></div>`;
  U.bindSearch(root, 'cq', v => { q = v; U.filterRows(root, v); }); U.filterRows(root, q);
  U.rowClicks(root, cid => open(root, cid));
  U.$$('[data-star]', root).forEach(b => (b.onclick = e => { e.stopPropagation(); const c = B.get('clients', b.dataset.star); c.fav = !c.fav; B.save(); b.classList.toggle('on', c.fav); b.setAttribute('aria-pressed', c.fav); if (c.fav) U.sparks(b); }));
  U.$('.add', root).onclick = () => B.clientSheet(null, () => B.views.clients(root));
  if (id) open(root, id);
};

})();