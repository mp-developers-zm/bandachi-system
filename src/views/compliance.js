/* views/compliance */
(()=>{
/* Compliance papers: every certificate and licence with its expiry, so nothing runs out before a tender */
const U = B.ui, E = B.esc, C = B.calc;
const DF = [{ k: 'name', l: 'Paper', req: true, wide: true }, { k: 'issuer', l: 'Issued by' }, { k: 'ref', l: 'Number or reference' }, { k: 'issued', l: 'Issued on', t: 'date' }, { k: 'expires', l: 'Expires on', t: 'date', hint: 'Leave empty if it never expires.' }, { k: 'files', l: 'Copy of the paper', t: 'files', wide: true, hint: 'A scan, photo or PDF of the certificate or licence, up to 10 MB each. Upload the new copy here when it is renewed.' }, { k: 'notes', l: 'Notes', t: 'area', wide: true }];
B.views.compliance = root => {
  const again = () => B.views.compliance(root), docs = [...B.D.docs].sort((a, b) => (a.expires || '9999').localeCompare(b.expires || '9999'));
  const st = docs.map(d => C.expiry(d.expires)[1]), bad = st.filter(k => k === 'bad').length, soon = st.filter(k => k === 'warn').length;
  const open = B.D.tenders.filter(t => ['Found', 'Preparing'].includes(t.status));
  root.innerHTML = U.band({ title: 'Compliance papers', sub: 'Bandachi\'s certificates and licences. Everyone can add a paper, upload its copy and update it; only the admin can delete one. Anything expiring within a month shows in Checks, and tenders warn when a paper they need will not be valid on closing day.', acts: `<button class="btn white add">${B.ic('plus')}Add a paper</button>`,
    figs: [{ l: 'Papers', v: String(docs.length) }, { l: 'Expired', v: String(bad), hot: bad > 0 }, { l: 'Expiring this month', v: String(soon) }] }) + `
  <div class="content"><div class="card">${U.table([{ l: 'Paper', v: d => `<b>${E(d.name)}</b><span class="sub">${E(d.issuer || '')}${d.ref ? ' · ' + E(d.ref) : ''}</span>` }, { l: 'Copy', v: d => (d.files || []).length ? U.pill(`${d.files.length} file${d.files.length > 1 ? 's' : ''}`, 'ok') : U.pill('No copy', 'warn') }, { l: 'Status', v: d => { const [t, k] = C.expiry(d.expires); return U.pill(t, k); } },
    { l: 'Needed by', v: d => { const n = open.filter(t => (t.need || []).includes(d.name)).length; return n ? `${n} open tender${n > 1 ? 's' : ''}` : ''; } }], docs)}</div></div>`;
  U.rowClicks(root, id => U.edit({ title: B.get('docs', id).name, fields: DF, rec: B.get('docs', id), coll: 'docs', onSave: again, del: B.isAdmin() }));
  U.$('.add', root).onclick = () => U.edit({ title: 'New paper', fields: DF, rec: {}, coll: 'docs', onSave: again });
};

})();