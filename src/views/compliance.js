/* views/compliance */
(()=>{
/* Compliance papers: every certificate and licence with its expiry, so nothing runs out before a tender */
const U = B.ui, E = B.esc, C = B.calc;
const DF = [{ k: 'name', l: 'Paper', req: true, wide: true }, { k: 'issuer', l: 'Issued by' }, { k: 'ref', l: 'Number or reference' }, { k: 'issued', l: 'Issued on', t: 'date' }, { k: 'expires', l: 'Expires on', t: 'date', hint: 'Leave empty if it never expires.' }, { k: 'files', l: 'Copy of the paper', t: 'files', wide: true, hint: 'A scan, photo or PDF of the certificate or licence, up to 10 MB each. Upload the new copy here when it is renewed.' }, { k: 'notes', l: 'Notes', t: 'area', wide: true }];
// truck papers: everyone can renew the dates and upload copies; the rest of the truck stays with Fleet
let ctab = 'company';
const PK = [['roadTax', 'Road tax'], ['insurance', 'Insurance'], ['fitness', 'Fitness'], ['permit', 'Carrier permit']];
const TP = [...PK.map(([k, l]) => ({ k, l: `${l} expires`, t: 'date' })), { k: 'paperFiles', l: 'Copies of the papers', t: 'files', wide: true, hint: 'Scans or photos of the road tax disc, insurance, fitness certificate and permit, up to 10 MB each.' }];
const truckPapers = (root, again) => {
  const trucks = [...B.D.trucks].sort((a, b) => String(a.reg).localeCompare(String(b.reg)));
  const worst = t => PK.map(([k]) => C.expiry(t[k])[1]).reduce((w, k) => k === 'bad' ? 'bad' : k === 'warn' && w !== 'bad' ? 'warn' : w, 'ok');
  return `<div class="card">${U.table([{ l: 'Truck', v: t => `<b>${E(t.reg)}</b><span class="sub">${E(t.model || '')}</span>` },
    ...PK.map(([k, l]) => ({ l, v: t => t[k] ? U.pill(C.expiry(t[k])[1] === 'ok' ? B.d(t[k]) : C.expiry(t[k])[0], C.expiry(t[k])[1]) : U.pill('Not set', 'warn') })),
    { l: 'Copies', v: t => (t.paperFiles || []).length ? U.pill(`${t.paperFiles.length} file${t.paperFiles.length > 1 ? 's' : ''}`, 'ok') : U.pill('No copy', 'warn') }], trucks.map(t => ({ ...t, _k: worst(t) })), 'No trucks yet. They are added in Fleet.')}</div>`;
};
B.views.compliance = root => {
  const again = () => B.views.compliance(root);
  if (ctab === 'trucks') {
    const bad = B.D.trucks.filter(t => PK.some(([k]) => C.expiry(t[k])[1] === 'bad')).length, soon = B.D.trucks.filter(t => PK.some(([k]) => C.expiry(t[k])[1] === 'warn')).length;
    root.innerHTML = U.band({ title: 'Truck papers', sub: 'Road tax, insurance, fitness and carrier permits for every truck. Everyone can renew the dates and upload the copies; the rest of each truck is kept in Fleet.', figs: [{ l: 'Trucks', v: String(B.D.trucks.length) }, { l: 'With an expired paper', v: String(bad), hot: bad > 0 }, { l: 'Expiring this month', v: String(soon) }] }) + `<div class="content"><div class="tools bare">${U.tabs([['company', 'Company papers'], ['trucks', 'Truck papers']], ctab)}</div>${truckPapers(root, again)}</div>`;
    U.bindTabs(root, t => { ctab = t; again(); });
    U.rowClicks(root, id => U.edit({ title: `Papers for ${B.get('trucks', id).reg}`, fields: TP, rec: B.get('trucks', id), coll: 'trucks', onSave: again, del: false }));
    return;
  }
  const docs = [...B.D.docs].sort((a, b) => (a.expires || '9999').localeCompare(b.expires || '9999'));
  const st = docs.map(d => C.expiry(d.expires)[1]), bad = st.filter(k => k === 'bad').length, soon = st.filter(k => k === 'warn').length;
  const open = B.D.tenders.filter(t => ['Found', 'Preparing'].includes(t.status));
  root.innerHTML = U.band({ title: 'Compliance papers', sub: 'Bandachi\'s certificates and licences. Everyone can add a paper, upload its copy and update it; only the admin can delete one. Anything expiring within a month shows in Checks, and tenders warn when a paper they need will not be valid on closing day.', acts: `<button class="btn white add">${B.ic('plus')}Add a paper</button>`,
    figs: [{ l: 'Papers', v: String(docs.length) }, { l: 'Expired', v: String(bad), hot: bad > 0 }, { l: 'Expiring this month', v: String(soon) }] }) + `
  <div class="content"><div class="tools bare">${U.tabs([['company', 'Company papers'], ['trucks', 'Truck papers']], ctab)}</div><div class="card">${U.table([{ l: 'Paper', v: d => `<b>${E(d.name)}</b><span class="sub">${E(d.issuer || '')}${d.ref ? ' · ' + E(d.ref) : ''}</span>` }, { l: 'Copy', v: d => (d.files || []).length ? U.pill(`${d.files.length} file${d.files.length > 1 ? 's' : ''}`, 'ok') : U.pill('No copy', 'warn') }, { l: 'Status', v: d => { const [t, k] = C.expiry(d.expires); return U.pill(t, k); } },
    { l: 'Needed by', v: d => { const n = open.filter(t => (t.need || []).includes(d.name)).length; return n ? `${n} open tender${n > 1 ? 's' : ''}` : ''; } }], docs)}</div></div>`;
  U.bindTabs(root, t => { ctab = t; again(); });
  U.rowClicks(root, id => U.edit({ title: B.get('docs', id).name, fields: DF, rec: B.get('docs', id), coll: 'docs', onSave: again, del: B.isAdmin() }));
  U.$('.add', root).onclick = () => U.edit({ title: 'New paper', fields: DF, rec: {}, coll: 'docs', onSave: again });
};

})();