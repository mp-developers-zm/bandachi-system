/* core/store */
(()=>{
/* State, saving, ids, formatting helpers */
const B = (window.B = { views: {} });
B.KEY = 'bandachi-sys-v1';
B.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
B.uid = () => [...crypto.getRandomValues(new Uint8Array(7))].map(x => (x % 36).toString(36)).join('') + Date.now().toString(36).slice(-3);
B.n = v => { const x = parseFloat(String(v ?? '').replace(/[^0-9.\-]/g, '')); return isFinite(x) ? x : 0; };
B.round = v => Math.round((B.n(v) + Number.EPSILON) * 100) / 100;
B.fmt = (v, d = 2) => B.n(v).toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
B.money = (v, d = 2) => (B.n(v) < 0 ? '-K' : 'K') + B.fmt(Math.abs(B.n(v)), d);
B.kshort = v => { const a = Math.abs(B.n(v)); const s = a >= 1e6 ? (a / 1e6).toFixed(a >= 1e7 ? 1 : 2) + 'm' : a >= 1e4 ? Math.round(a / 1e3) + 'k' : B.fmt(a, 0); return (B.n(v) < 0 ? '-K' : 'K') + s; };
B.pad = (v, w) => String(v).padStart(w, '0');
B.ymd = d => `${d.getFullYear()}-${B.pad(d.getMonth() + 1, 2)}-${B.pad(d.getDate(), 2)}`;
B.today = () => B.ymd(new Date());
B.date = s => { if (!s) return null; const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
B.addDays = (s, n) => { const d = B.date(s) || new Date(); d.setDate(d.getDate() + n); return B.ymd(d); };
B.daysTo = s => s ? Math.round((B.date(s) - B.date(B.today())) / 864e5) : null;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
B.MON = MON;
B.d = s => { const d = B.date(s); return d ? `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}` : '—'; };
B.dlong = s => { const d = B.date(s); return d ? `${d.getDate()} ${MONL[d.getMonth()]} ${d.getFullYear()}` : ''; };
B.month = s => String(s || '').slice(0, 7);
B.monthName = m => { const [y, mo] = m.split('-').map(Number); return `${MONL[mo - 1]} ${y}`; };
B.initials = s => String(s || '?').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();

const COLLS = ['clients', 'quotes', 'invoices', 'payments', 'trips', 'trucks', 'fuel', 'services', 'products', 'suppliers', 'pos', 'projects', 'tenders', 'docs', 'orders', 'jobcosts', 'squotes', 'staff', 'payroll', 'expenses', 'letters', 'roles', 'users', 'attendance', 'work', 'messages', 'enquiries', 'jobs', 'activity', 'advances', 'tyres', 'runs', 'hires', 'parts', 'loans', 'waybills', 'rfqs', 'inspections', 'claims', 'petty', 'banklines', 'incidents', 'equipment', 'journals', 'cnotes', 'dnotes', 'assets', 'approvals', 'docreqs', 'signoffs', 'files', 'wreports'];
B.COLLS = COLLS;
let mem = null;
// saving goes through the offline sync (core/sync): this device first, then the shared system when online
B.store = {
  read() { return B.sync?.preloaded ?? mem; },
  write(d) { mem = d; if (B.sync?.ready) B.sync.track(d); return true; }
};
B.blank = () => {
  const d = { v: 1, settings: B.defaultSettings(), counters: { quote: 7487, invoice: 2210, receipt: 1540, trip: 318, po: 96, letter: 41, dn: 120, run: 40, hire: 12, rfq: 0, claim: 0, jnl: 0, cn: 0, dbn: 0 } };
  COLLS.forEach(c => (d[c] = []));
  return d;
};
B.migrate = d => {
  const b = B.blank();
  for (const c of COLLS) if (!Array.isArray(d[c])) d[c] = [];
  d.settings = Object.assign(b.settings, d.settings || {});
  d.counters = Object.assign(b.counters, d.counters || {});
  return d;
};
B.load = () => {
  const saved = B.store.read();
  if (saved && saved.v) { B.D = B.migrate(saved); return false; }
  B.D = B.blank();
  const d = B.seed(); B.D = B.migrate(d); B.seedFix(d); if (window.B_KEEP_SAMPLES) B.D.settings.samplesLoaded = true; else B.stripSamples(B.D); // B_KEEP_SAMPLES: automated tests only
  return true;
};
let saveT;
B.save = () => { clearTimeout(saveT); saveT = setTimeout(() => B.store.write(B.D), 60); };
// save straight away (before a reload, for example)
B.saveNow = async () => { clearTimeout(saveT); B.store.write(B.D); return B.sync?.persistNow?.(); };
B.list = c => B.D[c];
B.get = (c, id) => B.D[c].find(x => x.id === id);
B.put = (c, o) => {
  if (!o.id) { o.id = B.uid(); if (!o.made) o.made = Date.now(); } // made: a real record entered in the system (samples never have it)
  const i = B.D[c].findIndex(x => x.id === o.id);
  if (i < 0) B.D[c].unshift(o); else B.D[c][i] = o;
  B.save();
  return o;
};
B.del = (c, id) => { B.D[c] = B.D[c].filter(x => x.id !== id); B.save(); };
B.next = k => { B.D.counters[k] = (B.D.counters[k] || 0) + 1; B.save(); return B.D.counters[k]; };
B.log = text => { B.D.activity.unshift({ id: B.uid(), at: new Date().toISOString(), text }); B.D.activity.length = Math.min(B.D.activity.length, 400); B.save(); };
B.name = (c, id, f = 'name') => B.get(c, id)?.[f] || '—';

B.defaultSettings = () => ({
  company: 'Bandachi Enterprises Limited',
  tpin: '1001881853', vatNo: '1001881853', regNo: '120070069791', zppa: '61213',
  headOffice: 'Suite No. 102, Bowmaker House\nKaunda Square, Kitwe, Zambia',
  corporate: 'Suite No. 27, Mulungushi International Conference Centre, Annex Building West Wing, Great East Road, Lusaka',
  phones: '+260 966 836 131 · +260 977 748 831', email: 'bandachienterprises@gmail.com',
  bank: 'United Bank for Africa (UBA)', accName: 'Bandachi Enterprises Limited', accNo: '9040160006998', bankAddr: 'Mega Shopping Complex',
  preparedBy: 'Nkonde Kapambwe', vatRate: 16, quoteDays: 30, payDays: 30,
  napsaRate: 5, napsaCeiling: 37236, nhimaRate: 1, sdlRate: 0.5, wcfRate: 1,
  paye: [[5100, 0], [7100, 20], [9200, 30], [Infinity, 37]],
  fuelHoldDays: 14, fuelPrice: 38.18, fuelUse: 38, margin: 25, allowance: 550, usdRate: 26, runHours: 18,
  creditOnDocs: false, pinHash: '', vatDefault: true, theme: 'auto', inFrom: '06:00', inBy: '08:30', outAt: '17:30', workDays: [1, 2, 3, 4, 5], cashNow: '', pettyMin: 1000, tenderAlert: 7, trackUrl: ''
});

})();