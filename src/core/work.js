/* core/work */
(()=>{
/* Work activity: minutes actively used inside the system and the tasks each person completes.
   Only activity inside the Bandachi system is recorded: no keystrokes, screenshots or location. */
B.work = {};
const W = B.work;
W.day = (user, date = B.today()) => {
  let r = B.D.work.find(w => w.user === user && w.date === date);
  if (!r) { r = { id: `wk-${user}-${date}`, user, date, mins: 0, slots: {}, n: {} }; B.D.work.push(r); } // same id on every device, so minutes from two devices add up
  return r;
};
const hm = d => B.pad(d.getHours(), 2) + ':' + B.pad(d.getMinutes(), 2);
// a minute counts as worked when the system is open on screen and someone touched it in the last 3 minutes
let lastTouch = 0;
['pointerdown', 'keydown', 'wheel'].forEach(t => addEventListener(t, () => (lastTouch = Date.now()), { passive: true }));
setInterval(() => {
  if (!B.session || document.hidden || Date.now() - lastTouch > 180e3) return;
  const d = new Date(), r = W.day(B.session), q = d.getHours() * 4 + Math.floor(d.getMinutes() / 15);
  r.mins++; r.slots[q] = (r.slots[q] || 0) + 1; r.first = r.first || hm(d); r.last = hm(d); B.save();
}, 60e3);

W.KINDS = [['enquiry', 'Enquiries', /^enquiry/i], ['quote', 'Quotations', /^quotation/i], ['invoice', 'Invoices', /^invoice|^progress claim|invoiced as/i], ['payment', 'Payments', /^payment/i],
  ['trip', 'Trips', /^trip/i], ['tender', 'Tenders', /^tender/i], ['expense', 'Expenses', /^expense/i], ['buying', 'Purchase orders', /^purchase order|^po-|ordered|received, stock/i], ['job', 'Admin tasks', /^task/i], ['other', 'Other work', /./]];
const SKIP = /signed in|signed out|set a PIN|changed their PIN|checked in|checked out|locked after|sensitive access|is now|Settings changed|Role .* saved/;
W.task = kind => { if (!B.session) return; const r = W.day(B.session); r.n[kind] = (r.n[kind] || 0) + 1; B.save(); };
// every action already writes a line to the activity log, so count it against whoever is signed in
const log0 = B.log;
B.log = text => { log0(text); if (!B.session) return; B.D.activity[0].user = B.session; if (!SKIP.test(text)) W.task(W.KINDS.find(k => k[2].test(text))[0]); };
W.page = () => W.task('page');

// totals for a person over a list of dates
W.sum = (user, dates) => {
  const out = { mins: 0, tasks: 0, pages: 0, n: {}, days: 0 };
  B.D.work.filter(w => w.user === user && dates.includes(w.date)).forEach(w => {
    out.mins += w.mins; if (w.mins) out.days++;
    Object.entries(w.n).forEach(([k, v]) => { if (k === 'page') out.pages += v; else { out.tasks += v; out.n[k] = (out.n[k] || 0) + v; } });
  });
  return out;
};
W.hours = m => `${Math.floor(m / 60)}h ${B.pad(m % 60, 2)}m`;
W.dates = range => { const T = B.today(), n = range === 'today' ? 1 : range === 'week' ? 7 : 30; return Array.from({ length: n }, (_, i) => B.addDays(T, -i)); };

// sample history so the work view has something to show
B.seedWork = d => {
  let r = 7; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647), T = B.today();
  d.users.filter(u => u.staff).forEach((u, ui) => {
    const keen = 0.55 + rnd() * 0.45, role = u.role, kinds = role === 'r_log' ? ['trip', 'quote', 'enquiry'] : role === 'r_acc' ? ['payment', 'invoice', 'expense'] : role === 'r_store' ? ['buying', 'tender'] : ['tender', 'quote', 'enquiry', 'other'];
    for (let k = 20; k >= 0; k--) {
      const date = B.addDays(T, -k); if (!d.settings.workDays.includes(B.date(date).getDay())) continue;
      const att = d.attendance.find(a => a.user === u.id && a.date === date); if (!att) continue;
      const w = { id: 'wk' + ui + '_' + k, user: u.id, date, mins: 0, slots: {}, n: {} }, start = +att.in.slice(0, 2) * 4 + Math.floor(+att.in.slice(3) / 15), end = k === 0 ? Math.min(start + 22, 70) : 70;
      for (let q = start; q < end; q++) { if (q === 50 || q === 51 || rnd() > keen) continue; const m = Math.round(6 + rnd() * 9); w.slots[q] = m; w.mins += m; }
      w.first = att.in; w.last = k === 0 ? null : att.out;
      kinds.forEach(kd => { const c = Math.round(rnd() * 5 * keen); if (c) w.n[kd] = c; }); w.n.page = Math.round(20 + rnd() * 60 * keen);
      d.work.push(w);
    }
  });
};

})();