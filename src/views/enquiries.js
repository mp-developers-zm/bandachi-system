/* views/enquiries */
(()=>{
/* Enquiries: every request that comes in by phone, WhatsApp, email or walk-in, until it becomes a quotation or is closed */
const U = B.ui, E = B.esc;
const ST = ['New', 'Quoted', 'Won', 'Lost'];
const FF = () => [{ k: 'name', l: 'Who is asking', req: true }, { k: 'client', l: 'Existing client', t: 'sel', o: U.refOpts('clients') }, { k: 'phone', l: 'Phone' },
  { k: 'source', l: 'Came in by', t: 'sel', o: ['Phone call', 'WhatsApp', 'Email', 'Walk-in', 'Referral', 'Website'] }, { k: 'division', l: 'Division', t: 'sel', o: ['Logistics', 'Supply', 'Projects'] },
  { k: 'status', l: 'Stage', t: 'sel', o: ST }, { k: 'need', l: 'What they need', t: 'area', wide: true, req: true }];
B.views.enquiries = root => {
  const again = () => B.views.enquiries(root), all = [...B.D.enquiries].sort((a, b) => b.date.localeCompare(a.date));
  const wk = all.filter(e => B.daysTo(e.date) > -7), fresh = all.filter(e => e.status === 'New'), done = all.filter(e => e.status === 'Won' || e.status === 'Lost');
  root.innerHTML = U.band({ title: 'Enquiries', sub: 'Write down every request as it comes in, then turn it into a quotation in one tap. Requests waiting more than a day show in Checks.', acts: `<button class="btn white add">${B.ic('plus')}New enquiry</button>`,
    figs: [{ l: 'This week', v: String(wk.length) }, { l: 'Waiting for a quote', v: String(fresh.length), hot: fresh.length > 0 }, { l: 'Won', v: done.length ? Math.round(done.filter(e => e.status === 'Won').length / done.length * 100) + '%' : '—' }] }) + `
  <div class="content"><div class="board">${ST.map(s => `<div class="col"><h4>${s} <span class="muted">${all.filter(e => e.status === s).length}</span></h4>${all.filter(e => e.status === s).slice(0, 12).map(e => `<button class="tcard" data-id="${e.id}"><b>${E(e.name)}</b><small>${E(e.need).slice(0, 90)}</small><small class="muted">${E(e.source || '')} · ${B.d(e.date)} · ${E(B.name('users', e.by))}</small></button>`).join('')}</div>`).join('')}</div></div>`;
  const edit = e => U.edit({ title: e.id ? e.name : 'New enquiry', fields: FF(), rec: e, coll: 'enquiries', wide: true,
    extra: e.id && e.status === 'New' && B.can('quotes') ? `<button class="btn pri mq" style="margin-top:14px">${B.ic('quote')}Make the quotation</button>` : '',
    onSave: (o, isNew) => { if (o && isNew) B.log(`Enquiry from ${o.name} logged`); again(); } });
  U.$$('.tcard', root).forEach(c => (c.onclick = () => {
    const e = B.get('enquiries', c.dataset.id), sh = edit(e), mq = U.$('.mq', sh.el);
    if (mq) mq.onclick = () => { sh.close(); e.status = 'Quoted'; B.save(); B.log(`Enquiry from ${e.name} quoted`); B.editDoc('quote', { client: e.client || '', division: e.division, label: e.need.split('\n')[0].slice(0, 70), vat: B.D.settings.vatDefault }, again); };
  }));
  U.$('.add', root).onclick = () => edit({ date: B.today(), status: 'New', source: 'Phone call', division: 'Logistics', by: B.session });
};
B.seedEnquiries = d => {
  const by = d.users.filter(u => u.role === 'r_log' || u.role === 'r_proj').map(u => u.id), T = B.today();
  d.enquiries = [['Copperbelt Millers', 'c1', 'Phone call', 'Logistics', 'Two 30-tonne loads of maize, Kitwe to Lusaka, next week', 'New', 0], ['Mr Banda, Chingola', '', 'WhatsApp', 'Supply', 'Price for 20 HDPE pipes, 110 mm, PN10', 'New', 1],
    ['Sample Agro', 'c8', 'Email', 'Logistics', 'Reefer to Mongu again, early January', 'Quoted', 2], ['Kansanshi contractor', '', 'Referral', 'Projects', 'Electrical installation for a workshop, about 400 m²', 'Quoted', 4],
    ['Ndola City Council', '', 'Walk-in', 'Supply', 'Street light fittings, 60 units', 'Won', 8], ['Lumwana transport desk', '', 'Phone call', 'Logistics', 'Flatbed for a generator to Solwezi', 'Lost', 11]]
    .map(([name, client, source, division, need, status, ago], i) => ({ id: 'en' + i, date: B.addDays(T, -ago), name, client, source, division, need, status, by: by[i % by.length], phone: '' }));
};

})();