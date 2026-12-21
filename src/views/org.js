/* views/org */
(()=>{
/* Settings › Departments: the admin creates the company's departments, the positions in each,
   and the role new people in each department start with. */
const U = B.ui, E = B.esc, O = B.org;
const ask = async (title, text, ok, value = '', ph = '') => {
  const a = await U.dialog({ title, text, ok, html: `<div class="form" style="margin-top:10px"><div class="f wide"><input id="og_in" value="${E(value)}" placeholder="${E(ph)}" maxlength="60"></div></div>` });
  return a ? String(a.og_in || '').trim().replace(/\s+/g, ' ') : null;
};
const roleOpts = sel => B.D.roles.filter(r => !r.admin).map(r => `<option value="${E(r.id)}" ${r.id === sel ? 'selected' : ''}>${E(r.name)}</option>`).join('');

const UI = (B.orgUI = {
  html() {
    const ds = O.depts();
    return `<p class="muted" style="margin-top:0">Your company's departments and the positions (job titles) in each. When you add a person or link a new account, you pick from these. Each department has a starting role, which decides what new people in it can open. You can still change any one person's role in People and access.</p>
    <div class="og-list">${ds.map(d => {
      const n = O.people(d.name);
      return `<div class="og-d" data-id="${E(d.id)}"><div class="og-h"><b>${E(d.name)}</b><small>${n} ${n === 1 ? 'person' : 'people'}${d.extra ? ' · not on your list yet' : ''}</small><span class="sp"></span>
        ${d.extra ? `<button class="btn sm dark og-keep">Add to my list</button>` : `<button class="btn sm ghost og-ren">Rename</button><button class="btn sm ghost danger og-del">Remove</button>`}</div>
        ${d.extra ? '' : `<div class="form" style="margin-top:6px"><div class="f"><label>Starting role for new people</label><select class="og-role">${roleOpts(O.roleFor(d.name))}</select></div></div>
        <div class="og-pos">${d.positions.length ? d.positions.map((p, i) => `<span class="chip">${E(p)}<button class="og-px" data-i="${i}" aria-label="Remove ${E(p)}">×</button></span>`).join('') : '<span class="muted">No positions yet.</span>'}</div>
        <div class="og-add"><input class="og-pin" placeholder="Add a position, e.g. Driver" maxlength="60" aria-label="New position in ${E(d.name)}"><button class="btn sm dark og-padd">${B.ic('plus')}Add</button></div>`}</div>`;
    }).join('')}</div>
    <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:6px"><button class="btn dark og-new">${B.ic('plus')}New department</button><button class="btn ghost og-roles">${B.ic('lock')}Roles and what they can open</button></div>`;
  },
  bind(root, again) {
    const all = () => O.depts(), byId = (ds, id) => ds.find(d => d.id === id);
    U.$('.og-new', root)?.addEventListener('click', async () => {
      const name = await ask('New department', 'Type the department name.', 'Create department', '', 'e.g. Workshop'); if (!name) return;
      const ds = all(); if (ds.some(d => d.name.toLowerCase() === name.toLowerCase() && !d.extra)) return U.toast('That department is already there');
      ds.splice(ds.filter(d => !d.extra).length, 0, { id: 'd_' + B.uid(), name, role: O.roleFor(''), positions: [] });
      O.save(ds); B.log(`Department ${name} created`); U.toast(`${name} created. Add its positions.`); again();
    });
    U.$('.og-roles', root)?.addEventListener('click', () => { location.hash = '#settings/access'; });
    U.$$('.og-d', root).forEach(box => {
      const id = box.dataset.id;
      U.$('.og-keep', box)?.addEventListener('click', () => { const ds = all(), d = byId(ds, id); delete d.extra; d.id = 'd_' + B.uid(); d.role = O.roleFor(''); O.save(ds); again(); });
      U.$('.og-role', box)?.addEventListener('change', e => { const ds = all(), d = byId(ds, id); d.role = e.target.value; O.save(ds); B.log(`${d.name}: new people start as ${B.D.roles.find(r => r.id === d.role)?.name}`); U.toast('Saved'); });
      const addPos = () => {
        const inp = U.$('.og-pin', box), p = inp.value.trim().replace(/\s+/g, ' '); if (!p) return U.shake(inp);
        const ds = all(), d = byId(ds, id); if (d.positions.some(x => x.toLowerCase() === p.toLowerCase())) { inp.value = ''; return U.toast('Already there'); }
        d.positions.push(p); O.save(ds); B.log(`Position ${p} added to ${d.name}`); again();
        setTimeout(() => U.$(`.og-d[data-id="${CSS.escape(id)}"] .og-pin`, root)?.focus(), 30);
      };
      U.$('.og-padd', box)?.addEventListener('click', addPos);
      U.$('.og-pin', box)?.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addPos(); } });
      U.$$('.og-px', box).forEach(b => (b.onclick = () => { const ds = all(), d = byId(ds, id), p = d.positions[+b.dataset.i]; d.positions.splice(+b.dataset.i, 1); O.save(ds); B.log(`Position ${p} removed from ${d.name}`); again(); }));
      U.$('.og-ren', box)?.addEventListener('click', async () => {
        const ds = all(), d = byId(ds, id), old = d.name;
        const name = await ask(`Rename ${old}`, 'Staff in this department move to the new name too.', 'Rename', old); if (!name || name === old) return;
        if (ds.some(x => x !== d && x.name.toLowerCase() === name.toLowerCase())) return U.toast('Another department has that name');
        d.name = name; O.save(ds);
        B.D.staff.filter(s => String(s.dept || '').toLowerCase() === old.toLowerCase()).forEach(s => B.put('staff', { ...s, dept: name }));
        B.log(`Department ${old} renamed to ${name}`); again();
      });
      U.$('.og-del', box)?.addEventListener('click', async () => {
        const ds = all(), d = byId(ds, id), n = O.people(d.name), others = ds.filter(x => x !== d && !x.extra);
        if (n && !others.length) return U.toast('Make another department first, so these people have somewhere to go');
        const a = await U.dialog({ title: `Remove ${d.name}?`, text: n ? `${n} ${n === 1 ? 'person works' : 'people work'} here. Choose where they move.` : 'Its positions are removed too. Staff records are not touched.', ok: 'Remove', danger: true,
          html: n ? `<div class="form" style="margin-top:10px"><div class="f wide"><select id="og_to">${others.map(x => `<option value="${E(x.name)}">${E(x.name)}</option>`).join('')}</select></div></div>` : '' });
        if (!a) return;
        if (n) B.D.staff.filter(s => !s.left && String(s.dept || '').toLowerCase() === d.name.toLowerCase()).forEach(s => B.put('staff', { ...s, dept: a.og_to }));
        O.save(ds.filter(x => x !== d)); B.log(`Department ${d.name} removed${n ? `, staff moved to ${a.og_to}` : ''}`); again();
      });
    });
  }
});
})();
