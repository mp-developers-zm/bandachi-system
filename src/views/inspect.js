/* views/inspect */
(()=>{
/* Truck checks: the driver's walk-round before a trip, done on a phone in a minute, even with no signal.
   A failed safety item marks the truck not fit to drive until someone fixes it */
const U = B.ui, E = B.esc, X = B.x;

const form = (again, truckId) => {
  const me = B.me(), myStaff = me?.staff, trucks = B.D.trucks.filter(t => t.type !== 'Trailer');
  const tr = B.get('trucks', truckId) || trucks.find(t => t.driver === myStaff) || trucks[0];
  const sh = U.sheet({ title: 'Truck check before the trip', body: `<div class="form"><div class="f"><label for="ix_t">Truck</label><select id="ix_t">${trucks.map(t => `<option value="${t.id}" ${t.id === tr?.id ? 'selected' : ''}>${E(t.reg)} · ${E(t.model || '')}</option>`).join('')}</select></div>
    <div class="f"><label for="ix_o">Km reading</label><input id="ix_o" inputmode="numeric" value="${E(tr?.odo || '')}"></div></div>
    <p class="muted" style="margin:14px 0 6px">Tap each item: once for OK, twice for a problem. Items marked <b>safety</b> stop the truck if they fail.</p>
    <div class="ix-list">${X.CHECKS.map(([k, l, crit]) => `<button class="ix" data-k="${k}" data-v="" aria-pressed="false"><span class="ixb" aria-hidden="true"></span><span>${E(l)}${crit ? ' <em>safety</em>' : ''}</span><b class="ixs">Not checked</b></button>`).join('')}</div>
    <div class="form" style="margin-top:12px"><div class="f wide"><label for="ix_n">What is wrong (if anything)</label><textarea id="ix_n" placeholder="e.g. Front left tyre cut"></textarea></div></div>`,
    foot: `<button class="btn ghost allok">${B.ic('check')}All OK</button><span class="sp"></span><button class="btn cancel">Cancel</button><button class="btn dark sv">Save check</button>` });
  const set = (b, v) => { b.dataset.v = v; b.setAttribute('aria-pressed', v ? 'true' : 'false'); U.$('.ixs', b).textContent = v === 'ok' ? 'OK' : v === 'fail' ? 'Problem' : 'Not checked'; if (v === 'fail') U.shake(b); };
  U.$$('.ix', sh.el).forEach(b => (b.onclick = () => set(b, b.dataset.v === '' ? 'ok' : b.dataset.v === 'ok' ? 'fail' : '')));
  U.$('.allok', sh.el).onclick = () => U.$$('.ix', sh.el).forEach(b => b.dataset.v !== 'fail' && set(b, 'ok'));
  U.$('.cancel', sh.el).onclick = sh.close;
  U.$('.sv', sh.el).onclick = () => {
    const items = Object.fromEntries(U.$$('.ix', sh.el).map(b => [b.dataset.k, b.dataset.v]));
    const left = X.CHECKS.filter(([k]) => !items[k]); if (left.length) { U.toast(`${left.length} items not checked yet`); return U.shake(U.$(`.ix[data-k="${left[0][0]}"]`, sh.el)); }
    const note = U.$('#ix_n', sh.el).value.trim(), truck = U.$('#ix_t', sh.el).value, odo = B.n(U.$('#ix_o', sh.el).value);
    if (Object.values(items).includes('fail') && !note) { U.toast('Say what is wrong so the workshop knows'); return U.shake(U.$('#ix_n', sh.el).closest('.f')); }
    const now = new Date(), rec = B.put('inspections', { date: B.today(), at: `${B.today()}T${B.pad(now.getHours(), 2)}:${B.pad(now.getMinutes(), 2)}`, truck, driver: myStaff || '', by: me?.id || '', odo, items, note, ...(navigator.onLine === false ? { offline: true } : {}) });
    const t = B.get('trucks', truck); if (t && odo > B.n(t.odo)) { t.odo = odo; B.save(); }
    const st = X.inspState(rec);
    B.log(`Truck check on ${t?.reg}: ${st.fit ? (st.bad.length ? 'defect reported' : 'all OK') : 'not fit to drive'}`);
    sh.close(); again();
    if (!st.fit) U.dialog({ title: `${t?.reg} is not fit to drive`, text: `${st.crit.map(c => c[1]).join(', ')} failed. Tell the workshop and do not drive it until it is fixed.`, cancel: '', ok: 'OK' });
    else U.success(st.bad.length ? 'Saved with a defect' : 'Truck checked', st.bad.length ? 'The workshop can see the problem.' : 'Safe trip.');
  };
};

const openOne = (id, again) => {
  const x = B.get('inspections', id); if (!x) return; const st = X.inspState(x), t = B.get('trucks', x.truck) || {};
  const sh = U.sheet({ title: `${t.reg || 'Truck'} · ${B.d(x.date)}`, body: `${U.dl([['Driver', E(B.name('staff', x.driver) || B.name('users', x.by))], ['Time', E((x.at || '').slice(11) || '—')], ['Km', B.fmt(x.odo, 0)], ['Result', st.fit ? (st.bad.length ? U.pill('Defect', 'warn') : U.pill('All OK', 'ok')) : U.pill('Not fit to drive', 'bad')], x.offline && ['Saved', 'Offline, on the device clock'], x.note && ['Note', E(x.note)], x.fixed && ['Fixed', `${E(B.d(x.fixed))} by ${E(B.name('users', x.fixedBy))}`]])}
    <div class="ix-list ro">${X.CHECKS.map(([k, l]) => `<div class="ix" data-v="${x.items?.[k] || ''}"><span class="ixb"></span><span>${E(l)}</span><b class="ixs">${x.items?.[k] === 'fail' ? 'Problem' : 'OK'}</b></div>`).join('')}</div>`,
    foot: `<span class="sp"></span>${st.open && B.can('fleet') ? `<button class="btn pri fx">${B.ic('wrench')}Mark fixed</button>` : ''}` });
  U.$('.fx', sh.el)?.addEventListener('click', () => { x.fixed = B.today(); x.fixedBy = B.session; B.save(); B.log(`Defect on ${t.reg} fixed`); sh.close(); U.toast('Marked fixed'); again(); });
};

B.views.inspections = (root, arg) => {
  const again = () => B.views.inspections(root), list = [...B.D.inspections].sort((a, b) => (b.at || b.date).localeCompare(a.at || a.date));
  const trucks = B.D.trucks.filter(t => t.type !== 'Trailer'), today = list.filter(x => x.date === B.today()), open = list.filter(x => X.inspState(x).open);
  root.innerHTML = U.band({ title: 'Truck checks', sub: 'The driver\'s check before each trip. It saves on the phone with no signal and shows here once it connects.', acts: `<button class="btn white add">${B.ic('check')}Check a truck</button>`,
    figs: [{ l: 'Checked today', v: `${new Set(today.map(x => x.truck)).size} of ${trucks.length}` }, { l: 'Not fit to drive', v: String(open.filter(x => !X.inspState(x).fit).length), hot: open.some(x => !X.inspState(x).fit) }, { l: 'Defects open', v: String(open.length), hot: open.length > 0 }, { l: 'Checks this month', v: String(list.filter(x => B.month(x.date) === B.month(B.today())).length) }] }) + `
  <div class="content"><div class="ix-trucks">${trucks.map(t => { const last = X.lastInspection(t.id), st = last && X.inspState(last), k = !last ? '' : st.open ? (st.fit ? 'warn' : 'bad') : 'ok'; return `<button class="card ix-truck tilt" data-t="${t.id}"><span class="dot ${k || 'off'}"></span><b>${E(t.reg)}</b><small>${E(t.model || '')}</small><span class="muted">${last ? `${last.date === B.today() ? 'Today' : B.d(last.date)}${st.open ? ` · ${st.fit ? 'defect' : 'not fit to drive'}` : ' · OK'}` : 'Never checked'}</span></button>`; }).join('')}</div>
  <div class="card">${U.table([{ l: 'Truck', v: x => `<b>${E(B.get('trucks', x.truck)?.reg || '—')}</b><span class="sub">${E(B.name('staff', x.driver))}</span>` }, { l: 'When', v: x => `${B.d(x.date)} ${E((x.at || '').slice(11))}` }, { l: 'Problems', v: x => E(X.inspState(x).bad.map(b => b[1]).join(', ') || 'None') },
    { l: '', v: x => { const st = X.inspState(x); return x.fixed ? U.pill('Fixed', 'ok') : !st.bad.length ? U.pill('OK', 'ok') : st.fit ? U.pill('Defect', 'warn') : U.pill('Not fit', 'bad'); } }], list, 'No checks yet.')}</div></div>`;
  U.rowClicks(root, id => openOne(id, again));
  U.$('.add', root).onclick = () => form(again);
  U.$$('.ix-truck', root).forEach(b => (b.onclick = () => form(again, b.dataset.t)));
  U.tilt(root);
  if (arg && B.get('inspections', arg)) openOne(arg, again);
};

})();