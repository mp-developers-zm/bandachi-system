/* core/logi */
(()=>{
/* Logistics helpers shared by trips, fleet, the Congo run board, hired trucks, parts and loans */
const L = (B.logi = {});
const n = B.n, r = B.round;
const sum = (a, f) => a.reduce((s, x) => s + n(f(x)), 0);

// links: phone numbers to WhatsApp / tel, web links only http(s)
L.digits = p => { let d = String(p || '').replace(/\D/g, ''); if (d.startsWith('0')) d = '260' + d.slice(1); return d; };
L.wa = (p, msg) => `https://wa.me/${L.digits(p)}?text=${encodeURIComponent(msg)}`;
L.tel = p => 'tel:+' + L.digits(p);
L.safeUrl = u => { try { const x = new URL(String(u || '')); return ['http:', 'https:'].includes(x.protocol) ? x.href : ''; } catch { return ''; } };

// a file picked by the user, read as a data link (photos and PDFs only, 2 MB at most)
const OFFICE = /\.(docx?|xlsx?|csv|txt)$/i;
L.kind = f => /^image\//.test(f?.type || '') ? 'Photo' : /pdf/.test(f?.type || '') ? 'PDF' : /\.docx?$/i.test(f?.name || '') ? 'Word' : /\.(xlsx?|csv)$/i.test(f?.name || '') ? 'Excel' : 'File';
L.readFile = (file, o = {}) => new Promise((res, rej) => {
  if (!file) return rej(new Error('No file'));
  const okType = /^(image\/(jpeg|png|webp|heic|heif)|application\/pdf)$/.test(file.type) || (o.any && OFFICE.test(file.name));
  if (!okType) return rej(new Error(o.any ? 'Use a photo, a PDF, or a Word or Excel file.' : 'Use a photo (JPG, PNG) or a PDF.'));
  if (o.any && B.supa?.canFiles?.()) {
    if (file.size > 10 * 1024 * 1024) return rej(new Error('That file is over 10 MB. Compress it or split it.'));
    return B.supa.upload(file).then(path => res({ name: file.name.slice(0, 80), type: file.type || 'application/octet-stream', size: file.size, sb: path, at: B.today() }), rej);
  }
  if (o.any && file.size > 300 * 1024) return rej(new Error('Connect to the internet to attach files over 300 KB.'));
  if (file.size > 2 * 1024 * 1024) return rej(new Error('That file is over 2 MB. Take a smaller photo or compress the PDF.'));
  const fr = new FileReader(); fr.onload = () => res({ name: file.name.slice(0, 80), type: file.type || 'application/octet-stream', data: fr.result, at: B.today() }); fr.onerror = () => rej(new Error('Could not read the file.')); fr.readAsDataURL(file);
});

// spreadsheet download (cells starting with = + - @ are made safe for Excel)
L.csv = (name, head, rows) => {
  const cell = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const blob = new Blob([[head, ...rows].map(x => x.map(cell).join(',')).join('\r\n')], { type: 'text/csv' });
  B.saveFile(name + '.csv', blob);
};
// hands the viewer a file: through Claude's save dialog when the page runs as an artifact, a plain download in the offline copy
B.saveFile = async (filename, blob) => {
  try {
    const dl = window.claude?.use ? await window.claude.use('downloads') : null;
    if (dl) { await dl.save({ filename, data: blob }); B.ui.toast(`${filename} saved`); return; }
  } catch (e) { if (e?.code === 'declined' || e?.name === 'AbortError') return; }
  if (window.claude?.use) { B.ui.toast('Saving files is not open here. Use the offline copy to save it.'); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};

// period chips used by reports and fleet tabs
L.PERIODS = [['month', 'This month'], ['last', 'Last month'], ['quarter', 'This quarter'], ['year', 'This year'], ['all', 'All']];
L.period = k => {
  const t = B.today(), y = +t.slice(0, 4), m = +t.slice(5, 7), ms = (yy, mm) => `${yy}-${B.pad(mm, 2)}-01`, me = (yy, mm) => B.ymd(new Date(yy, mm, 0));
  if (k === 'last') { const yy = m === 1 ? y - 1 : y, mm = m === 1 ? 12 : m - 1; return [ms(yy, mm), me(yy, mm), B.monthName(`${yy}-${B.pad(mm, 2)}`)]; }
  if (k === 'quarter') { const q = Math.floor((m - 1) / 3); return [ms(y, q * 3 + 1), me(y, q * 3 + 3), `Quarter ${q + 1}, ${y}`]; }
  if (k === 'year') return [y + '-01-01', y + '-12-31', 'Year ' + y];
  if (k === 'all') return ['1900-01-01', '2999-12-31', 'All time'];
  return [ms(y, m), me(y, m), B.monthName(t.slice(0, 7))];
};
L.inP = (d, [f, t]) => !!d && d >= f && d <= t;

// driver advances (imprest): money given for a trip less change brought back
L.advBal = id => r(sum(B.D.advances.filter(a => a.driver === id), a => a.kind === 'returned' ? -a.amount : a.amount));
L.tripAdv = t => B.D.advances.filter(a => a.trip === t.id);

// tyres: km run on this truck plus km from earlier trucks, cost per km
L.tyreKm = ty => r(n(ty.kmPrev) + (ty.status === 'Fitted' && B.get('trucks', ty.truck) ? Math.max(0, n(B.get('trucks', ty.truck).odo) - n(ty.fitOdo)) : 0));
L.tyreCpk = ty => { const k = L.tyreKm(ty); return k ? n(ty.cost) / k : 0; };

// fuel efficiency from fills with kilometre readings
L.fuelStats = (truckId, per) => {
  const F = B.D.fuel.filter(f => f.truck === truckId && L.inP(f.date, per)).sort((a, b) => n(a.odo) - n(b.odo) || a.date.localeCompare(b.date));
  const litres = sum(F, f => f.litres), cost = sum(F, f => n(f.litres) * n(f.price)), withOdo = F.filter(f => n(f.odo));
  const km = withOdo.length > 1 ? n(withOdo[withOdo.length - 1].odo) - n(withOdo[0].odo) : 0, used = withOdo.length > 1 ? sum(withOdo.slice(1), f => f.litres) : 0;
  const tr = B.get('trucks', truckId) || {}, target = n(tr.kmpl) || r(100 / (n(B.D.settings.fuelUse) || 38));
  return { litres, cost, km, kmpl: used ? r(km / used) : 0, target, cpk: km ? r(cost / km) : 0 };
};

// profit per truck: trip income less trip costs, fuel bought outside trips, workshop, tyres and parts issued
L.truckPL = per => B.D.trucks.filter(t => t.type !== 'Trailer').map(tr => {
  const T = B.D.trips.filter(t => t.truck === tr.id && !t.hired && t.status !== 'Cancelled' && L.inP(t.depart, per));
  const income = sum(T, B.calc.freightK), tripCosts = sum(T, B.calc.tripCost), km = sum(T, t => n(t.km) * 2);
  const work = sum(B.D.services.filter(s => s.truck === tr.id && L.inP(s.date, per)), s => s.cost);
  const tyres = sum(B.D.tyres.filter(t => t.truck === tr.id && L.inP(t.date, per)), t => t.cost);
  const parts = sum(B.D.parts.flatMap(p => (p.moves || []).filter(m => m.type === 'out' && m.truck === tr.id && L.inP(m.date, per))), m => n(m.qty) * n(m.cost));
  const cost = r(tripCosts + work + tyres + parts);
  return { tr, trips: T.length, km, income: r(income), tripCosts: r(tripCosts), work: r(work + tyres + parts), cost, profit: r(income - cost), cpk: km ? r(cost / km) : 0 };
}).sort((a, b) => b.profit - a.profit);

// Congo ⇄ Zambia runs: ETA from departure plus hours on the road (learns from the last three arrivals)
L.RUN_ST = { planned: ['Planned', ''], loading: ['Loading', 'blue'], road: ['On the road', 'warn'], border: ['At the border', 'warn'], arrived: ['Arrived', 'ok'], cancelled: ['Cancelled', 'bad'] };
L.BORDERS = ['Kasumbalesa', 'Mokambo', 'Sakania', 'Kipushi', 'Kasumbalesa (new one-stop)'];
L.DIRS = [['zc', 'Zambia to Congo', 'Kitwe', 'Lubumbashi'], ['cz', 'Congo to Zambia', 'Lubumbashi', 'Kitwe']];
L.PLACES = ['Lusaka', 'Ndola', 'Kitwe', 'Chingola', 'Chililabombwe', 'Solwezi', 'Kasumbalesa', 'Lubumbashi', 'Likasi', 'Kolwezi', 'Kipushi', 'Kapiri Mposhi'];
const ts = s => s ? new Date(s).getTime() : 0;
L.runHrs = r0 => r0.departed && r0.arrived ? (ts(r0.arrived) - ts(r0.departed)) / 36e5 : 0;
L.usualHrs = dir => { const done = B.D.runs.filter(x => x.dir === dir && x.status === 'arrived' && L.runHrs(x) > 0).sort((a, b) => ts(b.arrived) - ts(a.arrived)).slice(0, 3); return done.length === 3 ? Math.round(sum(done, L.runHrs) / 3 * 2) / 2 : n(B.D.settings.runHours) || 18; };
L.eta = x => { if (x.etaSet) return x.etaSet; const s = x.departed || x.depart; if (!s) return ''; return new Date(ts(s) + (n(x.hrs) || L.usualHrs(x.dir)) * 36e5).toISOString().slice(0, 16); };
L.onRoad = x => ['road', 'border'].includes(x.status);
L.runLate = x => L.onRoad(x) && ts(L.eta(x)) && Date.now() > ts(L.eta(x));
L.runPct = x => { if (x.status === 'arrived') return 1; if (!L.onRoad(x)) return 0; const a = ts(x.departed || x.depart), b = ts(L.eta(x)); return b > a ? Math.min(1, Math.max(0, (Date.now() - a) / (b - a))) : 0; };
L.dt = s => { if (!s) return '—'; const d = new Date(s); return `${d.getDate()} ${B.MON[d.getMonth()]} ${B.pad(d.getHours(), 2)}:${B.pad(d.getMinutes(), 2)}`; };
L.nowL = () => { const d = new Date(); return `${B.ymd(d)}T${B.pad(d.getHours(), 2)}:${B.pad(d.getMinutes(), 2)}`; };
L.left = x => { const ms = ts(L.eta(x)) - Date.now(), h = Math.abs(ms) / 36e5; const t = h >= 24 ? `${Math.floor(h / 24)} d ${Math.round(h % 24)} h` : `${Math.floor(h)} h ${Math.round((h % 1) * 60)} min`; return ms >= 0 ? `${t} to go` : `${t} late`; };

// hired trucks: agreed total, payments, balance and next instalment
L.hireTotal = h => r(n(h.qty || 1) * n(h.rate));
L.hireK = h => h.currency === 'USD' ? n(h.fx) || n(B.D.settings.usdRate) : 1;
L.hState = h => {
  const total = L.hireTotal(h), paid = r(sum(h.pays || [], p => p.amount)), bal = r(total - paid);
  let acc = 0; const next = (h.plan || []).find(p => (acc += n(p.amount)) > paid + 0.005);
  const k = h.status === 'Cancelled' ? 'Cancelled' : bal <= 0.005 ? 'Paid' : next && next.date < B.today() ? 'Overdue' : 'Owing';
  return { total, paid, bal, next, k };
};

// parts store: quantity and value on hand (average cost)
L.partStock = p => { let q = 0, v = 0; (p.moves || []).slice().sort((a, b) => a.date.localeCompare(b.date)).forEach(m => { if (m.type === 'in') { q += n(m.qty); v += n(m.qty) * n(m.cost); } else { const avg = q ? v / q : 0; q -= n(m.qty); v -= n(m.qty) * avg; } }); return { q: r(q), v: r(Math.max(0, v)), avg: q ? r(v / q) : 0 }; };

// loans: monthly instalment, what is still owed, next due date
L.emi = l => { const P = n(l.principal), i = n(l.rate) / 1200, m = n(l.months) || 1; return n(l.emiSet) || r(i ? P * i / (1 - Math.pow(1 + i, -m)) : P / m); };
L.loanState = l => {
  const paidP = r(sum(l.pays || [], p => p.principal)), out = r(n(l.principal) - paidP), k = (l.pays || []).length;
  const due = out > 0.005 ? B.ymd(new Date(B.date(l.start).getFullYear(), B.date(l.start).getMonth() + k + 1, B.date(l.start).getDate())) : '';
  return { out, paid: r(sum(l.pays || [], p => n(p.principal) + n(p.interest))), due, emi: L.emi(l), k, late: !!due && due < B.today() };
};

})();