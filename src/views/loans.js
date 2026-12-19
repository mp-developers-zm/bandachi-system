/* views/loans */
(()=>{
/* Loans and asset finance (e.g. truck loans): monthly instalment, payments split into principal and interest, what is still owed */
const U = B.ui, E = B.esc, L = B.logi;
const FIELDS = [
  { k: 'lender', l: 'Lender', req: true }, { k: 'purpose', l: 'What it paid for', ph: 'e.g. Two Howo tippers' }, { k: 'principal', l: 'Amount borrowed (K)', t: 'num', req: true },
  { k: 'rate', l: 'Interest per year (%)', t: 'num', req: true }, { k: 'months', l: 'Months to repay', t: 'num', req: true }, { k: 'start', l: 'Date received', t: 'date', req: true, d: B.today() },
  { k: 'emiSet', l: 'Monthly instalment the lender gave you (K)', t: 'num', hint: 'Leave empty to work it out from the rate and months.' }, { k: 'account', l: 'Account or loan number' }, { k: 'notes', l: 'Notes', t: 'area', wide: true }
];

const pay = async (l, again) => {
  const s = L.loanState(l), interest = B.round(s.out * B.n(l.rate) / 1200), principal = B.round(Math.min(s.out, Math.max(0, s.emi - interest)));
  const v = await U.dialog({ title: `Pay ${l.lender}`, ok: 'Record payment', html: `<div class="form"><div class="f"><label for="lP">Principal (K)</label><input id="lP" inputmode="decimal" value="${principal}"></div><div class="f"><label for="lI">Interest (K)</label><input id="lI" inputmode="decimal" value="${interest}"></div><div class="f"><label for="lD">Date paid</label><input id="lD" type="date" value="${B.today()}"></div></div><p class="faint">Use the split on the lender's statement if it differs.</p>` });
  if (!v) return; const p = B.n(v.lP), i = B.n(v.lI);
  if (p < 0 || i < 0 || p + i <= 0 || p > s.out + 0.005) return U.toast(`Principal can be up to ${B.money(s.out)}.`);
  l.pays = l.pays || []; l.pays.push({ date: v.lD || B.today(), principal: p, interest: i });
  B.put('expenses', { date: v.lD || B.today(), division: 'Admin', cat: 'Loan repayments', amount: B.round(p + i), payee: l.lender, note: `${l.purpose || 'Loan'}: principal ${B.money(p)}, interest ${B.money(i)}`, receipt: '' });
  B.log(`Loan payment to ${l.lender}: ${B.money(p + i)}`); U.toast('Payment recorded'); again();
};

const openLoan = (id, again) => {
  const l = B.get('loans', id); if (!l) return; const s = L.loanState(l), pct = B.n(l.principal) ? (B.n(l.principal) - s.out) / B.n(l.principal) : 0;
  const sh = U.sheet({ title: `${l.lender} · ${l.purpose || 'Loan'}`, wide: true, body: `<div class="mini-figs"><div><b>${B.money(s.out)}</b>Still owed</div><div><b>${B.money(s.emi)}</b>Each month</div><div><b>${s.k} of ${B.fmt(l.months, 0)}</b>Paid</div><div><b class="${s.late ? 'neg' : ''}">${s.due ? B.d(s.due) : 'Done'}</b>Next due</div></div>
    <div class="bar" style="margin:14px 0"><i style="width:${Math.round(pct * 100)}%"></i></div>
    ${U.dl([['Borrowed', `${B.money(l.principal)} on ${B.d(l.start)}`], ['Interest', `${B.fmt(l.rate)}% a year`], ['Account', E(l.account || '—')], ['Paid so far', `${B.money(s.paid)} (interest ${B.money((l.pays || []).reduce((t, p) => t + B.n(p.interest), 0))})`], l.notes && ['Notes', E(l.notes)]])}
    <h3 class="tv-h">Payments</h3><div class="tv-list">${(l.pays || []).slice().reverse().map(p => `<div><span>${B.d(p.date)}</span><b>${B.money(B.n(p.principal) + B.n(p.interest))}</b><small>principal ${B.money(p.principal)} · interest ${B.money(p.interest)}</small></div>`).join('') || '<p class="muted">None yet.</p>'}</div>`,
    foot: `<button class="btn ghost ed">${B.ic('edit')}Edit</button><span class="sp"></span>${s.out > 0 ? `<button class="btn pri py">${B.ic('cash')}Record payment</button>` : ''}` });
  U.$('.ed', sh.el).onclick = () => { sh.close(); U.edit({ title: 'Edit loan', fields: FIELDS, rec: l, coll: 'loans', wide: true, onSave: again }); };
  const p = U.$('.py', sh.el); if (p) p.onclick = () => { sh.close(); pay(l, () => { again(); openLoan(id, again); }); };
};

B.views.loans = (root, arg) => {
  const again = () => B.views.loans(root), rows = B.D.loans.map(l => ({ ...l, _s: L.loanState(l) })), live = rows.filter(l => l._s.out > 0);
  root.innerHTML = U.band({ title: 'Loans', sub: 'Money borrowed, the monthly instalment and what is still owed. A late instalment shows in Checks.', acts: `<button class="btn white add">${B.ic('plus')}Add a loan</button>`,
    figs: [{ l: 'Still owed', v: B.kshort(live.reduce((t, l) => t + l._s.out, 0)) }, { l: 'Instalments a month', v: B.kshort(live.reduce((t, l) => t + l._s.emi, 0)) }, { l: 'Late', v: String(live.filter(l => l._s.late).length), hot: live.some(l => l._s.late) }, { l: 'Loans running', v: String(live.length) }] }) + `
  <div class="content"><div class="card">${U.table([{ l: 'Lender', v: l => `<b>${E(l.lender)}</b><span class="sub">${E(l.purpose || '')}</span>` }, { l: 'Borrowed', r: 1, v: l => B.money(l.principal) }, { l: 'Each month', r: 1, v: l => B.money(l._s.emi) }, { l: 'Still owed', r: 1, v: l => B.money(l._s.out) }, { l: 'Next due', v: l => l._s.due ? B.d(l._s.due) : '—' }, { l: '', v: l => l._s.out <= 0 ? U.pill('Paid off', 'ok') : l._s.late ? U.pill('Late', 'bad') : U.pill('On track', 'blue') }], rows, 'No loans recorded.')}</div></div>`;
  U.rowClicks(root, id => openLoan(id, again));
  U.$('.add', root).onclick = () => U.edit({ title: 'Add a loan', fields: FIELDS, coll: 'loans', wide: true, onSave: (o, isNew) => { if (o && isNew) { o.pays = []; B.save(); } again(); } });
  if (arg && B.get('loans', arg)) openLoan(arg, again);
};

})();