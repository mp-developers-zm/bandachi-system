/* core/sync-artifact */
(()=>{
/* Shared store for the private demo page: Claude's page database. It works between the devices of
   whoever can open the page. One document per record in "sync"; big photos and PDFs go up as files. */
const BIG = 90000, MAX = 250000;
// records whose ids are random (made with B.uid), so no other device can have made the same one
const FRESH = /^(?!settings~|counters~|users~|roles~|staff~|work~|attendance~)[a-z]+~[a-z]{0,3}[a-z0-9]{9,12}$/;
const wait = ms => new Promise(r => setTimeout(r, ms));
const docId = k => k.replace(/[^A-Za-z0-9_\-.~:@]/g, c => '+' + c.charCodeAt(0).toString(16));
// versions sort by time, and always move forward from the one they replace, whatever a device's clock says
const nextVer = old => { const t0 = parseInt(String(old || '').split('-')[0] || '0', 36) || 0, t = Math.max(Date.now(), t0 + 1); return t.toString(36).padStart(10, '0') + '-' + Math.random().toString(36).slice(2, 7); };
const toRec = snap => { const d = snap.data() || {}; return { k: d.k, ver: d.ver || '', data: d.deleted ? null : d.data ?? null, deleted: !!d.deleted, by: d.by || '', at: d.at || '' }; };

// big files inside a record go up once as shared files; the record keeps a ref to them
const shrink = async (k, json, assets) => {
  if (json == null || json.length < BIG) return json;
  const o = JSON.parse(json), found = [];
  const walk = x => { if (x && typeof x === 'object') { if (typeof x.data === 'string' && x.data.startsWith('data:') && x.data.length > 20000) found.push(x); Object.values(x).forEach(walk); } };
  walk(o);
  for (const f of found) {
    if (!f.ref && assets) {
      const [h, b64] = f.data.split(','), type = (h.match(/data:([^;]+)/) || [])[1] || 'application/octet-stream';
      const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      const up = await assets.upload(new Blob([u], { type }));
      f.ref = up.id; B.sync.attachRef(k, f.data, up.id);
    }
    if (f.ref) delete f.data; else { delete f.data; f.missing = true; }
  }
  return JSON.stringify(o);
};

B.syncArtifact = async () => {
  if (!window.claude?.use) return null;
  let db = null, assets = null;
  try { db = await Promise.race([window.claude.use('db'), wait(20000).then(() => null)]); } catch { db = null; }
  if (!db) return null;
  try { assets = await window.claude.use('assets'); } catch { assets = null; }
  const col = db.collection('sync');
  const retry = async fn => { for (let i = 0; ; i++) { try { return await fn(); } catch (e) { if (i < 3 && (e?.code === 'unavailable' || e?.code === 'resource_exhausted')) { await wait(800 * (i + 1) + Math.random() * 500); continue; } throw e; } } };
  const one = async e => {
    const ref = col.doc(docId(e.k));
    let body;
    try { body = await shrink(e.k, e.rec, assets); } catch (err) { return { k: e.k, error: 'A file in it could not be uploaded' }; }
    if (body != null && body.length > MAX) return { k: e.k, error: 'Too big to share (over 250 KB)', fatal: true };
    // a brand-new record with a random id can be written straight away; anything else is compared first
    if (!e.baseVer && FRESH.test(e.k)) { const ver = nextVer(''); await retry(() => ref.set({ k: e.k, c: e.c, ver, data: body, deleted: body == null, by: e.by || '', dev: B.sync.device, at: e.at || new Date().toISOString() })); return { k: e.k, ok: true, ver }; }
    // only one device writes a record at a time: take a short lease, compare versions, then write
    if (e.baseVer) { const l = await retry(() => ref.acquire({ holder: B.sync.device, ttlMs: 2500 })); if (!l.acquired) return { k: e.k, error: 'busy', slow: true }; }
    const cur = await retry(() => ref.get()), curVer = cur.exists ? cur.data().ver || '' : '';
    if (curVer !== (e.baseVer || '')) return { k: e.k, conflict: toRec(cur) };
    const ver = nextVer(curVer);
    await retry(() => ref.set({ k: e.k, c: e.c, ver, data: body, deleted: body == null, by: e.by || '', dev: B.sync.device, at: e.at || new Date().toISOString() }));
    return { k: e.k, ok: true, ver };
  };
  return {
    id: 'artifact', label: 'Private page',
    async pull() {
      const s = await col.get();
      if (s.metadata?.fromCache) throw Object.assign(new Error('offline'), { code: 'unavailable' });
      return { recs: s.docs.filter(d => d.exists).map(toRec) };
    },
    async push(list) {
      const out = [];
      // three at a time: different records, so they don't wait on each other
      const run = async e => { try { return await one(e); } catch (err) { if (err?.code === 'quota_exceeded') return { k: e.k, error: 'The shared store is full', fatal: true }; if (err?.code === 'invalid_argument') return { k: e.k, error: 'Could not be saved to the shared store', fatal: true }; throw err; } };
      for (let i = 0; i < list.length; i += 3) out.push(...(await Promise.all(list.slice(i, i + 3).map(run))));
      return out;
    },
    subscribe(cb) {
      let un = null;
      const start = () => { un = col.onSnapshot(s => { if (s.metadata?.fromCache) return; const ch = s.docChanges().filter(c => c.type !== 'removed' && c.doc.exists && !c.doc.metadata?.hasPendingWrites).map(c => toRec(c.doc)); if (ch.length) cb(ch); }, err => { un = null; if (err?.code !== 'revoked') setTimeout(start, 15000); }); };
      start();
      return () => un?.();
    }
  };
};

})();