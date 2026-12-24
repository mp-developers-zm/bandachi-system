/* core/sync-supabase */
(()=>{
/* Shared store for the real system: Bandachi's own Supabase project (set up with the private
   database file). The server checks every change against the person's role (Row Level Security),
   and compares versions so two people's offline changes are joined, not overwritten.
   Each device signs in to the server on its own; the admin links it to a person, and their PIN unlocks it. */
const CFG = 'bandachi-server', AUTH = 'bandachi-auth';
const ls = { get: k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const SB = (B.supa = {});
// the address and public key can be built in (window.B_SERVER) or entered by the admin on this device
SB.config = () => { const c = window.B_SERVER || ls.get(CFG); return c && /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(c.url || '') && c.key ? c : null; };
SB.setConfig = c => ls.set(CFG, c);
SB.session = () => ls.get(AUTH);
SB.signOut = () => ls.set(AUTH, null);

const call = async (path, body, token, method = 'POST') => {
  const c = SB.config(); if (!c) throw new Error('No server set up');
  const r = await fetch(c.url + path, { method, headers: { apikey: c.key, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const text = await r.text(), json = text ? (() => { try { return JSON.parse(text); } catch { return null; } })() : null;
  if (!r.ok) throw Object.assign(new Error(json?.msg || json?.message || json?.error_description || `Server said ${r.status}`), { status: r.status });
  return json;
};
const store = j => { const s = { access: j.access_token, refresh: j.refresh_token, until: Date.now() + (j.expires_in || 3600) * 1000 - 60e3, email: j.user?.email || SB.session()?.email || '' }; ls.set(AUTH, s); return s; };
// step 1: email a one-time code. The person's sign-in is made the first time; the admin then links it to their name
SB.sendCode = email => call('/auth/v1/otp', { email: String(email).trim().toLowerCase(), create_user: true });
// step 2: the code from the email, or the sign-in link from it pasted in (some email designs send a link, not a code)
SB.verify = async (email, input) => {
  const v = String(input || '').trim(), em = String(email).trim().toLowerCase();
  const hash = v.match(/[#&?]access_token=([^&]+)/), ref = v.match(/[#&]refresh_token=([^&]+)/);
  if (hash && ref) { const s = { access: decodeURIComponent(hash[1]), refresh: decodeURIComponent(ref[1]), until: Date.now() + 50 * 60e3, email: em }; ls.set(AUTH, s); return s; }
  const th = v.match(/[?&](?:token|token_hash)=([A-Za-z0-9_-]{10,})/), ty = v.match(/[?&]type=(magiclink|signup|email|invite)/);
  if (th) return store(await call('/auth/v1/verify', { type: ty && ty[1] !== 'signup' ? (ty[1] === 'invite' ? 'invite' : 'magiclink') : 'signup', token_hash: th[1] }));
  return store(await call('/auth/v1/verify', { type: 'email', email: em, token: v.replace(/\D/g, '') }));
};
// sign this device in to the server on its own (anonymous sign-in): no email or code. The server shares
// nothing with it until the admin links it to a person, so this is safe to do on every device.
let autoP = null;
SB.auto = () => {
  if (SB.session()) return Promise.resolve(SB.session());
  if (!SB.config() || navigator.onLine === false) return Promise.resolve(null);
  return (autoP ||= call('/auth/v1/signup', { data: { app: 'bandachi' } }).then(store).catch(() => null).finally(() => { autoP = null; }));
};
// who this sign-in is in Bandachi, and the admin's setup and linking (all checked by the server)
const LINK = 'bandachi-linked';
SB.rpc = async (fn, body = {}) => { try { return await call('/rest/v1/rpc/' + fn, body, await token()); } catch (e) { if (e.name === 'TypeError') e.code = 'unavailable'; throw e; } };
SB.whoami = async () => {
  const w = await SB.rpc('bandachi_whoami'), was = ls.get(LINK)?.app_user || '';
  ls.set(LINK, w?.linked ? { app_user: w.app_user, admin: !!w.admin } : null);
  // the device was linked (or unlinked) while the sign-in screen shows names or the setup screen: show the right one
  if ((w?.linked ? w.app_user : '') !== was && !B.session && document.querySelector('.gate .su-entry, .gate .people') && !document.querySelector('.gate .pad-keys, .gate .su-form')) setTimeout(() => B.gate(), 0);
  return w;
};
SB.linked = () => ls.get(LINK);
// a device stays linked: once it is linked, it keeps a private device key (only its hash is on the server).
// If the device ever loses its sign-in, it signs in again on its own and the key puts it back with the
// same person, so the admin does not link it again. The admin can still unlink it on the Staff page.
const DKEY = 'bandachi-device-key', DSAVED = 'bandachi-device-saved';
const deviceKey = () => { let k = ls.get(DKEY); if (!k) { k = Array.from(B.crypto.rand(32), x => x.toString(16).padStart(2, '0')).join(''); ls.set(DKEY, k); } return k; };
const whoBase = SB.whoami;
SB.whoami = async () => {
  let w = await whoBase();
  if (!w?.linked && ls.get(DSAVED) && ls.get(DKEY)) {
    try { if ((await SB.rpc('bandachi_device_restore', { p_key: ls.get(DKEY) })) === 'ok') { w = await whoBase(); B.log?.('This device was linked again on its own'); } } catch {}
  }
  if (w?.linked && ls.get(DSAVED) !== w.app_user) {
    try { if ((await SB.rpc('bandachi_device_save', { p_key: deviceKey() })) === 'ok') ls.set(DSAVED, w.app_user); } catch {}
  }
  return w;
};
// one PIN per person, checked by the server: any device signs in as anyone with the right PIN
SB.loginPeople = () => SB.rpc('bandachi_login_people');
SB.login = (user, key) => SB.rpc('bandachi_login', { p_user: user, p_key: key });
SB.setLogin = key => SB.rpc('bandachi_set_login', { p_key: key });
// PIN resets: a person asks, the admin approves (or resets straight away), the person sets a new PIN within a day
SB.pinAsk = user => SB.rpc('bandachi_pin_ask', { p_user: user });
SB.pinReset = user => SB.rpc('bandachi_pin_reset', { p_user: user });
SB.pinReject = user => SB.rpc('bandachi_pin_reject', { p_user: user });
SB.pinResets = () => SB.rpc('bandachi_pin_resets');
SB.pinSetReset = (user, key) => SB.rpc('bandachi_pin_set_reset', { p_user: user, p_key: key });
SB.claimAdmin = (code, appUser) => SB.rpc('bandachi_claim_admin', { p_code: String(code).trim(), p_app_user: appUser });
SB.link = (appUser, email) => SB.rpc('bandachi_link', { p_app_user: appUser, p_email: String(email).trim().toLowerCase() });
SB.unlink = appUser => SB.rpc('bandachi_unlink', { p_app_user: appUser });
SB.links = () => SB.rpc('bandachi_links');
// new staff ask for an account from the sign-in page; the admin links or turns them down
SB.signup = (name, phone, job, kind) => SB.rpc('bandachi_signup', { p_name: name, p_phone: phone || '', p_job: job || '', p_kind: kind === 'existing' ? 'existing' : 'new' });
SB.signupStatus = () => SB.rpc('bandachi_signup_status');
SB.signups = () => SB.rpc('bandachi_signups');
SB.decide = (id, appUser, ok) => SB.rpc('bandachi_signup_decide', { p_id: id, p_app_user: appUser || null, p_ok: !!ok });
const _out = SB.signOut; SB.signOut = () => { _out(); ls.set(LINK, null); };
// attached files go to the private file store on the server (not inside the records), for linked people only
const BUCKET = 'bandachi-files';
SB.canFiles = () => !!(SB.config() && SB.session() && SB.linked() && navigator.onLine !== false);
SB.upload = async file => {
  const c = SB.config(), ext = (String(file.name).match(/\.([A-Za-z0-9]{1,5})$/)?.[1] || 'bin').toLowerCase();
  const path = `${new Date().toISOString().slice(0, 7)}/${B.uid()}${B.uid()}.${ext}`;
  const r = await fetch(`${c.url}/storage/v1/object/${BUCKET}/${path}`, { method: 'POST', headers: { apikey: c.key, Authorization: 'Bearer ' + await token(), 'Content-Type': file.type || 'application/octet-stream', 'x-upsert': 'false' }, body: file });
  if (!r.ok) throw new Error(r.status === 413 ? 'That file is too big for the server.' : 'Could not upload the file. Check the internet and try again.');
  return path;
};
SB.download = async path => {
  if (!/^[0-9]{4}-[0-9]{2}\/[A-Za-z0-9]{8,80}\.[a-z0-9]{1,5}$/.test(path)) throw new Error('Bad file');
  const c = SB.config(), r = await fetch(`${c.url}/storage/v1/object/authenticated/${BUCKET}/${path}`, { headers: { apikey: c.key, Authorization: 'Bearer ' + await token() } });
  if (!r.ok) throw new Error('Could not get the file. Check the internet.');
  return r.blob();
};
const token = async () => {
  let s = SB.session(); if (!s) throw Object.assign(new Error('This device is not signed in to the server'), { code: 'auth' });
  if (Date.now() > s.until) {
    try { s = store(await call('/auth/v1/token?grant_type=refresh_token', { refresh_token: s.refresh })); }
    catch (e) { if (e.status === 400 || e.status === 401) { SB.signOut(); throw Object.assign(new Error('Sign this device in to the server again'), { code: 'auth' }); } throw Object.assign(e, { code: 'unavailable' }); }
  }
  return s.access;
};

B.syncSupabase = async () => {
  if (!SB.config() || !SB.session()) return null;
  // share work only once the server knows who this is; with no internet, go by the last answer
  try { const w = await SB.whoami(); if (!w?.linked) return null; } catch (e) { if (e.code === 'auth' || !SB.linked()) return null; }
  const rpc = SB.rpc;
  return {
    id: 'supabase:' + SB.config().url, label: 'Bandachi server', poll: true,
    async pull(cursor) {
      const rows = (await rpc('bandachi_sync_pull', { since: cursor || '' })) || [];
      const recs = rows.map(r => ({ k: r.k, ver: r.ver, data: r.deleted ? null : JSON.stringify(r.data), deleted: !!r.deleted, by: r.by || '', at: r.at || '' }));
      return { recs, cursor: recs.reduce((m, r) => (r.ver > m ? r.ver : m), cursor || '') };
    },
    async push(list) {
      const res = (await rpc('bandachi_sync_push', { changes: list.map(e => ({ k: e.k, base_ver: e.baseVer || '', data: e.rec == null ? null : JSON.parse(e.rec), deleted: e.rec == null, device: B.sync.device, edited_at: e.at })) })) || [];
      return res.map(r => r.conflict ? { k: r.k, conflict: { k: r.k, ver: r.conflict.ver, data: r.conflict.deleted ? null : JSON.stringify(r.conflict.data), deleted: !!r.conflict.deleted, by: r.conflict.by || '', at: r.conflict.at || '' } } : r.ok ? { k: r.k, ok: true, ver: r.ver } : { k: r.k, error: r.error || 'Not saved', fatal: r.error === 'not allowed' });
    }
  };
};

})();