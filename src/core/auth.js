/* core/auth */
(()=>{
/* Users, roles and what each person may see. In this demo the check runs in the browser;
   the database version enforces the same rules on the server. */
B.sha256 = msg => {
  const K = [], H = [], isP = n => { for (let f = 2; f * f <= n; f++) if (n % f === 0) return false; return true; };
  for (let n = 2, c = 0; c < 64; n++) if (isP(n)) { if (c < 8) H[c] = (Math.pow(n, 1 / 2) * 2 ** 32) | 0; K[c++] = (Math.pow(n, 1 / 3) * 2 ** 32) | 0; }
  const bytes = [...new TextEncoder().encode(msg)], l = bytes.length * 8;
  bytes.push(0x80); while (bytes.length % 64 !== 56) bytes.push(0);
  for (let i = 7; i >= 0; i--) bytes.push(i > 3 ? 0 : (l >>> (i * 8)) & 255);
  const r = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < bytes.length; o += 64) {
    const w = [];
    for (let i = 0; i < 64; i++) {
      if (i < 16) w[i] = (bytes[o + i * 4] << 24) | (bytes[o + i * 4 + 1] << 16) | (bytes[o + i * 4 + 2] << 8) | bytes[o + i * 4 + 3];
      else { const a = w[i - 15], b = w[i - 2]; w[i] = (w[i - 16] + (r(a, 7) ^ r(a, 18) ^ (a >>> 3)) + w[i - 7] + (r(b, 17) ^ r(b, 19) ^ (b >>> 10))) | 0; }
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0, t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    [a, b, c, d, e, f, g, h].forEach((v, i) => (H[i] = (H[i] + v) | 0));
  }
  return H.map(v => (v >>> 0).toString(16).padStart(8, '0')).join('');
};
B.PIN_LEN = 5;
B.pinHash = (userId, pin) => B.sha256('bandachi|' + userId + '|' + pin);

// parts of the system a role can open
B.MODS = [
  ['dashboard', 'Dashboard'], ['enquiries', 'Enquiries'], ['clients', 'Clients'], ['quotes', 'Quotations'], ['invoices', 'Invoices and receipts'], ['letters', 'Letters'],
  ['trips', 'Trips'], ['fleet', 'Fleet and fuel'], ['stock', 'Stock and purchasing'], ['projects', 'Projects'], ['tenders', 'Tenders'],
  ['compliance', 'Compliance papers'], ['people', 'Staff list'], ['payroll', 'Payroll and what to pay'], ['expenses', 'Expenses'], ['reports', 'Reports']
];
// sensitive data: hidden from everyone but the admin unless the admin approves it for that person
B.SENS = [
  ['payroll', 'Salaries, payroll and bank details'],
  ['money', 'Profit, margins and cost prices'],
  ['finance', 'Company finance reports and bank balances']
];
B.seedAccess = d => {
  d.roles = [
    { id: 'r_admin', name: 'Admin', mods: B.MODS.map(m => m[0]), admin: true },
    { id: 'r_acc', name: 'Accountant', mods: ['dashboard', 'invoices', 'expenses', 'payroll', 'reports'] },
    { id: 'r_log', name: 'Logistics officer', mods: ['dashboard', 'enquiries', 'clients', 'quotes', 'trips', 'fleet'] },
    { id: 'r_store', name: 'Stores', mods: ['dashboard', 'stock', 'tenders'] },
    { id: 'r_proj', name: 'Projects and tenders', mods: ['dashboard', 'enquiries', 'projects', 'tenders', 'compliance', 'letters', 'quotes'] }
  ];
  const roleFor = st => st.dept === 'Logistics' ? 'r_log' : st.dept === 'Projects' ? 'r_proj' : st.dept === 'Supply' ? 'r_store' : st.role === 'Accountant' ? 'r_acc' : 'r_log';
  d.users = [{ id: 'u_admin', name: 'Admin', role: 'r_admin', sens: [], pinHash: '', active: true },
    ...d.staff.map(st => ({ id: 'u_' + st.id, name: st.name, staff: st.id, role: roleFor(st), sens: st.role === 'Accountant' ? ['payroll', 'finance'] : st.role === 'Electrical engineer' ? ['money'] : [], pinHash: '', active: true }))];
  // four weeks of check-ins so the attendance board has history
  const T = B.today(), work = d.settings.workDays;
  let r = 11; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  for (let k = 27; k >= 0; k--) {
    const day = B.addDays(T, -k), wd = B.date(day).getDay();
    if (!work.includes(wd)) continue;
    d.users.filter(u => u.staff).forEach(u => {
      const x = rnd();
      if (x < 0.05) return; // absent
      if (k === 0 && x < 0.2) return; // not in yet today
      const mins = x > 0.85 ? 31 + Math.floor(rnd() * 50) : Math.floor(rnd() * 28);
      const t = m => B.pad(Math.floor(m / 60), 2) + ':' + B.pad(m % 60, 2);
      const rec = { id: 'at' + B.uid(), user: u.id, date: day, in: t(8 * 60 + mins), late: mins > 30 };
      if (k > 0) rec.out = t(17 * 60 + 30 + Math.floor(rnd() * 40) - (rnd() < 0.06 ? 90 : 0));
      d.attendance.push(rec);
    });
  }
};

B.me = () => B.D?.users?.find(x => x.id === B.session);
B.role = u => B.D.roles.find(r => r.id === (u || B.me())?.role);
B.isAdmin = () => !!B.role()?.admin;
B.can = mod => { const r = B.role(); return !!r && (r.admin || r.mods.includes(mod)); };
B.sees = key => { const u = B.me(); return !!u && (B.isAdmin() || (u.sens || []).includes(key)); };
B.hidden = '<span class="locked" title="Hidden. Ask the admin for access.">' + '••••' + '</span>';
B.mask = (key, html) => (B.sees(key) ? html : B.hidden);

})();