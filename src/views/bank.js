/* views/bank */
(()=>{
/* Bank matching: bring in the bank statement (a CSV file from internet banking, or pasted lines),
   and the system pairs each line with the receipt or expense it belongs to. What is left over is what needs a look */
const U = B.ui, E = B.esc, X = B.x;
let tab = 'open';

const importCsv = async (text, again) => {
  const rows = X.parseCsv(text);
  if (!rows.length) return U.dialog({ title: 'Those lines could not be read', text: 'The file needs a header row with a date column, a description, and either an amount or money in and money out columns.', cancel: '', ok: 'OK' });
  const have = new Set(B.D.banklines.map(l => `${l.date}|${B.round(l.amount)}|${l.text}`));
  const fresh = rows.filter(x => !have.has(`${x.date}|${B.round(x.amount)}|${x.text}`));
  fresh.forEach(x => B.put('banklines', { date: x.date, text: x.text, amount: B.round(x.amount) }));
  const found = X.matchBank();
  B.log(`Bank statement brought in: ${fresh.length} new lines, ${found} matched`);
  again();
  U.success('Statement brought in', `${fresh.length} new lines (${rows.length - fresh.length} already here). ${found} matched by themselves.`);
};

const pick = async (l, again) => {
  const amt = B.n(l.amount), inn = amt > 0;
  const opts = inn ? B.D.invoices.filter(i => !i.void && B.calc.balance(i) > 0.005).map(i => [`inv:${i.id}`, `${i.no} · ${B.name('clients', i.client)} · owes ${B.money(B.calc.balance(i))}`]) : [];
  const v = await U.dialog({ title: `${inn ? 'Money in' : 'Money out'}: ${B.money(Math.abs(amt))}`, ok: 'Save', html: `<p class="muted" style="margin-top:0">${E(l.text || 'No description')} · ${E(B.d(l.date))}</p><div class="form"><div class="f wide"><label for="bk">What was it?</label><select id="bk">
    ${inn ? `${opts.map(([k, t]) => `<option value="${E(k)}">Payment of ${E(t)}</option>`).join('')}<option value="other_in">Other money in (not a client payment)</option>` : `<option value="charges">Bank charges</option><option value="exp">Another expense</option>`}<option value="skip">Leave it out of matching</option></select></div>
    ${inn ? '' : '<div class="f wide"><label for="bp">Paid to</label><input id="bp"></div>'}</div>` });
  if (!v) return;
  if (v.bk.startsWith('inv:')) { const iv = B.get('invoices', v.bk.slice(4)); const p = B.put('payments', { no: 'RCT-' + B.next('receipt'), invoice: iv.id, date: l.date, method: 'Bank transfer', amount: B.round(amt), ref: (l.text || '').slice(0, 40) }); l.link = 'payments:' + p.id; B.log(`Receipt ${p.no} recorded from the bank statement`); }
  else if (v.bk === 'charges' || v.bk === 'exp') { const e = B.put('expenses', { date: l.date, division: 'Admin', cat: v.bk === 'charges' ? 'Bank charges' : 'Other', amount: Math.abs(amt), payee: v.bp || (v.bk === 'charges' ? B.D.settings.bank : l.text), note: `From bank statement: ${l.text || ''}`, receipt: 'Bank statement' }); l.link = 'expenses:' + e.id; B.log(`Expense recorded from the bank statement: ${B.money(Math.abs(amt))}`); }
  else if (v.bk === 'other_in') { l.other = true; l.skip = true; }
  else l.skip = true;
  B.save(); again();
};

B.views.bank = (root) => {
  const again = () => B.views.bank(root), lines = [...B.D.banklines].sort((a, b) => b.date.localeCompare(a.date));
  const open = lines.filter(l => !l.link && !l.skip), done = lines.filter(l => l.link || l.skip), nb = X.notBanked();
  const pct = lines.length ? Math.round((done.length / lines.length) * 100) : 0;
  const shown = tab === 'open' ? open : tab === 'done' ? done : [];
  root.innerHTML = U.band({ title: 'Bank matching', sub: 'Bring in the bank statement and every line finds its receipt or expense. Only the leftovers need you.', acts: `<label class="btn white">${B.ic('doc')}Bring in a statement<input type="file" accept=".csv,text/csv,text/plain" class="csv" hidden></label>`,
    figs: [{ l: 'Matched', v: `${pct}%` }, { l: 'Lines to look at', v: String(open.length), hot: open.length > 0 }, { l: 'Receipts not seen in the bank', v: String(nb.length), hot: nb.length > 0 }, { l: 'Statement up to', v: lines[0] ? B.d(lines[0].date) : '—' }] }) + `
  <div class="content"><div class="card"><div class="tools">${U.tabs([['open', `To look at (${open.length})`], ['done', 'Matched'], ['missing', `Not in the bank (${nb.length})`]], tab)}<span class="sp"></span><button class="btn ghost sm paste">${B.ic('copy')}Paste lines</button><button class="btn ghost sm rm">${B.ic('sync')}Match again</button></div>
  <div class="bar" style="margin:4px 0 14px"><i style="width:${pct}%"></i></div>
  ${tab === 'missing' ? U.table([{ l: 'Receipt', v: p => `<b>${E(p.no)}</b><span class="sub">${E(B.name('clients', B.get('invoices', p.invoice)?.client))}</span>` }, { l: 'Date', v: p => B.d(p.date) }, { l: 'Amount', r: 1, v: p => B.money(p.amount) }, { l: '', v: p => `${U.pill('Check with the bank', 'warn')}<span class="sub">${E(p.method || '')} ${E(p.ref || '')}</span>` }], nb, 'Every bank receipt shows on the statement.')
    : U.table([{ l: 'Date', v: l => B.d(l.date) }, { l: 'On the statement', v: l => `<b>${E(l.text || '—')}</b>` }, { l: 'Amount', r: 1, v: l => `<span class="${l.amount < 0 ? 'neg' : 'pos'}">${B.money(l.amount)}</span>` },
      { l: 'In the system', v: l => { const m = X.linked(l); return m?.rec ? `${U.pill('Matched', 'ok')}<span class="sub">${E(m.c === 'payments' ? `Receipt ${m.rec.no}` : `${m.rec.cat} · ${m.rec.payee || ''}`)}</span>` : l.skip ? U.pill(l.other ? 'Other money in' : 'Left out', '') : `<button class="btn sm ghost pk" data-id="${E(l.id)}">What was it?</button>`; } }], shown, tab === 'open' ? 'Nothing left to look at.' : 'Nothing matched yet.')}</div></div>`;
  U.bindTabs(root, k => { tab = k; again(); });
  U.$$('.pk', root).forEach(b => (b.onclick = e => { e.stopPropagation(); pick(B.get('banklines', b.dataset.id), again); }));
  U.$('.csv', root).onchange = async e => { const f = e.target.files[0]; if (!f) return; if (f.size > 3e6) return U.toast('That file is too big'); importCsv(await f.text(), again); };
  U.$('.paste', root).onclick = async () => { const v = await U.dialog({ title: 'Paste statement lines', ok: 'Bring them in', html: '<p class="muted" style="margin-top:0">Copy the lines from internet banking, with the header row: Date, Description, Amount.</p><textarea id="bt" style="width:100%;min-height:180px"></textarea>' }); if (v && v.bt.trim()) importCsv(v.bt, again); };
  U.$('.rm', root).onclick = () => { const n = X.matchBank(); U.toast(n ? `${n} more matched` : 'Nothing new to match'); again(); };
};

})();