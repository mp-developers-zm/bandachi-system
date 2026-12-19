/* views/incidents */
(()=>{
/* Incidents: accidents, cargo damage, breakdowns on the road, traffic fines, theft and injuries,
   with the cost, the police and insurance references, and what has been recovered, until it is closed */
const U = B.ui, E = B.esc, Y = B.x2;
const FIELDS = () => [{ k: 'kind', l: 'What happened', t: 'sel', o: Y.KINDS, req: true }, { k: 'date', l: 'Date', t: 'date', d: B.today(), req: true },
  { k: 'truck', l: 'Truck', t: 'sel', o: U.refOpts('trucks', 'reg') }, { k: 'driver', l: 'Driver', t: 'sel', o: U.refOpts('staff', 'name', s => s.role === 'Driver') },
  { k: 'trip', l: 'Trip', t: 'sel', o: () => [['', 'None'], ...B.D.trips.slice(0, 60).map(t => [t.id, `${t.no} · ${t.from} to ${t.to}`])] }, { k: 'where', l: 'Where' },
  { k: 'what', l: 'What happened, in a few words', t: 'area', wide: true, req: true }, { k: 'cost', l: 'Cost to Bandachi (K)', t: 'num' }, { k: 'recovered', l: 'Recovered so far (K)', t: 'num', hint: 'From insurance, the other driver or the client.' },
  { k: 'police', l: 'Police or RTSA reference' }, { k: 'claim', l: 'Insurance claim number' }, { k: 'status', l: 'Status', t: 'sel', o: ['Open', 'Waiting for insurance', 'Closed'] }];

const open = (id, again) => {
  const x = B.get('incidents', id); if (!x) return; const money = B.sees('money') || B.isAdmin();
  const sh = U.sheet({ title: `${x.kind} · ${B.d(x.date)}`, body: `${U.dl([['Status', U.pill(x.status, x.status === 'Closed' ? 'ok' : 'warn')], ['Truck', E(B.get('trucks', x.truck)?.reg || '—')], ['Driver', E(B.name('staff', x.driver))], x.trip && ['Trip', E(B.name('trips', x.trip, 'no'))], ['Where', E(x.where || '—')], ['What happened', E(x.what || '')],
    ['Cost', money ? B.money(x.cost) : B.hidden], ['Recovered', money ? B.money(x.recovered) : B.hidden], ['Still to recover', money ? `<b class="${Y.incCost(x) > 0 ? 'neg' : ''}">${B.money(Y.incCost(x))}</b>` : B.hidden], x.police && ['Police or RTSA', E(x.police)], x.claim && ['Insurance claim', E(x.claim)], x.photo && ['Photo', '<button class="btn sm ghost ph">See photo</button>']])}`,
    foot: `<button class="btn ghost ed">${B.ic('edit')}Edit</button><label class="btn ghost up">${B.ic('doc')}${x.photo ? 'Replace photo' : 'Add a photo'}<input type="file" accept="image/*,application/pdf" hidden></label><span class="sp"></span>${x.status !== 'Closed' ? `<button class="btn pri cl">${B.ic('check')}Close it</button>` : ''}` });
  U.$('.ed', sh.el).onclick = () => { sh.close(); U.edit({ title: 'Edit incident', fields: FIELDS(), rec: x, coll: 'incidents', wide: true, onSave: again }); };
  U.$('.ph', sh.el)?.addEventListener('click', () => B.viewFile(x.photo, `${x.kind} on ${B.d(x.date)}`));
  U.$('.up input', sh.el).onchange = async e => { try { x.photo = await B.logi.readFile(e.target.files[0]); B.save(); U.toast('Photo saved'); sh.close(); open(id, again); } catch (err) { U.toast(err.message); } };
  U.$('.cl', sh.el)?.addEventListener('click', () => { x.status = 'Closed'; x.closed = B.today(); B.save(); B.log(`Incident closed: ${x.kind} on ${B.d(x.date)}`); sh.close(); again(); U.toast('Closed'); });
};

B.views.incidents = (root, arg) => {
  const again = () => B.views.incidents(root), list = [...B.D.incidents].sort((a, b) => b.date.localeCompare(a.date)), money = B.sees('money') || B.isAdmin();
  const yr = list.filter(x => x.date.slice(0, 4) === B.today().slice(0, 4)), openL = list.filter(Y.incOpen);
  root.innerHTML = U.band({ title: 'Incidents', sub: 'Accidents, damaged cargo, breakdowns, fines and theft: what it cost and what came back from insurance.', acts: `<button class="btn white add">${B.ic('plus')}Report an incident</button>`,
    figs: [{ l: 'Open', v: String(openL.length), hot: openL.length > 0 }, { l: 'This year', v: String(yr.length) }, { l: 'Cost this year', v: money ? B.kshort(yr.reduce((t, x) => t + B.n(x.cost), 0)) : '••••' }, { l: 'Still to recover', v: money ? B.kshort(openL.reduce((t, x) => t + Math.max(0, Y.incCost(x)), 0)) : '••••' }] }) + `
  <div class="content"><div class="card">${U.table([{ l: 'What', v: x => `<b>${E(x.kind)}</b><span class="sub">${E((x.what || '').slice(0, 70))}</span>` }, { l: 'When', v: x => B.d(x.date) }, { l: 'Truck', v: x => E(B.get('trucks', x.truck)?.reg || '—') },
    { l: 'To recover', r: 1, v: x => money ? B.money(Math.max(0, Y.incCost(x))) : B.hidden }, { l: '', v: x => U.pill(x.status, x.status === 'Closed' ? 'ok' : 'warn') }], list, 'Nothing reported. Good.')}</div></div>`;
  U.rowClicks(root, id => open(id, again));
  U.$('.add', root).onclick = () => U.edit({ title: 'Report an incident', fields: FIELDS(), rec: { status: 'Open' }, coll: 'incidents', wide: true, onSave: (o, isNew) => { if (o && isNew) B.log(`Incident reported: ${o.kind}`); again(); } });
  if (arg && B.get('incidents', arg)) open(arg, again);
};

})();