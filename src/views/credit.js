/* views/credit */
(()=>{
/* Credit control: who owes what and how late, each client's credit limit, and a statement of account
   on the letterhead with a ready reminder message */
const U = B.ui, E = B.esc, X = B.x;
let sort = 'owed';

const reminder = (c, s) => `Good day ${c.contact || c.name},\n\nPlease find your statement from Bandachi Enterprises Limited. The balance is ${B.money(s.total)}${s.oldest > 0 ? `, of which ${B.money(s.total - s.now)} is past due` : ''}.\n\nPayment can be made to ${B.D.settings.bank}, account ${B.D.settings.accNo}. Thank you for your business.\n\n${B.D.settings.preparedBy}\nBandachi Enterprises Limited`;

const openStatement = c => {
  const from = B.addDays(B.today(), -90), st = X.statement(c.id, from), a = X.creditState(c);
  const html = B.doc('statement', { client: c, from, st, ages: a });
  const sh = U.sheet({ title: `Statement · ${c.name}`, wide: true, body: B.docView(html),
    foot: `<button class="btn ghost lim">${B.ic('edit')}Credit limit</button><span class="sp"></span><button class="btn wa">${B.ic('whats')}Copy reminder</button><button class="btn dark pr">${B.ic('print')}Print or PDF</button>` });
  const fit = () => B.fitDoc(U.$('.docwrap', sh.el)); requestAnimationFrame(fit);
  U.$('.pr', sh.el).onclick = () => B.print(html);
  U.$('.wa', sh.el).onclick = () => { U.copy(reminder(c, a), 'Reminder copied. Paste it into WhatsApp or an email with the statement.'); B.log(`Statement reminder prepared for ${c.name}`); };
  U.$('.lim', sh.el).onclick = () => { sh.close(); setLimit(c); };
};
const setLimit = async c => {
  const v = await U.dialog({ title: `Credit limit for ${c.name}`, ok: 'Save', html: `<div class="form"><div class="f wide"><label for="cl">Most they can owe at once (K)</label><input id="cl" inputmode="decimal" value="${E(c.limit || '')}"><span class="hint">Leave empty for no limit. Going over shows in Checks.</span></div></div>` });
  if (v === false) return; c.limit = v.cl.trim() ? B.n(v.cl) : ''; B.save(); B.log(`Credit limit for ${c.name}: ${c.limit ? B.money(c.limit) : 'none'}`); U.toast('Saved'); B.route();
};

B.views.credit = (root, arg) => {
  const rows = B.D.clients.map(c => ({ ...c, _s: X.creditState(c) })).filter(c => c._s.total > 0.005 || c.limit);
  rows.sort((a, b) => sort === 'late' ? b._s.oldest - a._s.oldest : b._s.total - a._s.total);
  const tot = k => rows.reduce((t, c) => t + c._s[k], 0), over = rows.filter(c => c._s.over).length;
  root.innerHTML = U.band({ title: 'Credit and statements', sub: 'Who owes Bandachi, how late it is, and each client\'s limit. Open a client for their statement.',
    figs: [{ l: 'Owed to Bandachi', v: B.kshort(tot('total')) }, { l: 'Past due', v: B.kshort(tot('total') - tot('now')), hot: tot('total') - tot('now') > 0 }, { l: 'Over 90 days', v: B.kshort(tot('old')), hot: tot('old') > 0 }, { l: 'Over their limit', v: String(over), hot: over > 0 }] }) + `
  <div class="content"><div class="card"><div class="tools">${U.tabs([['owed', 'Most owed'], ['late', 'Most late']], sort)}</div>
  <div class="age-bar" aria-hidden="true">${X.AGES.map(([k], i) => { const v = tot(k), all = tot('total') || 1; return v > 0 ? `<i class="a${i}" style="flex:${v / all}" title="${E(X.AGES[i][1])}: ${B.money(v)}"></i>` : ''; }).join('')}</div>
  <div class="age-key">${X.AGES.map(([k, l], i) => `<span><i class="a${i}"></i>${E(l)} <b>${B.kshort(tot(k))}</b></span>`).join('')}</div>
  ${U.table([{ l: 'Client', v: c => `<b>${E(c.name)}</b><span class="sub">${c._s.oldest > 0 ? `oldest ${c._s.oldest} days late` : 'nothing late'}</span>` },
    { l: 'Owes', r: 1, v: c => B.money(c._s.total) }, { l: 'Past due', r: 1, v: c => B.money(c._s.total - c._s.now) }, { l: 'Over 90 days', r: 1, v: c => c._s.old ? `<span class="neg">${B.money(c._s.old)}</span>` : '—' },
    { l: 'Limit', r: 1, v: c => c._s.limit ? B.money(c._s.limit) : '—' }, { l: '', v: c => c._s.over ? U.pill('Over limit', 'bad') : c._s.limit && c._s.left < c._s.limit * 0.15 ? U.pill('Near limit', 'warn') : c._s.oldest > 30 ? U.pill('Chase', 'warn') : U.pill('Fine', 'ok') }], rows, 'Nobody owes anything.')}</div></div>`;
  U.bindTabs(root, k => { sort = k; B.views.credit(root); });
  U.rowClicks(root, id => openStatement(B.get('clients', id)));
  if (arg && B.get('clients', arg)) openStatement(B.get('clients', arg));
};

})();