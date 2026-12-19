/* app/sync-ui */
(()=>{
/* What people see of the offline sync: the status pill in the top bar, the sync sheet (what is waiting,
   changes to check), offline and back-online notes, and fresh data showing up without losing your place. */
const U = B.ui, E = B.esc, S = B.sync;
const SU = (B.syncUI = {});
const ago = iso => { if (!iso) return 'not yet'; const s = Math.round((Date.now() - new Date(iso)) / 1000); return s < 50 ? 'just now' : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : B.d(iso.slice(0, 10)); };
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

const LOOK = {
  local: ['cloudOff', 'On this device', 'Saved on this device. The shared online system is not connected here yet.'],
  offline: ['cloudOff', 'Offline', 'No internet. Keep working: everything is saved on this device and goes up when the connection is back.'],
  syncing: ['sync', 'Syncing', 'Sending your changes and fetching everyone else\'s.'],
  online: ['cloud', 'Online', 'Up to date with everyone.'],
  error: ['cloudOff', 'Sync paused', 'Saved on this device. Sending is paused; open this to see why.']
};
SU.pill = () => `<button class="rnd sync-pill" data-s="local" aria-label="Online status">${B.ic('cloudOff')}<span class="sl">On this device</span><b class="badge" hidden></b></button>`;
const draw = () => {
  const p = U.$('.sync-pill'); if (!p) return;
  const st = S.state, [ic, txt, tip] = LOOK[st] || LOOK.local, n = S.pending, c = S.conflicts.length;
  p.dataset.s = st;
  p.innerHTML = `${B.ic(ic)}<span class="sl">${E(txt)}${st !== 'local' && st !== 'online' && n ? ` · ${n}` : ''}</span><b class="badge" ${c ? '' : 'hidden'}>${c || ''}</b>`;
  p.title = tip + (st !== 'local' && n ? ` ${plural(n, 'change')} waiting to send.` : '') + (c ? ` ${plural(c, 'change')} to check.` : '');
  p.setAttribute('aria-label', `${txt}. ${p.title}`);
  const sh = U.$('.sync-sheet'); if (sh) body(sh);
};
S.on('state', draw);
SU.draw = draw;

const show = v => { if (v === undefined) return 'empty'; const s = typeof v === 'string' ? v : JSON.stringify(v); return s.length > 70 ? s.slice(0, 68) + '…' : s; };
const field = p => (p || '').replace(/\[[^\]]+\]/g, '').split('.').filter(Boolean).map(w => w.replace(/([A-Z])/g, ' $1').toLowerCase()).join(' › ') || 'whole record';
const body = el => {
  const st = S.state, [, txt, tip] = LOOK[st] || LOOK.local, parts = S.byPart(), held = S.held();
  const where = S.backend ? S.backend.label : 'Not connected';
  el.innerHTML = `<div class="sync-head" data-s="${st}"><span class="si">${B.ic(LOOK[st]?.[0] || 'cloud')}</span><div><b>${E(txt)}</b><p class="muted">${E(tip)}</p></div></div>
  <div class="sync-facts"><div><span class="lab">Waiting to send</span><b class="num">${S.backend ? S.pending : '—'}</b></div><div><span class="lab">Last synced</span><b>${E(S.backend ? ago(S.lastSync) : 'not connected')}</b></div><div><span class="lab">Shared with</span><b>${E(where)}</b></div></div>
  ${S.backend && S.pending ? `<p class="muted sync-parts">${Object.entries(parts).map(([c, n]) => `${E(S.what(c))} ${n}`).join(' · ')}</p>` : ''}
  ${held.length ? `<div class="sync-held"><b>${plural(held.length, 'change')} could not be sent</b><p class="muted">${E([...new Set(held.map(h => h.err))].join(' · '))}</p><button class="btn sm ghost rh">${B.ic('sync')}Try again</button></div>` : ''}
  ${S.error ? `<p class="sync-err">${E(S.error)}</p>` : ''}
  <div class="sync-btns">${S.backend ? `<button class="btn dark sn" ${S.online() ? '' : 'disabled'}>${B.ic('sync')}Sync now</button>` : ''}${B.isAdmin() && !S.backend ? `<a class="btn dark" href="#settings/sync">${B.ic('gear')}Set up the shared system</a>` : ''}</div>
  <h3 style="margin-top:22px">Changes to check ${S.conflicts.length ? `<span class="pill warn">${S.conflicts.length}</span>` : ''}</h3>
  ${S.conflicts.length ? `<p class="muted">Two people changed the same thing while one of them was offline. The newer change was kept. Nothing was lost: you can switch to the other one.</p><div class="list">${S.conflicts.map(x => `<div class="li cf" data-id="${x.id}"><span class="ic">${B.ic(x.kind === 'renumbered' ? 'quote' : 'sync')}</span><span class="t"><b>${E(x.title)}</b><span>${x.kind === 'renumbered' ? `Made offline as ${E(show(x.mine))}; ${E(show(x.theirs))} is its new number because the old one was already used.` : x.kind === 'restored' ? 'It was deleted here but someone else changed it, so it was kept.' : x.kind === 'kept' ? 'Someone else deleted it, but it was changed here, so it was kept.' : `${E(field(x.path))}: kept “${E(show(x.kept === 'mine' ? x.mine : x.theirs))}”, the other was “${E(show(x.kept === 'mine' ? x.theirs : x.mine))}”`}</span></span>${x.kind === 'field' ? `<button class="btn sm ghost uo">Use the other</button>` : ''}<button class="btn sm ghost ok" aria-label="Fine, remove from list">${B.ic('check')}</button></div>`).join('')}</div><button class="btn sm ghost ca" style="margin-top:10px">Clear the list</button>` : '<p class="muted">Nothing to check.</p>'}
  <p class="sample" style="margin-top:18px">How it works: everything you do is saved on this device the moment you do it, even with no Wi-Fi or data. When the internet is back, your work goes up to the shared system and other people's work comes down, chat included.</p>`;
  U.$('.sn', el)?.addEventListener('click', () => { S.flush(); U.toast('Syncing'); });
  U.$('.rh', el)?.addEventListener('click', () => S.retryHeld());
  U.$('.ca', el)?.addEventListener('click', () => S.dismiss());
  U.$$('.cf', el).forEach(row => { U.$('.uo', row)?.addEventListener('click', () => { if (S.useOther(row.dataset.id)) { U.toast('Switched to the other version'); SU.refresh(true); } else U.toast('That record has changed since. Open it to fix it by hand.'); }); U.$('.ok', row).onclick = () => S.dismiss(row.dataset.id); });
};
SU.open = () => { const sh = U.sheet({ title: 'Online sync', body: '<div class="sync-sheet"></div>' }); body(U.$('.sync-sheet', sh.el)); };
document.addEventListener('click', e => { if (e.target.closest?.('.sync-pill')) SU.open(); });

// notes when the connection drops or comes back
let wasOff = navigator.onLine === false;
S.on('net', on => {
  if (!B.me()) return;
  if (!on) { wasOff = true; U.toast('You are offline. Keep working: everything saves on this device.'); }
  else if (wasOff) { wasOff = false; U.toast(S.pending ? `Back online. Sending ${plural(S.pending, 'change')}.` : 'Back online.'); }
});
S.on('conflict', n => B.me() && U.toast(`${plural(n, 'change')} overlapped with someone else's. Tap the sync button to check.`));

// fresh data from others: redraw the page in place, without jumping to the top or losing what you type
let pendingRefresh = false, refreshT = null;
SU.refresh = force => {
  if (!B.me()) return;
  const root = document.getElementById('view'); if (!root) return;
  const busy = document.querySelector('.sheet-wrap,.dlg-wrap,.menu-pop,.pal-wrap'), ae = document.activeElement, typing = ae && root.contains(ae) && /INPUT|TEXTAREA|SELECT/.test(ae.tagName);
  const chatBox = ae?.closest?.('.chat .send') ? ae : null;
  if (!force && (busy || (typing && !chatBox))) { pendingRefresh = true; return; }
  pendingRefresh = false;
  const cur = B.cur || {}, y = scrollY, keep = chatBox ? { v: chatBox.value, s: chatBox.selectionStart } : null;
  try { const v = B.views[cur.name]; if (v && cur.name !== 'settings' && B.allowed(cur.name)) v(root, cur.arg); } catch (e) { console.error(e); }
  if (keep) { const ta = U.$('.chat .send textarea', root); if (ta) { ta.value = keep.v; ta.focus({ preventScroll: true }); try { ta.setSelectionRange(keep.s, keep.s); } catch {} } }
  scrollTo({ top: y });
  B.badges?.();
};
S.on('data', () => {
  if (!B.me()) return;
  const me = B.me(); if (!me.active) return B.signOut();
  clearTimeout(refreshT); refreshT = setTimeout(() => SU.refresh(), 350);
});
setInterval(() => { if (pendingRefresh) SU.refresh(); }, 1500);
// a message that just went up turns its clock into a tick
S.on('pushed', keys => { if (B.cur?.name === 'chat' && keys.some(k => k.startsWith('messages~'))) SU.refresh(); });

// connect to the shared system: Bandachi's own server when this device is signed in to it, otherwise the private page's store
SU.connect = async () => {
  let be = null;
  try { be = await B.syncSupabase(); } catch (e) { console.warn(e); }
  if (!be) try { be = await B.syncArtifact(); } catch (e) { console.warn(e); }
  if (be) await S.useBackend(be);
  draw();
};
setInterval(draw, 30000);

})();