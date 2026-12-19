/* views/tracking */
(()=>{
/* Client tracking: each load on the road gets a private link the client opens to see where it is, without phoning.
   The link shows only that one trip's progress: no prices, no driver's phone, nothing about other clients */
const U = B.ui, E = B.esc, Y = B.x2;
const LIVE = ['Planned', 'Loading', 'In transit', 'Delivered', 'POD received'];

const shareMsg = (t, link) => { const c = B.get('clients', t.client) || {}; return `Hello ${c.contact || c.name || ''}, you can follow your load ${t.no} (${t.cargo || 'cargo'}) from ${t.from} to ${t.to} here, any time: ${link}\n\nBandachi Enterprises Limited`; };

B.trackSheet = (t, again) => {
  if (!t.tcode) { t.tcode = Y.code(); B.save(); }
  const link = Y.trackLink(t), v = Y.publicView(t);
  const sh = U.sheet({ title: `Tracking for ${t.no}`, body: `<p class="muted" style="margin-top:0">This is all the client sees. Nothing about money, the driver or other clients.</p>
    <div class="trk-prev card">${trackCard(v)}</div>
    <div class="form" style="margin-top:14px"><div class="f wide"><label for="tw">Where the truck is now</label><input id="tw" value="${E(t.where || '')}" placeholder="e.g. Kapiri Mposhi, heading north"></div></div>
    ${link ? `<p class="muted">Link: <span class="mono">${E(link)}</span></p>` : `<p class="sample">The tracking page goes live once it has a home online. Until then, copy the update message instead.</p>`}`,
    foot: `<button class="btn ghost nc">New link</button><span class="sp"></span><button class="btn ghost sv">${B.ic('pin')}Save location</button><button class="btn dark cp">${B.ic('whats')}${link ? 'Copy link message' : 'Copy update message'}</button>` });
  const save = () => { const w = U.$('#tw', sh.el).value.trim(); if (w !== (t.where || '')) { t.where = w; t.whereAt = new Date().toISOString(); B.save(); B.log(`Trip ${t.no}: location updated to ${w}`); } };
  U.$('.sv', sh.el).onclick = () => { save(); sh.close(); U.toast('Location saved'); again?.(); };
  U.$('.cp', sh.el).onclick = () => { save(); const vv = Y.publicView(t); U.copy(link ? shareMsg(t, link) : `Hello, an update on your load ${t.no} (${vv.cargo}) from ${vv.from} to ${vv.to}: ${vv.status.toLowerCase()}${vv.where ? `, last seen at ${vv.where}` : ''}. Bandachi Enterprises`, 'Message copied. Paste it into WhatsApp or an email.'); };
  U.$('.nc', sh.el).onclick = async () => { if (!(await U.dialog({ title: 'Make a new link?', text: 'The old link stops working. Send the client the new one.', ok: 'New link' }))) return; t.tcode = Y.code(); B.save(); sh.close(); B.trackSheet(t, again); };
};
// the same card the client's page draws
const trackCard = v => { const i = Math.max(0, LIVE.indexOf(v.status)); return `<div class="trk-head"><b>${E(v.no)}</b><span>${E(v.from)} to ${E(v.to)}</span></div>
  <div class="trk-steps">${['Booked', 'Loading', 'On the road', 'Delivered', 'Signed for'].map((s, k) => `<div class="${k < i ? 'done' : k === i ? 'now' : ''}"><i></i><span>${s}</span></div>`).join('')}</div>
  <p class="trk-where">${v.where ? `Last seen: <b>${E(v.where)}</b>${v.whereAt ? ` · ${E(new Date(v.whereAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}` : ''}` : v.status === 'In transit' ? 'On the road.' : ''}</p>`; };
B.trackCard = trackCard;

B.views.tracking = root => {
  const again = () => B.views.tracking(root), list = B.D.trips.filter(t => ['Loading', 'In transit', 'Delivered'].includes(t.status)).sort((a, b) => (a.depart || '').localeCompare(b.depart || ''));
  const s = B.D.settings, home = /^https:\/\//.test(s.trackUrl || '');
  root.innerHTML = U.band({ title: 'Client tracking', sub: 'Send each client a private link to follow their load, and keep the location fresh so they never need to phone.',
    figs: [{ l: 'Loads on the move', v: String(list.length) }, { l: 'With a link', v: String(list.filter(t => t.tcode).length) }, { l: 'Location older than 12 h', v: String(list.filter(t => t.status === 'In transit' && (!t.whereAt || Date.now() - new Date(t.whereAt) > 432e5)).length), hot: list.some(t => t.status === 'In transit' && (!t.whereAt || Date.now() - new Date(t.whereAt) > 432e5)) }, { l: 'Tracking page', v: home ? 'Live' : 'Not online yet' }] }) + `
  <div class="content">${!home ? `<div class="card note-card"><b>The tracking page is ready but needs a home online</b><p class="muted">Clients open it in any browser, so it has to sit on a public web address. Until then, the update message works by WhatsApp.</p>${B.isAdmin() ? `<button class="btn ghost hm">${B.ic('globe')}Add its web address</button>` : ''}</div>` : ''}
  <div class="trk-grid">${list.map(t => `<button class="card trk-tile" data-id="${E(t.id)}">${trackCard(Y.publicView(t))}<span class="muted">${E(B.name('clients', t.client))}${t.tcode ? ' · link made' : ''}</span></button>`).join('') || '<div class="card"><p class="muted">No loads on the move.</p></div>'}</div></div>`;
  U.$$('.trk-tile', root).forEach(b => (b.onclick = () => B.trackSheet(B.get('trips', b.dataset.id), again)));
  U.$('.hm', root)?.addEventListener('click', async () => {
    const v = await U.dialog({ title: 'Tracking page address', ok: 'Save', html: `<div class="form"><div class="f wide"><label for="tu">Web address of the tracking page</label><input id="tu" value="${E(s.trackUrl || '')}" placeholder="https://…/track.html"><span class="hint">Must start with https://</span></div></div>` });
    if (!v) return; const u = v.tu.trim(); if (u && !/^https:\/\/[^\s<>"']+$/.test(u)) return U.toast('That address must start with https://'); s.trackUrl = u; B.save(); B.log('Tracking page address saved'); again();
  });
};

})();