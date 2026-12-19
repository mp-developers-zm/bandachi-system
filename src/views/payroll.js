/* views/payroll */
(()=>{
/* Payroll: the admin puts in salaries, the system works out every deduction and contribution, then lists exactly what to pay and to whom */
const U = B.ui, E = B.esc, C = B.calc;
let month = '';
const runOf = m => B.D.payroll.find(r => r.month === m);
const userOf = st => B.D.users.find(u => u.staff === st);
const linesNow = m => B.D.staff.filter(s => !s.left).map(s => ({ staff: s.id, ...C.pay(s), days: userOf(s.id) ? B.att.month(userOf(s.id).id, m) : null }));
const dueTag = (b, paid) => paid ? U.pill('Paid ' + B.d(paid), 'ok') : B.daysTo(b.due) < 0 ? U.pill(`Overdue since ${B.d(b.due)}`, 'bad') : U.pill(`Due ${B.d(b.due)}`, B.daysTo(b.due) <= 7 ? 'warn' : 'blue');

// enter or change everyone's salary on one sheet, with take-home worked out as you type
B.salarySheet = after => {
  const st = B.D.staff.filter(s => !s.left), cell = (s, k) => `<input inputmode="decimal" data-s="${s.id}" data-k="${k}" value="${B.n(s[k]) || ''}" placeholder="0" aria-label="${k} for ${E(s.name)}">`;
  const sh = U.sheet({ title: 'Salaries', wide: true, body: `<p class="muted" style="margin-top:0">Type each person's monthly pay in kwacha. PAYE, NAPSA, NHIMA and take-home update as you type.</p>
    <div class="tw sal"><table><thead><tr><th>Name</th><th class="r">Basic</th><th class="r">Housing</th><th class="r">Transport</th><th class="r">Other</th><th class="r">Take-home</th></tr></thead><tbody>${st.map(s => `<tr><td><b>${E(s.name)}</b><span class="sub">${E(s.role)}</span></td><td>${cell(s, 'basic')}</td><td>${cell(s, 'housing')}</td><td>${cell(s, 'transport')}</td><td>${cell(s, 'other')}</td><td class="r num th" data-s="${s.id}">${B.money(C.pay(s).net)}</td></tr>`).join('')}</tbody></table></div>`,
    foot: `<span class="sp"></span><button class="btn cancel">Cancel</button><button class="btn dark save">Save salaries</button>` });
  const draft = Object.fromEntries(st.map(s => [s.id, { ...s }]));
  U.$$('input', sh.el).forEach(i => (i.oninput = () => { draft[i.dataset.s][i.dataset.k] = B.n(i.value); const o = U.$(`.th[data-s="${i.dataset.s}"]`, sh.el); o.textContent = B.money(C.pay(draft[i.dataset.s]).net); }));
  U.$('.cancel', sh.el).onclick = sh.close;
  U.$('.save', sh.el).onclick = () => { st.forEach(s => ['basic', 'housing', 'transport', 'other'].forEach(k => (s[k] = draft[s.id][k]))); B.save(); B.log('Salaries updated'); sh.close(); U.toast('Salaries saved'); after(); };
};

const payslip = (run, line) => {
  const html = B.doc('payslip', { run, line, staff: B.get('staff', line.staff) });
  const sh = U.sheet({ title: `Payslip, ${B.name('staff', line.staff)}`, wide: true, body: B.docView(html), foot: `<span class="sp"></span><button class="btn dark pr">${B.ic('print')}Print or PDF</button>` });
  requestAnimationFrame(() => B.fitDoc(U.$('.docwrap', sh.el)));
  U.$('.pr', sh.el).onclick = () => B.print(html);
};

const markPaid = (run, key, label, amount, cat, again) => {
  (run.paid = run.paid || {})[key] = B.today();
  B.put('expenses', { date: B.today(), division: 'Admin', cat, amount, payee: label, note: `Payroll ${B.monthName(run.month)}`, receipt: '', payroll: run.id, pkey: key });
  B.log(`${label} paid for ${B.monthName(run.month)}`); B.save(); again();
};

B.views.payroll = root => {
  const again = () => B.views.payroll(root), months = C.months(6);
  if (!month || !months.includes(month)) month = [...months].reverse().find(m => !runOf(m)) || months.at(-1);
  const run = runOf(month), lines = run ? run.lines : linesNow(month), dues = C.dues(run || { month, lines });
  const tot = k => B.round(lines.reduce((s, l) => s + B.n(typeof k === 'function' ? k(l) : l[k]), 0));
  const left = run ? [...dues.people, ...dues.bodies.filter(b => !b.yearly)].filter(x => !(run.paid || {})[x.key]) : [];
  root.innerHTML = U.band({ title: 'Payroll', sub: 'Put in each person\'s salary once. Bandachi works out PAYE, NAPSA, NHIMA, the skills levy and workers\' compensation, then lists exactly what to pay each person and each office.',
    acts: B.isAdmin() ? `<button class="btn white sal">${B.ic('edit')}Enter salaries</button>` : '',
    figs: [{ l: 'Take-home to staff', v: B.kshort(tot('net')), s: `${lines.length} people` }, { l: 'To ZRA, NAPSA, NHIMA', v: B.kshort(dues.bodies.filter(b => !b.yearly).reduce((s, b) => s + b.amount, 0)), s: 'staff and company shares' }, { l: 'Still to pay', v: run ? String(left.length) : '—', s: run ? (left.length ? 'payments left' : 'all paid') : 'not run yet', hot: run && left.length > 0 }] }) + `
  <div class="content"><div class="card"><div class="tools"><div class="chips">${months.map(m => `<button class="chip ${m === month ? 'on' : ''}" data-m="${m}">${B.monthName(m).replace(/ \d+$/, '')}${runOf(m) ? '' : ' ·'}</button>`).join('')}</div><span class="sp"></span>${!run ? `<button class="btn pri run">${B.ic('check')}Run payroll for ${B.monthName(month)}</button>` : `<button class="btn ghost cp">${B.ic('copy')}Copy payment list</button>`}</div>
  ${!run ? `<p class="note">This is a preview from today's salaries and check-ins. Running it fixes the figures for ${B.monthName(month)} and makes the payment list.</p>` : ''}
  ${U.table([{ l: 'Name', v: l => `<b>${E(B.name('staff', l.staff))}</b><span class="sub">${l.days ? `${l.days.present} days in · ${l.days.late} late · ${l.days.absent} absent` : ''}</span>` }, { l: 'Gross', r: 1, v: l => B.money(l.gross) }, { l: 'PAYE', r: 1, v: l => B.money(l.paye) }, { l: 'NAPSA', r: 1, v: l => B.money(l.napsa) }, { l: 'NHIMA', r: 1, v: l => B.money(l.nhima) }, { l: 'Take-home', r: 1, v: l => `<b>${B.money(l.net)}</b>` }], lines.map(l => ({ ...l, id: l.staff })))}
  <div class="totals" style="margin-top:10px"><span>Gross ${B.money(tot('gross'))}</span><span>Company also pays ${B.money(tot(l => (l.er?.napsa || 0) + (l.er?.nhima || 0) + (l.er?.sdl || 0) + (l.er?.wcf || 0)))}</span><span>Total cost ${B.money(tot('cost'))}</span></div></div>
  ${run ? `<div class="grid2"><div class="card"><header><h2>Pay these people</h2></header><div class="list">${dues.people.map(p => { const s = B.get('staff', p.staff) || {}, paid = run.paid?.[p.key]; return `<div class="li"><span class="ic ${paid ? 'ok' : ''}">${B.ic(paid ? 'check' : 'cash')}</span><span class="t"><b>${E(s.name)} · ${B.money(p.amount)}</b><span>${s.accNo ? `${E(s.bank)} ${E(s.branch)} · ${E(s.accNo)}` : 'Bank details not added yet'}</span></span><span class="end">${paid ? U.pill('Paid', 'ok') : `<button class="btn sm dark mp" data-k="${p.key}">Mark paid</button>`}</span></div>`; }).join('')}</div></div>
  <div class="card"><header><h2>Pay these offices</h2></header><div class="list">${dues.bodies.map(b => `<div class="li"><span class="ic">${B.ic('shield')}</span><span class="t"><b>${E(b.who)} · ${B.money(b.amount)}</b><span>${E(b.what)}</span><span style="margin-top:4px">${dueTag(b, run.paid?.[b.key])}</span></span><span class="end">${run.paid?.[b.key] ? '' : `<button class="btn sm dark mp" data-k="${b.key}">Mark paid</button>`}</span></div>`).join('')}</div>
  <p class="muted" style="font-size:12.5px">Rates in use: PAYE 2026 bands, NAPSA ${B.D.settings.napsaRate}% each side up to ${B.money(B.D.settings.napsaCeiling, 0)}, NHIMA ${B.D.settings.nhimaRate}% each side of basic, skills levy ${B.D.settings.sdlRate}%, workers' compensation ${B.D.settings.wcfRate}%. Change them in Settings when ZRA or the funds announce new ones.</p></div></div>` : ''}</div>`;
  U.$$('[data-m]', root).forEach(b => (b.onclick = () => { month = b.dataset.m; again(); }));
  U.rowClicks(root, id => { const l = lines.find(x => x.staff === id); if (run) payslip(run, l); else U.toast('Run payroll first to make payslips'); });
  U.$('.sal', root)?.addEventListener('click', () => B.salarySheet(again));
  U.$('.run', root)?.addEventListener('click', async e => {
    const btn = e.currentTarget;
    if (!(await U.dialog({ title: `Run payroll for ${B.monthName(month)}?`, text: `Take-home ${B.money(tot('net'))} for ${lines.length} people. The figures are fixed after this, so check the salaries first.`, ok: 'Run payroll' }))) return;
    B.put('payroll', { month, date: `${month}-26`, lines, locked: true, paid: {} }); B.log(`Payroll run for ${B.monthName(month)}`); U.confetti(btn); again(); U.toast('Payroll run. The payment list is ready.');
  });
  U.$$('.mp', root).forEach(b => (b.onclick = () => {
    const k = b.dataset.k, p = dues.people.find(x => x.key === k), o = dues.bodies.find(x => x.key === k);
    p ? markPaid(run, k, B.name('staff', p.staff), p.amount, 'Salaries', again) : markPaid(run, k, `${o.who}: ${o.what}`, o.amount, 'Statutory payments', again);
  }));
  U.$('.cp', root)?.addEventListener('click', () => U.copy([`Bandachi payroll, ${B.monthName(month)}`, '', 'Staff:', ...dues.people.map(p => { const s = B.get('staff', p.staff) || {}; return `${s.name}: K${B.fmt(p.amount)} to ${s.accNo ? `${s.bank} ${s.accNo}` : 'bank details missing'}`; }), '', 'Offices:', ...dues.bodies.map(b => `${b.who} (${b.what}): K${B.fmt(b.amount)}, due ${B.d(b.due)}`)].join('\n'), 'Payment list copied'));
};

})();