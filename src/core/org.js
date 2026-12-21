/* core/org */
(()=>{
/* The company's own departments, the positions (job titles) in each, and the role a new person in
   that department starts with. The admin sets these in Settings › Departments; they are kept in the
   settings, which everyone can read and only the admin can change. */
const DEF = [
  { id: 'd_admin', name: 'Admin', role: 'r_acc', positions: ['Director', 'Accountant', 'Administrator'] },
  { id: 'd_log', name: 'Logistics', role: 'r_log', positions: ['Logistics officer', 'Driver'] },
  { id: 'd_supply', name: 'Supply', role: 'r_store', positions: ['Stores officer'] },
  { id: 'd_proj', name: 'Projects', role: 'r_proj', positions: ['Projects officer', 'Electrical engineer'] }
];
const low = s => String(s || '').trim().toLowerCase();
const O = (B.org = {
  // the saved list, or the starting list; plus any department staff already use that is not on it
  depts() {
    const saved = B.D?.settings?.org?.depts;
    const d = Array.isArray(saved) ? saved.map(x => ({ ...x, positions: [...(x.positions || [])] })) : DEF.map(x => ({ ...x, positions: [...x.positions] }));
    const have = new Set(d.map(x => low(x.name)));
    const extra = [...new Set((B.D?.staff || []).filter(s => !s.left).map(s => s.dept).filter(n => n && !have.has(low(n))))];
    return [...d, ...extra.map(n => ({ id: 'x_' + n, name: n, role: '', positions: [], extra: true }))];
  },
  names: () => O.depts().map(d => d.name),
  find: name => O.depts().find(d => low(d.name) === low(name)),
  // positions in one department (or all), with the job titles staff already have
  positions(name) {
    const d = name ? O.find(name) : null, list = d ? d.positions : O.depts().flatMap(x => x.positions);
    const used = (B.D?.staff || []).filter(s => !s.left && (!name || low(s.dept) === low(name))).map(s => s.role).filter(Boolean);
    const seen = new Set(); return [...list, ...used].filter(p => { const k = low(p); if (!k || seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => a.localeCompare(b));
  },
  // the role a new person in this department starts with
  roleFor(name) {
    const roles = B.D?.roles || [], r = O.find(name)?.role;
    if (r && roles.some(x => x.id === r && !x.admin)) return r;
    return (roles.find(x => x.id === 'r_log') || roles.find(x => !x.admin))?.id || '';
  },
  people: name => (B.D?.staff || []).filter(s => !s.left && low(s.dept) === low(name)).length,
  save(depts) {
    B.D.settings.org = { ...(B.D.settings.org || {}), depts: depts.filter(d => !d.extra).map(({ id, name, role, positions }) => ({ id, name: String(name).trim(), role: role || '', positions: positions || [] })) };
    B.save();
  },
  // a job title typed for someone becomes one of the department's positions (admin only)
  learn(dept, position) {
    if (!B.isAdmin?.() || !dept || !String(position || '').trim()) return;
    const all = O.depts(), d = all.find(x => low(x.name) === low(dept)); if (!d) return;
    if (d.positions.some(p => low(p) === low(position))) return;
    d.positions.push(String(position).trim()); if (d.extra) delete d.extra;
    O.save(all);
  }
});
})();
