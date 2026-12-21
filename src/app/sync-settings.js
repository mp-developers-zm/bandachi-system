/* app/sync-settings */
(()=>{
/* Settings › Online sync: where this device shares its work, and connecting it to Bandachi's own server */
const U = B.ui, E = B.esc, S = B.sync, SB = B.supa, SU = B.syncUI;
let step = 'email', email = '', lastSend = 0, tries = 0; // one code a minute, five tries per code (the server has its own limits too)

SU.settings = () => {
  const cfg = SB.config(), ses = SB.session(), built = !!window.B_SERVER, inPage = !!window.claude?.use, preview = inPage && !/^file:/.test(location.protocol);
  const now = S.backend ? `<p><b>This device shares its work with: ${E(S.backend.label)}.</b> ${S.backend.id === 'artifact' ? 'That is this private page\'s own store, so it syncs between the devices where you open this page with your Claude account. It is for trying the system out.' : 'Everyone at Bandachi shares this server. The server checks each person\'s role before it saves or shows anything.'}</p>`
    : `<p><b>This device is not sharing its work yet.</b> Everything still saves on this device, with or without internet.</p>`;
  return `<div class="sync-set">${now}
  <p class="muted">${S.backend ? `${S.pending} changes waiting to send · last synced ${E(S.lastSync ? new Date(S.lastSync).toLocaleString('en-GB') : 'not yet')}` : ''}</p>
  <h3 style="margin-top:22px">Bandachi server</h3>
  <p class="muted">For the real system: Bandachi's own Supabase project, set up with the private database file. ${inPage ? 'Once it is ready and this device is signed in, it is used instead of the page store.' : ''}</p>
  ${preview ? `<div class="note warn" style="margin:12px 0">This online preview can't reach the database, because the preview blocks other websites. Open the system file <b>bandachi-system.html</b> on the computer to connect to the database. Everything you do there is saved in the database and shared with everyone you link.</div>` : ''}
  ${built ? `<p>Database: <b>Bandachi database</b> (built in, its own part of the Supabase project)</p>` : `<div class="form"><div class="f wide"><label for="sv-url">Server address</label><input id="sv-url" placeholder="https://your-project.supabase.co" value="${E(cfg?.url || '')}" autocomplete="off" spellcheck="false"></div>
    <div class="f wide"><label for="sv-key">Public key (anon)</label><input id="sv-key" placeholder="eyJ…" value="${E(cfg?.key || '')}" autocomplete="off" spellcheck="false"><span class="hint">From the project's API settings. Never paste the secret service key here.</span></div></div>
    <button class="btn ghost sv-save" style="margin-top:10px">Save server details</button>`}
  ${cfg ? (ses ? `<div class="sync-held" style="margin-top:16px"><b>This device is connected to the Bandachi server${ses.email ? ' as ' + E(ses.email) : ''}</b><p class="muted">Each person still unlocks the system with their own PIN.</p><div class="sv-who" aria-live="polite"><span class="muted">Checking who this sign-in is in Bandachi…</span></div><button class="btn sm ghost sv-out" style="margin-top:10px">Disconnect this device</button></div>`
    : `<div class="sync-held" style="margin-top:16px"><b>Connecting this device to the server…</b><p class="muted">This happens by itself whenever the device is online. No email or code is needed.</p><button class="btn sm dark sv-auto" style="margin-top:8px">Connect now</button></div>`) : ''}
  </div>`;
};

SU.bindSettings = (root, again) => {
  U.$('.sv-save', root)?.addEventListener('click', () => {
    const url = U.$('#sv-url', root).value.trim().replace(/\/+$/, ''), key = U.$('#sv-key', root).value.trim();
    if (!url && !key) { SB.setConfig(null); SB.signOut(); U.toast('Server details removed'); return again(); }
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)) return U.shake(U.$('#sv-url', root));
    if (!/^[A-Za-z0-9_\-.]{20,}$/.test(key) || /service_role|sb_secret_/.test(atobSafe(key) + key)) { U.toast('That is not the public key'); return U.shake(U.$('#sv-key', root)); }
    SB.setConfig({ url, key }); B.log('Server details saved'); U.toast('Saved'); again();
  });
  U.$('.sv-out', root)?.addEventListener('click', async () => { if (!(await U.dialog({ title: 'Disconnect this device?', text: 'Work stays on this device but stops syncing until it is connected again.', ok: 'Disconnect', danger: true }))) return; SB.signOut(); location.reload(); });
  U.$('.sv-send', root)?.addEventListener('click', async e => {
    email = U.$('#sv-mail', root).value.trim(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return U.shake(U.$('#sv-mail', root));
    const wait = Math.ceil((lastSend + 60e3 - Date.now()) / 1000); if (wait > 0) return U.toast(`Wait ${wait} seconds before asking for another code.`);
    e.target.disabled = true;
    try { await SB.sendCode(email); lastSend = Date.now(); tries = 0; step = 'code'; again(); U.toast('Code sent. Check the email.'); }
    catch (err) { e.target.disabled = false; U.toast(navigator.onLine === false ? 'Connect to the internet first.' : 'Could not send a code. Check the email is one the admin added.'); }
  });
  U.$('.sv-back', root)?.addEventListener('click', () => { step = 'email'; again(); });
  U.$('.sv-auto', root)?.addEventListener('click', async e => { e.target.disabled = true; const s = await SB.auto(); if (!s) { e.target.disabled = false; return U.toast(navigator.onLine === false ? 'Connect to the internet first.' : 'Could not reach the server. Try again.'); } await SU.connect(); again(); });
  U.$('.sv-ver', root)?.addEventListener('click', async e => {
    const code = U.$('#sv-code', root).value.trim(); if (!/token|^\D*\d{6,10}\D*$/.test(code)) return U.shake(U.$('#sv-code', root));
    if (++tries > 5) { step = 'email'; again(); return U.toast('Too many tries. Ask for a new code.'); }
    e.target.disabled = true;
    try { await SB.verify(email, code); step = 'email'; B.log('Device connected to the server'); U.success('Device connected', 'This device now shares its work with the Bandachi server.'); await SU.connect(); again(); }
    catch { e.target.disabled = false; U.shake(U.$('#sv-code', root)); U.toast('That code did not work. Check it, or send a new one.'); }
  });
};
// who this sign-in is: set up the admin with the one-time code, or ask the admin to link the email
const who = async (root, again) => {
  const box = U.$('.sv-who', root); if (!box) return;
  let w; try { w = await SB.whoami(); } catch (e) { box.innerHTML = `<span class="muted">${e.code === 'auth' ? 'Sign this device in again.' : 'No internet just now. Work keeps saving here and is sent when the internet is back.'}</span>`; return; }
  if (w?.linked) {
    box.innerHTML = `<p><b>Linked as ${E(B.name('users', w.app_user) || w.app_user)}${w.admin ? ' (admin)' : ''}.</b> ${S.backend?.id?.startsWith('supabase') ? 'Work is shared through the database.' : ''}</p>${w.admin ? `<h4 class="fsec" style="margin:16px 0 8px">Linked devices</h4><p class="muted" style="margin-top:0">New staff tap Create an account on the sign-in page. You link them to their staff record on the Staff page.</p>
      <a class="btn dark sm" href="#people" style="margin-top:4px">Open Staff</a><div class="ln-list" style="margin-top:12px"></div>` : ''}`;
    if (!S.backend?.id?.startsWith('supabase')) SU.connect();
    if (w.admin) {
      const list = async () => { try { const rows = (await SB.links()) || []; U.$('.ln-list', box).innerHTML = rows.length ? `<div class="list">${rows.map(r => `<div class="li"><span class="t"><b>${E(B.name('users', r.app_user) || r.app_user)}</b><span>${E(r.email || 'Phone, no email')}${r.is_admin ? ' · admin' : ''}</span></span>${r.is_admin ? '' : `<button class="btn sm ghost ln-x" data-u="${E(r.app_user)}">Unlink</button>`}</div>`).join('')}</div>` : ''; } catch {} };
      list();
      const lg = U.$('.ln-go', box); if (lg) lg.onclick = async e => { const u = U.$('#ln-user', box).value, m = U.$('#ln-mail', box).value.trim(); if (!u || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m)) return U.shake(U.$('#ln-mail', box)); e.target.disabled = true; try { const r = await SB.link(u, m); if (r === 'ok') { B.log(`Linked ${B.name('users', u)} to their sign-in`); U.toast(`${B.name('users', u)} is linked`); U.$('#ln-mail', box).value = ''; list(); } else U.toast(r); } catch { U.toast('Could not link. Check the internet.'); } e.target.disabled = false; };
      box.addEventListener('click', async e => { const b = e.target.closest('.ln-x'); if (!b) return; if (!(await U.dialog({ title: 'Unlink this person?', text: 'Their device stops getting new work from the database until you link them again.', ok: 'Unlink', danger: true }))) return; try { await SB.unlink(b.dataset.u); B.log(`Unlinked ${B.name('users', b.dataset.u)}`); list(); } catch { U.toast('Could not unlink. Check the internet.'); } });
    }
    return;
  }
  if (!w?.has_admin) {
    box.innerHTML = `<p><b>Set up the admin.</b> Type the one-time setup code you were given. This sign-in then becomes the admin of the database, as ${E(B.name('users', B.session) || 'you')}.</p><div class="form"><div class="f wide"><label for="sv-setup">One-time setup code</label><input id="sv-setup" autocomplete="off" spellcheck="false"></div></div><button class="btn dark sm sv-claim" style="margin-top:8px">Make me the admin</button>`;
    U.$('.sv-claim', box).onclick = async e => { const c = U.$('#sv-setup', box).value.trim(); if (c.length < 12) return U.shake(U.$('#sv-setup', box)); e.target.disabled = true; try { const r = await SB.claimAdmin(c, B.session || 'u_admin'); if (r === 'ok') { B.log('Admin set up on the database'); await SU.connect(); again(); U.success('You are the admin', 'This device now shares its work with the database.'); } else { U.toast(r); e.target.disabled = false; } } catch { U.toast('Could not reach the database. Check the internet.'); e.target.disabled = false; } };
  } else box.innerHTML = `<p><b>Waiting for the admin.</b> This device is not linked to anyone yet. Sign out, tap Create an account on the sign-in page, and the admin links you on the Staff page. Until then, work stays on this device.</p><button class="btn sm ghost sv-re">Check again</button>`;
  U.$('.sv-re', box)?.addEventListener('click', () => who(root, again));
};
const _bind = SU.bindSettings; SU.bindSettings = (root, again) => { _bind(root, again); who(root, again); };
// a key's middle part says what kind of key it is; refuse a secret one
const atobSafe = k => { try { return atob(k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')); } catch { return ''; } };

})();