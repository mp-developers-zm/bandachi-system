/* core/route */
(()=>{
/* Real road distances between two places, from OpenStreetMap map data.
   No key is needed and nothing secret is in the page. Each route found is saved,
   so it works again with no internet. Typing the kilometres by hand still works. */
const E = B.esc;
const norm = s => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
const KEY = (a, b) => norm(a) + '|' + norm(b);
const mem = {}, geoMem = {};
let loaded = false;
const shared = () => B.D.settings.routes || {};
const wait = ms => new Promise(r => setTimeout(r, ms));
const signal = ms => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; };
const inPreview = () => { try { return window.self !== window.top; } catch { return true; } };

const R = B.roads = {
  key: KEY,
  async load() { if (loaded) return; loaded = true; try { Object.assign(mem, (await B.sync.kept('routes')) || {}); } catch {} },
  saved(a, b) { const k = KEY(a, b), k2 = KEY(b, a), s = shared(); return mem[k] || s[k] || mem[k2] || s[k2] || null; },
  async remember(a, b, r) {
    const k = KEY(a, b); mem[k] = r;
    try { await B.sync.keep('routes', mem); } catch {}
    if (B.isAdmin()) { B.D.settings.routes = { ...shared(), [k]: r }; B.save(); }
  },
  // place name to a point on the map (Nominatim, OpenStreetMap's own search)
  async geo(q) {
    const n = norm(q); if (geoMem[n]) return geoMem[n];
    const tries = /,/.test(q) ? [q] : [`${q}, Zambia`, q];
    for (const t of tries) {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=en&q=${encodeURIComponent(t)}`, { signal: signal(12000) });
      if (!res.ok) throw new Error('search');
      const j = await res.json();
      if (Array.isArray(j) && j[0] && isFinite(+j[0].lat) && isFinite(+j[0].lon)) return (geoMem[n] = { lat: +j[0].lat, lon: +j[0].lon, name: String(j[0].display_name || t) });
      await wait(1100); // the map search asks for one request a second at most
    }
    return null;
  },
  // the road route between two points (OSRM, the OpenStreetMap routing engine)
  async drive(a, b) {
    const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${a.lon},${a.lat};${b.lon},${b.lat}?overview=false`, { signal: signal(15000) });
    if (!res.ok) throw new Error('route');
    const j = await res.json(), r = j?.routes?.[0];
    if (j?.code !== 'Ok' || !r || !isFinite(r.distance)) return null;
    return { km: Math.round(r.distance / 1000), mins: Math.round(B.n(r.duration) / 60) };
  },
  // returns { km, mins, src, at } or { error }
  async find(from, to) {
    await R.load();
    if (!norm(from) || !norm(to)) return { error: 'Type where the trip starts and where it ends.' };
    const hit = R.saved(from, to); if (hit) return { ...hit, src: 'saved' };
    if (navigator.onLine === false) return { error: 'There is no internet just now. Type the kilometres yourself, and look the route up later.' };
    try {
      const a = await R.geo(from); if (!a) return { error: `I couldn't find “${from}” on the map. Try the full name, or add the country, like “${from}, Zambia”.` };
      await wait(1100);
      const b = await R.geo(to); if (!b) return { error: `I couldn't find “${to}” on the map. Try the full name, or add the country, like “${to}, Zambia”.` };
      const d = await R.drive(a, b); if (!d) return { error: `There's no road route between ${from} and ${to} in the map data. Type the kilometres yourself.` };
      const r = { ...d, from: String(from).trim(), to: String(to).trim(), at: B.today(), src: 'osm' };
      await R.remember(from, to, r);
      return r;
    } catch {
      return { error: inPreview() && !/^file:/.test(location.protocol)
        ? 'This online preview cannot reach the map service. Look new routes up in the offline copy (bandachi-system.html) with internet, or type the kilometres here.'
        : 'I couldn\'t reach the map service. Check the internet and try again, or type the kilometres yourself.' };
    }
  },
  hours: mins => { const h = Math.floor(mins / 60), m = Math.round(mins % 60); return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`; },
  // where the number came from, in plain words
  source(r) {
    if (!r) return '';
    if (r.src === 'typed') return 'Typed in by hand.';
    const when = r.at ? `, looked up ${B.d(r.at)}` : '';
    return `Road distance from OpenStreetMap map data${when}${r.src === 'saved' ? ', saved on this device so it works offline' : ''}. © OpenStreetMap contributors.`;
  },
  // add a "Find the distance" button under a km field; onFound(r) runs with the result
  attach(el, { from = '#f_from', to = '#f_to', km = '#f_km', onFound = () => {} } = {}) {
    const kmIn = B.ui.$(km, el); if (!kmIn) return;
    const box = kmIn.closest('.f');
    box.insertAdjacentHTML('beforeend', `<div class="rfind"><button type="button" class="btn sm dark rbtn">${B.ic('route') || ''}Find the distance</button><span class="rinfo" aria-live="polite"></span></div>`);
    const info = B.ui.$('.rinfo', box), btn = B.ui.$('.rbtn', box);
    const show = r => { info.innerHTML = r.error ? `<span class="bad">${E(r.error)}</span>` : `<b>${B.fmt(r.km, 0)} km by road</b>${r.mins ? ` · about ${E(R.hours(r.mins))} by car` : ''}<small>${E(R.source(r))}</small>`; };
    const go = async () => {
      const a = B.ui.$(from, el)?.value, b = B.ui.$(to, el)?.value;
      btn.disabled = true; info.innerHTML = '<span class="muted">Looking up the road distance…</span>';
      const r = await R.find(a, b); btn.disabled = false; show(r);
      if (!r.error) { kmIn.value = r.km; kmIn.dataset.src = r.src; kmIn.dispatchEvent(new Event('input', { bubbles: true })); onFound(r); }
    };
    btn.onclick = go;
    kmIn.addEventListener('input', e => { if (e.isTrusted) { kmIn.dataset.src = 'typed'; info.innerHTML = kmIn.value ? `<small>${E(R.source({ src: 'typed' }))}</small>` : ''; } });
    // a saved route fills in by itself as soon as both towns are typed
    const auto = async () => { await R.load(); const a = B.ui.$(from, el)?.value, b = B.ui.$(to, el)?.value; const hit = a && b && R.saved(a, b); if (hit && kmIn.dataset.src !== 'typed') { kmIn.value = hit.km; kmIn.dataset.src = 'saved'; show({ ...hit, src: 'saved' }); kmIn.dispatchEvent(new Event('input', { bubbles: true })); onFound({ ...hit, src: 'saved' }); } };
    [from, to].forEach(s => B.ui.$(s, el)?.addEventListener('change', auto));
    auto();
    return { go, show };
  }
};
})();
