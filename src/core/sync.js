/* core/sync */
(()=>{
/* Offline first. Every change is saved on this device at once (IndexedDB, which holds far more than
   browser storage), and put in a queue. When there is a connection, the queue goes up to the shared
   online system and other people's changes come down. Nothing waits for the internet. */
const S = (B.sync = { state: 'local', pending: 0, conflicts: [], backend: null, lastSync: '', ready: false });
const ON = {};
S.on = (ev, fn) => (ON[ev] = ON[ev] || []).push(fn);
const emit = (ev, x) => (ON[ev] || []).forEach(f => { try { f(x); } catch (e) { console.error(e); } });

// small IndexedDB store with a fallback to browser storage, then memory
const IDB = (() => {
  let p = null;
  const open = () => p || (p = new Promise((res, rej) => {
    try { const r = indexedDB.open('bandachi-system', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('blocked')); } catch (e) { rej(e); }
  }));
  const run = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction('kv', mode), out = fn(t.objectStore('kv')); t.oncomplete = () => res(out?.result); t.onerror = t.onabort = () => rej(t.error); }); };
  return { get: k => run('readonly', s => s.get(k)), put: o => run('readwrite', s => { Object.entries(o).forEach(([k, v]) => s.put(v, k)); }), clear: () => run('readwrite', s => s.clear()) };
})();
const LS = { get: k => { try { const s = localStorage.getItem(k); return s ? JSON.parse(s) : null; } catch { return null; } }, put: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } } };

S.device = (() => { let d = ''; try { d = localStorage.getItem('bandachi-device') || ''; if (!d) { d = 'd' + B.uid(); localStorage.setItem('bandachi-device', d); } } catch { d = 'd' + B.uid(); } return d; })();

// what stays on each device and is never shared: PINs and sign-in tries (each device keeps its own)
const LOCAL = { users: ['pinHash', 'fails', 'lockUntil', 'lastIn'], settings: ['pinHash'] };
const APPEND = new Set(['activity']); // a log: trimming it here never deletes it for everyone
const NUMBERED = { quotes: 'quote', invoices: 'invoice', payments: 'receipt', trips: 'trip', pos: 'po', letters: 'letter', waybills: 'dn', runs: 'run', hires: 'hire', rfqs: 'rfq', claims: 'claim', journals: 'jnl', cnotes: 'cn', dnotes: 'dbn' };
const clean = (c, r) => { const L = LOCAL[c]; if (!L || !r) return r; const o = { ...r }; L.forEach(k => delete o[k]); return o; };
const keysOf = d => { const m = new Map(); for (const c of B.COLLS) for (const r of d[c] || []) if (r && r.id != null) m.set(c + '~' + r.id, [c, r]); m.set('settings~main', ['settings', d.settings]); m.set('counters~main', ['counters', d.counters]); return m; };
const split = k => { const i = k.indexOf('~'); return [k.slice(0, i), k.slice(i + 1)]; };

let shadow = new Map(); // key -> the record as last saved here, as text
let meta = { outbox: {}, vers: {}, cursor: '', backend: '', conflicts: [], lastSync: '' };
let useIdb = true, seeding = false, pulled = false, busy = false, persistT = null, againT = null, waiting = new Map();
const outbox = () => meta.outbox;
const count = () => (S.pending = Object.keys(meta.outbox).length);

// load what this device saved last time (or the old browser-storage copy from before this update)
S.boot = async () => {
  let state = null, m = null;
  try { [state, m] = await Promise.race([Promise.all([IDB.get('state'), IDB.get('meta')]), new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), 4000))]); } catch { useIdb = false; }
  if (!state) { state = LS.get(B.KEY); if (!useIdb) m = LS.get(B.KEY + '-sync'); }
  if (m) meta = Object.assign(meta, m);
  // a newer version keeps more kinds of record: fetch everything once, so records skipped by the old version arrive
  if (m && meta.colls !== B.COLLS.length) { meta.cursor = ''; meta.cursors = {}; }
  meta.colls = B.COLLS.length;
  S.conflicts = meta.conflicts; S.lastSync = meta.lastSync;
  S.preloaded = state;
  return state;
};
// after B.load: remember every record; data from before syncing existed counts as sample data to share once
S.start = (fresh) => {
  const all = keysOf(B.D);
  if (fresh || (!meta.backend && !Object.keys(meta.vers).length && !Object.keys(meta.outbox).length)) { shadow = new Map(); seeding = true; S.ready = true; S.track(B.D); seeding = false; }
  else { all.forEach(([c, r], k) => shadow.set(k, JSON.stringify(clean(c, r)))); S.ready = true; }
  count(); persist(); setState();
};

const persist = () => { clearTimeout(persistT); persistT = setTimeout(S.persistNow, 250); };
S.persistNow = async () => {
  clearTimeout(persistT);
  meta.conflicts = S.conflicts.slice(0, 60);
  if (useIdb) { try { await IDB.put({ state: B.D, meta }); return true; } catch (e) { console.warn('IndexedDB save failed, using browser storage', e); useIdb = false; } }
  const ok = LS.put(B.KEY, B.D); LS.put(B.KEY + '-sync', meta); return ok;
};

// called on every save: find what changed since last time and queue it
S.track = d => {
  if (!S.ready) return;
  const now = keysOf(d), at = new Date().toISOString(), by = B.session || '';
  for (const [k, [c, r]] of now) {
    const j = JSON.stringify(clean(c, r)), old = shadow.get(k);
    if (old === j) continue;
    shadow.set(k, j); queue(k, c, j, old, at, by);
  }
  for (const k of [...shadow.keys()]) if (!now.has(k)) { const old = shadow.get(k), [c] = split(k); shadow.delete(k); if (!APPEND.has(c)) queue(k, c, null, old, at, by); }
  count(); persist(); setState(); kick();
};
const queue = (k, c, j, old, at, by) => {
  const e = outbox()[k];
  if (e) { e.rec = j; e.at = at; e.by = by; e.seq++; e.seed = false; if (j === null && !e.baseVer && !e.sending) delete outbox()[k]; return; }
  outbox()[k] = { k, c, rec: j, base: old ?? null, baseVer: meta.vers[k] || '', at, by, seq: 1, seed: seeding };
  if (old == null && j != null && NUMBERED[c] && !seeding) { (meta.made = meta.made || {})[k] = 1; const ks = Object.keys(meta.made); if (ks.length > 3000) delete meta.made[ks[0]]; }
};
S.isPending = k => !!meta.outbox[k];
S.isSent = k => !!meta.vers[k] && !meta.outbox[k];

// put one record from the shared system into this device's copy, keeping local-only fields and file data
const setLocal = (c, id, json) => {
  const k = c + '~' + id;
  if (c === 'settings' || c === 'counters') { if (json == null) return; const o = JSON.parse(json); if (c === 'settings') { (LOCAL.settings || []).forEach(f => B.D.settings?.[f] !== undefined && (o[f] = B.D.settings[f])); B.D.settings = Object.assign(B.defaultSettings(), o); } else B.D.counters = Object.assign({}, B.D.counters, o); shadow.set(k, JSON.stringify(clean(c, B.D[c]))); return; }
  const arr = B.D[c] || (B.D[c] = []), i = arr.findIndex(x => String(x.id) === String(id));
  if (json == null) { if (i >= 0) arr.splice(i, 1); shadow.delete(k); return; }
  const o = JSON.parse(json), cur = i >= 0 ? arr[i] : null;
  if (cur) { (LOCAL[c] || []).forEach(f => cur[f] !== undefined && (o[f] = cur[f])); keepFiles(o, cur); }
  if (i >= 0) arr[i] = o;
  else if (c === 'activity' || c === 'messages') { const j = arr.findIndex(x => (x.at || '') < (o.at || '')); c === 'messages' ? arr.push(o) : j < 0 ? arr.push(o) : arr.splice(j, 0, o); }
  else arr.unshift(o);
  shadow.set(k, JSON.stringify(clean(c, o)));
};
// a photo kept as a shared file (ref) still shows from this device's own copy when there is no internet
const keepFiles = (o, cur) => {
  const have = new Map(); const walk = (x, f) => { if (x && typeof x === 'object') { f(x); Object.values(x).forEach(v => walk(v, f)); } };
  walk(cur, x => x.ref && typeof x.data === 'string' && have.set(x.ref, x.data));
  if (have.size) walk(o, x => { if (x.ref && !x.data && have.has(x.ref)) x.data = have.get(x.ref); });
};
// the shared copy of a big photo or PDF is kept as a file; note its ref here too so it is not sent twice
S.attachRef = (k, data, ref) => {
  const [c, id] = split(k), r = B.get(c, id); if (!r) return;
  const walk = x => { if (x && typeof x === 'object') { if (x.data === data) x.ref = ref; Object.values(x).forEach(walk); } };
  walk(r); const j = JSON.stringify(clean(c, r)); shadow.set(k, j);
  const e = outbox()[k]; if (e) { if (e.sendingRec != null) e.sendingRec = j; e.rec = j; }
  persist();
};
B.fileSrc = f => (f?.data ? f.data : f?.ref ? '/_blob/' + encodeURIComponent(f.ref) : '');

const label = (c, r) => { if (!r) return ''; const t = r.no || r.name || r.title || r.reg || r.subject || (r.text && String(r.text).slice(0, 40)) || r.date || r.id; return String(t); };
const NAMES = { quotes: 'Quotation', invoices: 'Invoice', payments: 'Receipt', trips: 'Trip', clients: 'Client', staff: 'Staff', users: 'User', settings: 'Settings', tenders: 'Tender', projects: 'Project', expenses: 'Expense', jobs: 'Task', trucks: 'Truck', products: 'Stock item', enquiries: 'Enquiry', letters: 'Letter', runs: 'Congo run', hires: 'Hired truck', rfqs: 'Price request', inspections: 'Truck check', claims: 'Claim', petty: 'Petty cash', banklines: 'Bank line', incidents: 'Incident', equipment: 'Equipment', jobcosts: 'Job cost' };
S.what = c => NAMES[c] || (c[0].toUpperCase() + c.slice(1));
const note = (e, x, clashes, rec) => {
  clashes.forEach(cl => S.conflicts.unshift({ id: B.uid(), k: e.k, c: e.c, title: `${S.what(e.c)} ${label(e.c, rec)}`.trim(), path: cl.path, kind: cl.kind || 'field', mine: cl.mine, theirs: cl.theirs, kept: cl.kept, by: x.by || '', at: new Date().toISOString() }));
  if (clashes.length) emit('conflict', clashes.length);
};
// someone else changed a record that is also changed here: join the two
const resolve = (e, x) => {
  const [c, id] = split(e.k), parse = s => (s == null ? null : JSON.parse(s));
  const r = B.merge.three(c, parse(e.base), parse(e.rec), x.deleted ? null : parse(x.data), e.at, x.at);
  setLocal(c, id, r.out == null ? null : JSON.stringify(r.out));
  meta.vers[e.k] = x.ver; e.baseVer = x.ver; e.base = x.deleted ? null : x.data; e.seed = false;
  const now = shadow.get(e.k) ?? null;
  if (now === e.base || (now === null && x.deleted)) delete outbox()[e.k]; else e.rec = now;
  note(e, x, r.clashes, r.out);
};
// changes from the shared system
S.apply = (recs, first = false) => {
  if (!recs?.length) return 0;
  S.track(B.D); // catch local edits not saved yet, so incoming data never overwrites them
  let n = 0;
  if (first) dropSamples(recs);
  for (const x of recs) {
    if (!x?.k || (meta.vers[x.k] && x.ver <= meta.vers[x.k])) continue;
    const e = outbox()[x.k];
    if (e?.sending) { waiting.set(x.k, x); continue; }
    const [c, id] = split(x.k);
    if (!B.COLLS.includes(c) && c !== 'settings' && c !== 'counters') continue;
    if (e) resolve(e, x); else { setLocal(c, id, x.deleted ? null : x.data); meta.vers[x.k] = x.ver; }
    n++;
  }
  if (n) { renumber(); count(); persist(); emit('data', n); }
  return n;
};
// on a linked device, keep only what the server has or what is still waiting to go up: sample and practice
// records left on the device from before (with names of people who did not write them) are taken away
const prune = () => {
  if (!S.backend) return 0;
  let n = 0;
  keysOf(B.D).forEach(([c, r], k) => { if (c === 'settings' || c === 'counters' || meta.vers[k] || outbox()[k]) return; setLocal(c, r.id, null); n++; });
  if (n) { count(); persist(); emit('data', n); }
  return n;
};
S.prune = prune;
// each person on this device keeps their own place in the server's history, so switching people never skips
// records one of them could see and the other could not
S.switchTo = (from, to) => {
  meta.cursors = meta.cursors || {};
  if (from) meta.cursors[from] = meta.cursor;
  meta.cursor = meta.cursors[to] || ''; pulled = false; persist();
};
S.resetForUser = () => {
  meta.outbox = {}; meta.vers = {}; meta.cursor = ''; meta.conflicts = []; S.conflicts = meta.conflicts;
  B.COLLS.forEach(c => { if (Array.isArray(B.D[c])) B.D[c] = []; });
  shadow = new Map(); keysOf(B.D).forEach(([c, r], k) => shadow.set(k, JSON.stringify(clean(c, r))));
  pulled = false; count(); persist(); B.save?.(); emit('data', 1);
};
// first time this device meets a shared system that already has data: its untouched sample data steps aside
const dropSamples = recs => {
  const live = recs.filter(x => !x.deleted);
  if (!live.length) return;
  const there = new Set(recs.map(x => x.k));
  for (const e of Object.values(outbox())) {
    if (!e.seed) continue;
    delete outbox()[e.k];
    if (!there.has(e.k)) { const [c, id] = split(e.k); if (c !== 'settings' && c !== 'counters') setLocal(c, id, null); }
  }
};
// two people made, say, quotation 007490 while offline: the one made here gets the next number
const renumber = () => {
  for (const k of Object.keys(meta.made || {})) {
    const [c, id] = split(k), kind = NUMBERED[c], r = B.get(c, id); if (!kind || !r?.no) continue;
    const other = B.D[c].find(o => o.id !== r.id && o.no === r.no); if (!other) continue;
    // the copy that reached the shared system later gives way (one still waiting counts as latest)
    const mine = meta.outbox[k] ? '~' : meta.vers[k] || '~', theirs = meta.outbox[c + '~' + other.id] ? '~' : meta.vers[c + '~' + other.id] || '~';
    if (mine < theirs || (mine === theirs && r.id < other.id)) continue;
    const old = r.no; r.no = old.replace(/\d+$/, d => B.pad(B.next(kind), d.length));
    if (r.no === old) continue;
    S.conflicts.unshift({ id: B.uid(), k, c, title: `${S.what(c)} ${r.no}`, kind: 'renumbered', path: 'no', mine: old, theirs: r.no, kept: 'theirs', at: new Date().toISOString() });
    emit('conflict', 1);
    S.track(B.D);
  }
};
// state shown in the top bar
const setState = st => {
  const b = S.backend;
  S.state = st || (!b ? 'local' : !S.online() ? 'offline' : busy ? 'syncing' : S.error ? 'error' : 'online');
  emit('state', S.state);
};
S.online = () => navigator.onLine !== false && !S.unreachable;
S.mode = () => S.backend?.label || '';

const timeout = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error(what + ' took too long'), { code: 'timeout' })), ms))]);
const kick = (ms = 400) => { clearTimeout(againT); againT = setTimeout(() => S.flush(), ms); };
S.useBackend = async be => {
  if (!be) return;
  // a device linked for the first time takes the company's data from the server and throws away what was typed
  // on it while it was not linked (sample and practice data), so none of that is mixed into the real records
  if (!meta.backend && !Object.keys(meta.vers).length) {
    meta.outbox = {}; meta.cursor = '';
    B.COLLS.forEach(c => { if (Array.isArray(B.D[c])) B.D[c] = []; });
    shadow = new Map(); keysOf(B.D).forEach(([c, r], k) => shadow.set(k, JSON.stringify(clean(c, r))));
    B.save?.();
  }
  if (meta.backend && meta.backend !== be.id) { meta.vers = {}; meta.cursor = ''; Object.values(outbox()).forEach(e => { e.baseVer = ''; e.base = null; }); seeding = true; shadow.forEach((j, k) => { if (!outbox()[k]) outbox()[k] = { k, c: split(k)[0], rec: j, base: null, baseVer: '', at: new Date().toISOString(), by: '', seq: 1, seed: true }; }); seeding = false; }
  meta.backend = be.id; S.backend = be; pulled = false; count(); setState();
  be.subscribe?.(recs => { S.unreachable = false; S.apply(recs, !pulled); if (!pulled) { pulled = true; prune(); } S.lastSync = meta.lastSync = new Date().toISOString(); setState(); kick(); });
  S.flush();
};

// send the queue and fetch what others did; runs whenever there is a connection and something to do
S.flush = async () => {
  if (busy || !S.backend || navigator.onLine === false) { setState(); return; }
  busy = true; S.error = ''; setState();
  try {
    if (!pulled) { const r = await timeout(S.backend.pull(meta.cursor), 25000, 'Fetching'); S.apply(r.recs, true); if (r.cursor) meta.cursor = r.cursor; pulled = true; prune(); }
    else if (S.backend.poll) { const r = await timeout(S.backend.pull(meta.cursor), 25000, 'Fetching'); S.apply(r.recs); if (r.cursor) meta.cursor = r.cursor; }
    for (let round = 0; round < 40; round++) {
      const nowMs = Date.now(), batch = Object.values(outbox()).filter(e => !e.hold && !(e.later > nowMs)).slice(0, 25);
      if (!batch.length) break;
      batch.forEach(e => { e.sending = e.seq; e.sendingRec = e.rec; });
      const res = await timeout(S.backend.push(batch.map(e => ({ k: e.k, c: e.c, rec: e.rec, base: e.base, baseVer: e.baseVer, at: e.at, by: e.by }))), 60000, 'Sending');
      for (const r of res) {
        const e = outbox()[r.k]; if (!e) continue;
        const sent = e.sending, sentRec = e.sendingRec; delete e.sending; delete e.sendingRec;
        if (r.ok) { meta.vers[r.k] = r.ver; if (e.seq === sent) delete outbox()[r.k]; else { e.baseVer = r.ver; e.base = sentRec; } }
        else if (r.conflict) resolve(e, r.conflict);
        else if (r.error === 'busy') e.later = Date.now() + 3000; // another device is writing it this second
        else if (r.error) { e.tries = (e.tries || 0) + 1; e.err = r.error; e.later = Date.now() + 5000 * e.tries; if (r.fatal || e.tries > 4) e.hold = true; }
        const w = waiting.get(r.k); if (w) { waiting.delete(r.k); S.apply([w]); }
      }
      renumber(); count(); persist(); setState();
      emit('pushed', res.filter(r => r.ok).map(r => r.k));
    }
    S.unreachable = false;
    S.lastSync = meta.lastSync = new Date().toISOString();
  } catch (err) {
    console.warn('Sync paused:', err);
    Object.values(outbox()).forEach(e => { delete e.sending; delete e.sendingRec; });
    if (err?.code === 'resource_exhausted') S.slow = true;
    else if (err?.code === 'timeout' || err?.code === 'unavailable' || err?.name === 'TypeError') S.unreachable = true;
    else S.error = err?.message || 'Sync problem';
  } finally {
    busy = false; count(); persist(); setState();
    if (S.pending && S.online() && !S.error) kick(S.unreachable ? 15000 : S.slow ? 6000 : 1500);
    S.slow = false;
  }
};
S.retryHeld = () => { Object.values(outbox()).forEach(e => { delete e.hold; e.tries = 0; delete e.err; }); S.flush(); };
S.held = () => Object.values(outbox()).filter(e => e.hold);
S.byPart = () => { const m = {}; Object.values(outbox()).forEach(e => (m[e.c] = (m[e.c] || 0) + 1)); return m; };

// "Use the other version" on a change that clashed
S.useOther = id => {
  const x = S.conflicts.find(c => c.id === id); if (!x) return false;
  const [c, rid] = split(x.k), v = x.kept === 'mine' ? x.theirs : x.mine;
  if (x.kind === 'field') { const r = c === 'settings' || c === 'counters' ? B.D[c] : B.get(c, rid); if (!r || !B.merge.set(r, x.path, v === undefined ? undefined : JSON.parse(JSON.stringify(v)))) return false; B.save(); }
  S.conflicts = S.conflicts.filter(c => c.id !== id); persist(); emit('state', S.state);
  return true;
};
S.dismiss = id => { S.conflicts = id ? S.conflicts.filter(c => c.id !== id) : []; persist(); emit('state', S.state); };

// clear this device's copy (the shared data comes back down on the next start)
// a spare copy kept on this device only (never synced), e.g. the data as it was before the samples were cleared
S.keep = async (k, v) => { try { await IDB.put({ ['keep-' + k]: v }); return true; } catch { return LS.put('bandachi-keep-' + k, v); } };
S.kept = async k => { try { const v = await IDB.get('keep-' + k); if (v) return v; } catch {} return LS.get('bandachi-keep-' + k); };
S.clearDevice = async () => { try { await IDB.clear(); } catch {} try { localStorage.removeItem(B.KEY); localStorage.removeItem(B.KEY + '-sync'); } catch {} };

addEventListener('online', () => { S.unreachable = false; setState(); emit('net', true); S.flush(); });
addEventListener('offline', () => { setState(); emit('net', false); });
addEventListener('visibilitychange', () => { if (!document.hidden) S.flush(); });
setInterval(() => { if (S.backend && (S.pending || S.backend.poll) && !document.hidden) S.flush(); }, 20000);
addEventListener('pagehide', () => S.persistNow());

})();