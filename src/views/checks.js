/* views/checks */
(()=>{
/* Checks: every mistake and deadline the system found, in one list */
const U = B.ui, E = B.esc;
let area = 'All';

B.views.checks = root => {
  const exp = B.calc.alerts().map(a => ({ k: a.k, area: a.ic === 'shield' ? 'Papers' : a.ic === 'truck' || a.ic === 'wrench' ? 'Fleet' : a.ic === 'cash' ? 'Books' : a.ic === 'box' ? 'Stock' : a.ic === 'flag' ? 'Tenders' : 'People', t: a.t, s: a.s, go: a.go }));
  const all = [...B.checks(), ...exp].filter(c => B.isAdmin() || B.can(c.go.slice(1).split('/')[0]));
  const areas = ['All', ...new Set(all.map(c => c.area))];
  if (!areas.includes(area)) area = 'All';
  const list = all.filter(c => area === 'All' || c.area === area);
  const bad = all.filter(c => c.k === 'bad').length;
  root.innerHTML = U.band({ title: 'Checks', sub: 'The system looks over the books, trips, stock, tenders and papers every time you open it, and lists anything that looks wrong or is coming due.', figs: [{ l: 'Need fixing', v: String(bad), hot: bad > 0 }, { l: 'Worth a look', v: String(all.length - bad) }] }) + `
  <div class="content"><div class="card"><div class="chips">${areas.map(a => `<button class="chip ${a === area ? 'on' : ''}" data-a="${E(a)}">${E(a)} <small>${a === 'All' ? all.length : all.filter(c => c.area === a).length}</small></button>`).join('')}</div>
  ${list.length ? `<div class="list cols2" style="margin-top:8px">${list.map(c => `<a class="li" href="${c.go}${c.id ? '/' + E(c.id) : ''}"><span class="ic ${c.k}">${B.ic(c.k === 'bad' ? 'bolt' : 'flag')}</span><span class="t"><b>${E(c.t)}</b><span>${E(c.s)}</span></span>${U.pill(c.area, 'plain')}</a>`).join('')}</div>` : '<div class="empty">Nothing to fix here.</div>'}
  </div></div>`;
  U.$$('[data-a]', root).forEach(b => (b.onclick = () => { area = b.dataset.a; B.views.checks(root); }));
};

})();