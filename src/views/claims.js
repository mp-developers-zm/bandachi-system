/* views/claims */
(()=>{
/* Expense claims and petty cash: anyone asks to be paid back for work spending (with the slip),
   the admin approves or turns it down, the accountant pays it from petty cash or the bank, and it lands in Expenses */
const U = B.ui, E = B.esc, X = B.x, L = B.logi;
const CATS = ['Fuel', 'Meals', 'Transport', 'Airtime', 'Office', 'Repairs', 'Border and permits', 'Other'];
let tab = 'claims';

const newClaim = again => {
  let slip = null;
  const sh = U.sheet({ title: 'Claim money back', body: `<div class="form"><div class="f"><label for="cm_a">Amount (K) *</label><input id="cm_a" inputmode="decimal"></div><div class="f"><label for="cm_c">Type</label><select id="cm_c">${CATS.map(c => `<option>${c}</option>`).join('')}</select></div>
    <div class="f wide"><label for="cm_w">What it was for *</label><input id="cm_w" placeholder="e.g. Fuel for the site visit to Chingola"></div><div class="f"><label for="cm_d">Date spent</label><input id="cm_d" type="date" value="${B.today()}"></div>
    <div class="f"><label>Slip or receipt</label><label class="btn ghost up">${B.ic('doc')}<span>Add a photo</span><input type="file" accept="image/*,application/pdf" hidden></label></div></div>`,
    foot: `<span class="sp"></span><button class="btn cancel">Cancel</button><button class="btn dark sv">Send claim</button>` });
  U.$('.up input', sh.el).onchange = async e => { try { slip = await L.readFile(e.target.files[0]); U.$('.up span', sh.el).textContent = slip.name; } catch (err) { U.toast(err.message); } };
  U.$('.cancel', sh.el).onclick = sh.close;
  U.$('.sv', sh.el).onclick = () => {
    const amount = B.n(U.$('#cm_a', sh.el).value), what = U.$('#cm_w', sh.el).value.trim();
    if (!(amount > 0)) return U.shake(U.$('#cm_a', sh.el).closest('.f')); if (!what) return U.shake(U.$('#cm_w', sh.el).closest('.f'));
    const c = B.put('claims', { no: 'CL-' + B.pad(B.next('claim'), 4), date: U.$('#cm_d', sh.el).value || B.today(), by: B.session, amount, cat: U.$('#cm_c', sh.el).value, what, slip, status: 'Waiting' });
    B.log(`Claim ${c.no} sent for ${B.money(amount)}`); sh.close(); again(); U.success('Claim sent', 'The admin gets it to approve. You can see where it is here.');
  };
};

const openClaim = (id, again) => {
  const c = B.get('claims', id); if (!c) return; const admin = B.isAdmin(), payer = B.can('expenses') && (B.sees('finance') || admin);
  const sh = U.sheet({ title: `${c.no} · ${B.money(c.amount)}`, body: `${U.dl([['From', E(B.name('users', c.by))], ['For', E(c.what)], ['Type', E(c.cat)], ['Spent on', B.d(c.date)], ['Where it is', U.pill(c.status, c.status === 'Paid' ? 'ok' : c.status === 'Approved' ? 'blue' : c.status === 'Turned down' ? 'bad' : 'warn')], c.why && ['Reason', E(c.why)], c.paidOn && ['Paid', `${B.d(c.paidOn)} · ${E(c.how || '')}`]])}${c.slip ? `<button class="btn ghost sl" style="margin-top:12px">${B.ic('doc')}See the slip</button>` : '<p class="muted">No slip added.</p>'}`,
    foot: `<span class="sp"></span>${admin && c.status === 'Waiting' ? `<button class="btn ghost no">Turn down</button><button class="btn pri ok">${B.ic('check')}Approve</button>` : ''}${payer && c.status === 'Approved' ? `<button class="btn ghost pb">Paid by bank</button><button class="btn pri pc">${B.ic('cash')}Pay from petty cash</button>` : ''}` });
  U.$('.sl', sh.el)?.addEventListener('click', () => B.viewFile(c.slip, `Slip for ${c.no}`));
  U.$('.ok', sh.el)?.addEventListener('click', () => { c.status = 'Approved'; c.okBy = B.session; c.okOn = B.today(); B.save(); B.log(`Claim ${c.no} approved`); sh.close(); again(); U.toast('Approved. The accountant can pay it now.'); });
  U.$('.no', sh.el)?.addEventListener('click', async () => { const v = await U.dialog({ title: `Turn down ${c.no}?`, ok: 'Turn down', danger: true, html: '<div class="form"><div class="f wide"><label for="cw">Why (they will see this)</label><input id="cw"></div></div>' }); if (!v) return; c.status = 'Turned down'; c.why = v.cw; B.save(); B.log(`Claim ${c.no} turned down`); sh.close(); again(); });
  const pay = how => {
    if (how === 'Petty cash' && X.pettyBal() < B.n(c.amount)) return U.toast(`Petty cash has only ${B.money(X.pettyBal())}. Top it up first.`);
    c.status = 'Paid'; c.paidOn = B.today(); c.how = how;
    if (how === 'Petty cash') B.put('petty', { date: B.today(), kind: 'out', amount: B.n(c.amount), what: `Claim ${c.no} · ${c.what}`, claim: c.id });
    B.put('expenses', { date: c.date, division: 'Admin', cat: c.cat, amount: B.n(c.amount), payee: B.name('users', c.by), note: `Claim ${c.no}: ${c.what}`, receipt: c.slip ? `Slip with claim ${c.no}` : '', claim: c.id });
    B.log(`Claim ${c.no} paid, ${how.toLowerCase()}`); const btn = U.$('.pc', sh.el) || U.$('.pb', sh.el); U.confetti(btn); setTimeout(() => { sh.close(); again(); }, 300);
  };
  U.$('.pc', sh.el)?.addEventListener('click', () => pay('Petty cash'));
  U.$('.pb', sh.el)?.addEventListener('click', () => pay('Bank transfer'));
};

const pettyMove = async (kind, again) => {
  const v = await U.dialog({ title: kind === 'in' ? 'Put money in petty cash' : 'Spend from petty cash', ok: 'Save', html: `<div class="form"><div class="f"><label for="pa">Amount (K)</label><input id="pa" inputmode="decimal"></div><div class="f"><label for="pw">${kind === 'in' ? 'From' : 'For'}</label><input id="pw" placeholder="${kind === 'in' ? 'e.g. Cash from bank' : 'e.g. Airtime for drivers'}"></div></div>` });
  if (!v || !(B.n(v.pa) > 0)) return;
  if (kind === 'out' && B.n(v.pa) > X.pettyBal()) return U.toast('That is more than is in the box.');
  B.put('petty', { date: B.today(), kind, amount: B.n(v.pa), what: v.pw || (kind === 'in' ? 'Top-up' : 'Spending') });
  if (kind === 'out') B.put('expenses', { date: B.today(), division: 'Admin', cat: 'Petty cash', amount: B.n(v.pa), payee: v.pw || 'Petty cash', note: 'Paid from petty cash', receipt: '' });
  B.log(`Petty cash ${kind === 'in' ? 'top-up' : 'spending'} ${B.money(v.pa)}`); again();
};

B.views.claims = (root, arg) => {
  const again = () => B.views.claims(root), all = B.isAdmin() || B.can('expenses'), money = all && (B.isAdmin() || B.sees('finance'));
  const list = [...B.D.claims].filter(c => all || c.by === B.session).sort((a, b) => b.date.localeCompare(a.date));
  const waiting = list.filter(c => c.status === 'Waiting'), approved = list.filter(c => c.status === 'Approved');
  if (!money && tab === 'petty') tab = 'claims';
  root.innerHTML = U.band({ title: all ? 'Claims and petty cash' : 'My claims', sub: all ? 'Money staff spent for work, waiting for approval or payment, and the petty cash box.' : 'Ask to be paid back for money you spent on work. Add a photo of the slip.', acts: `<button class="btn white add">${B.ic('plus')}Claim money back</button>`,
    figs: [{ l: 'Waiting for approval', v: String(waiting.length), hot: waiting.length > 0 }, { l: 'Approved, to pay', v: B.kshort(approved.reduce((t, c) => t + B.n(c.amount), 0)) }, ...(money ? [{ l: 'In petty cash', v: B.kshort(X.pettyBal()), hot: X.pettyBal() < B.n(B.D.settings.pettyMin || 1000) }] : []), { l: 'Paid this month', v: B.kshort(list.filter(c => c.status === 'Paid' && B.month(c.paidOn) === B.month(B.today())).reduce((t, c) => t + B.n(c.amount), 0)) }] }) + `
  <div class="content"><div class="card">${money ? `<div class="tools">${U.tabs([['claims', 'Claims'], ['petty', 'Petty cash book']], tab)}${tab === 'petty' ? '<span class="sp"></span><button class="btn ghost sm pin">Put money in</button><button class="btn ghost sm pout">Spend</button>' : ''}</div>` : ''}
  ${tab === 'claims' ? U.table([{ l: 'Claim', v: c => `<b>${E(c.no)} · ${E(c.what)}</b><span class="sub">${E(B.name('users', c.by))} · ${E(c.cat)}</span>` }, { l: 'Spent on', v: c => B.d(c.date) }, { l: 'Amount', r: 1, v: c => B.money(c.amount) }, { l: '', v: c => U.pill(c.status, c.status === 'Paid' ? 'ok' : c.status === 'Approved' ? 'blue' : c.status === 'Turned down' ? 'bad' : 'warn') }], list, 'No claims yet.')
    : (() => { let bal = 0; const rows = [...B.D.petty].sort((a, b) => a.date.localeCompare(b.date)).map(m => ({ ...m, _b: (bal += m.kind === 'in' ? B.n(m.amount) : -B.n(m.amount)) })).reverse(); return U.table([{ l: 'Date', v: m => B.d(m.date) }, { l: 'What', v: m => E(m.what) }, { l: 'In', r: 1, v: m => m.kind === 'in' ? B.money(m.amount) : '' }, { l: 'Out', r: 1, v: m => m.kind === 'out' ? B.money(m.amount) : '' }, { l: 'Left', r: 1, v: m => `<b>${B.money(m._b)}</b>` }], rows, 'Nothing in the petty cash book yet.'); })()}</div></div>`;
  U.bindTabs(root, k => { tab = k; again(); });
  if (tab === 'claims') U.rowClicks(root, id => openClaim(id, again));
  U.$('.add', root).onclick = () => newClaim(again);
  U.$('.pin', root)?.addEventListener('click', () => pettyMove('in', again));
  U.$('.pout', root)?.addEventListener('click', () => pettyMove('out', again));
  if (arg && B.get('claims', arg)) openClaim(arg, again);
};

})();