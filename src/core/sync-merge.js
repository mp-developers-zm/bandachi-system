/* core/sync-merge */
(()=>{
/* Joining two people's changes to the same record. Fields only one side changed are both kept.
   When both changed the same field, the later change wins and the other value is kept in the
   "Changes to check" list so nothing is lost. Counters take the higher number; work minutes add up. */
const M = (B.merge = {});
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const eq = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
const byId = a => Array.isArray(a) && a.length > 0 && a.every(x => isObj(x) && x.id != null);
M.eq = eq;

const list = (c, b, m, t, ctx, path) => {
  const bm = new Map((Array.isArray(b) ? b : []).filter(isObj).map(x => [x.id, x]));
  const mm = new Map((m || []).map(x => [x.id, x])), tm = new Map((t || []).map(x => [x.id, x]));
  const ids = [...new Set([...(m || []).map(x => x.id), ...(t || []).map(x => x.id)])], out = [];
  for (const id of ids) {
    const bv = bm.get(id), mv = mm.get(id), tv = tm.get(id);
    if (mv && tv) out.push(val(c, bv, mv, tv, ctx, `${path}[${id}]`));
    else if (mv) { if (!(bv && eq(bv, mv))) out.push(mv); } // they removed a line I did not touch: removed
    else if (tv) { if (!(bv && eq(bv, tv))) out.push(tv); }
  }
  return out;
};

const val = (c, b, m, t, ctx, path) => {
  if (eq(m, t)) return m;
  if (eq(m, b)) return t;
  if (eq(t, b)) return m;
  if (typeof m === 'number' && typeof t === 'number') {
    if (c === 'work') return t + m - (typeof b === 'number' ? b : 0);
    if (c === 'counters') return Math.max(m, t);
  }
  if (c === 'work' && typeof m === 'string' && typeof t === 'string' && /(^|\.)(first|last)$/.test(path)) return (path.endsWith('first') ? m < t : m > t) ? m : t;
  if (isObj(m) && isObj(t)) {
    const o = {};
    for (const k of new Set([...Object.keys(m), ...Object.keys(t)])) {
      const v = val(c, isObj(b) ? b[k] : undefined, m[k], t[k], ctx, path ? `${path}.${k}` : k);
      if (v !== undefined) o[k] = v;
    }
    return o;
  }
  if (byId(m) || byId(t)) return list(c, b, m, t, ctx, path);
  // lines without ids (quotation lines): when nobody added or removed one, join them line by line
  if (Array.isArray(m) && Array.isArray(t) && Array.isArray(b) && m.length === t.length && t.length === b.length && m.every(isObj) && t.every(isObj)) return m.map((x, i) => val(c, b[i], x, t[i], ctx, `${path}.${i}`));
  const mine = ctx.mAt > ctx.tAt;
  ctx.clashes.push({ path, mine: m, theirs: t, kept: mine ? 'mine' : 'theirs' });
  return mine ? m : t;
};

// base: the record as it was last shared; mine: this device's version; theirs: the shared version now
M.three = (c, base, mine, theirs, mAt, tAt) => {
  const ctx = { mAt: mAt || '', tAt: tAt || '', clashes: [] };
  if (mine == null && theirs == null) return { out: null, clashes: [] };
  if (mine == null) return { out: theirs, clashes: [{ path: '', kind: 'restored' }] };
  if (theirs == null) return { out: mine, clashes: [{ path: '', kind: 'kept' }] };
  // a job cost page made here with no costs in it never replaces the one others already filled in
  if (c === 'jobcosts' && base == null && mine.status === 'To cost' && !(mine.lines || []).some(l => l.cost)) return { out: theirs, clashes: [] };
  return { out: val(c, base, mine, theirs, ctx, ''), clashes: ctx.clashes };
};

// read or change a value at a path like "lines[l2].qty" (used by "Use the other version")
const steps = path => (path.match(/[^.[\]]+|\[[^\]]+\]/g) || []).map(s => (s[0] === '[' ? { id: s.slice(1, -1) } : { k: s }));
M.get = (o, path) => steps(path).reduce((x, s) => (x == null ? x : s.id != null ? (Array.isArray(x) ? x.find(i => String(i.id) === s.id) : undefined) : x[s.k]), o);
M.set = (o, path, v) => {
  const st = steps(path); let x = o;
  for (let i = 0; i < st.length - 1; i++) { const s = st[i]; x = s.id != null ? x?.find?.(e => String(e.id) === s.id) : x?.[s.k]; if (x == null) return false; }
  const last = st.at(-1); if (!last || x == null) return false;
  if (last.id != null) { const i = x.findIndex?.(e => String(e.id) === last.id); if (i == null) return false; if (v === undefined) { if (i >= 0) x.splice(i, 1); } else if (i >= 0) x[i] = v; else x.push(v); return true; }
  if (v === undefined) delete x[last.k]; else x[last.k] = v;
  return true;
};

})();