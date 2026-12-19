/* views/cashflow */
(()=>{
/* Cash forecast: the next eight weeks of money in (what clients owe, by due date) and money out
   (salaries, tax, loans, hired trucks, orders, claims, everyday spending), and the week cash could run short */
const U = B.ui, E = B.esc, X = B.x;
let open = null;

B.views.cashflow = (root) => {
  const f = X.forecast(8), rows = f.rows, max = Math.max(1, ...rows.map(w => Math.max(w.inT, w.outT))), lo = Math.min(0, ...rows.map(w => w.bal)), hi = Math.max(f.start, ...rows.map(w => w.bal), 1);
  const y = v => 8 + (1 - (v - lo) / (hi - lo || 1)) * 84;
  const inSum = rows.reduce((t, w) => t + w.inT, 0), outSum = rows.reduce((t, w) => t + w.outT, 0);
  root.innerHTML = U.band({ title: 'Cash forecast', sub: 'The next eight weeks: what should come in, what has to go out, and what is left each week.',
    acts: `<button class="btn white cn">${B.ic('bank')}Money in the bank today</button>`,
    figs: [{ l: 'In the bank today', v: f.set ? B.kshort(f.start) : 'Not set' }, { l: 'Coming in', v: B.kshort(inSum) }, { l: 'Going out', v: B.kshort(outSum) }, { l: 'In 8 weeks', v: B.kshort(rows.at(-1).bal), hot: rows.at(-1).bal < 0 }] }) + `
  <div class="content">${!f.set ? `<div class="card note-card"><b>Put in today's bank balance</b><p class="muted">The forecast starts from it. Use the total of the business accounts.</p><button class="btn dark cn">${B.ic('bank')}Add the balance</button></div>` : ''}
  ${f.low ? `<div class="card warn-card"><b>Cash could run short in the week of ${E(B.d(f.low.f))}</b><p class="muted">The balance falls to ${B.money(f.low.bal)}. Chasing what clients owe early, or moving a payment, would cover it.</p><a class="btn dark" href="#credit">${B.ic('client')}See who owes</a></div>` : ''}
  <div class="card"><header class="ch"><h2>Week by week</h2><span class="muted">Bars: in and out · line: money left</span></header>
  <div class="cf-chart" role="img" aria-label="Money in, money out and balance for the next eight weeks">
    ${rows.map((w, i) => `<button class="cf-w ${w.bal < 0 ? 'neg' : ''} ${open === i ? 'on' : ''}" data-i="${i}" style="--d:${i * 60}ms"><span class="bars"><i class="in" style="height:${(w.inT / max) * 100}%"></i><i class="out" style="height:${(w.outT / max) * 100}%"></i></span><small>${E(B.d(w.f).replace(/ \d{4}$/, ''))}</small><b class="num">${B.kshort(w.bal)}</b></button>`).join('')}
    <svg class="cf-line" viewBox="0 0 800 100" preserveAspectRatio="none" aria-hidden="true"><line x1="0" x2="800" y1="${y(0)}" y2="${y(0)}" class="zero"/><polyline points="${rows.map((w, i) => `${(i + 0.5) * 100},${y(w.bal)}`).join(' ')}"/></svg>
  </div>
  <div class="age-key"><span><i class="kin"></i>Money in</span><span><i class="kout"></i>Money out</span></div></div>
  <div class="card"><header class="ch"><h2>${open == null ? 'Tap a week to see the details' : `Week of ${E(B.d(rows[open].f))}`}</h2></header>
  ${open == null ? '<p class="muted">Payments marked "maybe" depend on a client paying late bills or on an estimate.</p>' : (() => { const w = rows[open], li = (x, dir) => `<div class="li"><span class="ic">${B.ic(dir === 'in' ? 'cash' : 'receipt')}</span><span class="t"><b>${E(x.what)}</b><span>${E(B.d(x.date))}${x.sure ? '' : ' · maybe'}</span></span><b class="num ${dir === 'in' ? 'pos' : 'neg'}">${dir === 'in' ? '+' : '−'}${B.money(x.amount)}</b></div>`;
    return `<div class="two-col"><div><h3>Coming in · ${B.money(w.inT)}</h3><div class="list">${w.in.map(x => li(x, 'in')).join('') || '<p class="muted">Nothing due.</p>'}</div></div><div><h3>Going out · ${B.money(w.outT)}</h3><div class="list">${w.out.map(x => li(x, 'out')).join('') || '<p class="muted">Nothing due.</p>'}</div></div></div>`; })()}
  </div></div>`;
  U.$$('.cf-w', root).forEach(b => (b.onclick = () => { open = open === +b.dataset.i ? null : +b.dataset.i; B.views.cashflow(root); }));
  U.$$('.cn', root).forEach(b => (b.onclick = async () => {
    const v = await U.dialog({ title: 'Money in the bank today', ok: 'Save', html: `<div class="form"><div class="f wide"><label for="cb">Total in the business accounts (K)</label><input id="cb" inputmode="decimal" value="${E(B.D.settings.cashNow ?? '')}"></div></div>` });
    if (!v) return; B.D.settings.cashNow = v.cb.trim() === '' ? '' : B.n(v.cb); B.save(); B.log('Bank balance for the forecast updated'); U.toast('Saved'); B.views.cashflow(root);
  }));
};

})();