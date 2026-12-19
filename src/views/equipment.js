/* views/equipment */
(()=>{
/* Equipment: Bandachi's tools and machines (shotcrete pumps, rock drills, generators, testers, fusion machines),
   where each one is, who has it and when it is due back, and its next service or calibration */
const U = B.ui, E = B.esc, Y = B.x2;
const FIELDS = [{ k: 'name', l: 'Tool or machine', req: true, wide: true }, { k: 'code', l: 'Asset number' }, { k: 'cat', l: 'Type', t: 'sel', o: ['Rock drilling', 'Shotcreting', 'Power', 'Electrical test', 'HDPE', 'Pumps', 'Lifting', 'Other'] },
  { k: 'location', l: 'Where it is' }, { k: 'serviceDue', l: 'Next service', t: 'date' }, { k: 'calibDue', l: 'Next calibration', t: 'date' }, { k: 'serial', l: 'Serial number' }, { k: 'value', l: 'Value (K)', t: 'num' }, { k: 'notes', l: 'Notes', t: 'area', wide: true }];

const move = async (e, again) => {
  if (e.out) { e.out = false; e.location = e.returnTo || 'Kitwe yard'; (e.moves = e.moves || []).push({ date: B.today(), text: `Back from ${e.holder || 'site'}` }); e.holder = ''; e.backBy = ''; B.save(); B.log(`${e.name} returned`); U.toast('Marked as back'); return again(); }
  const v = await U.dialog({ title: `Send out ${e.name}`, ok: 'Send out', html: `<div class="form"><div class="f"><label for="eh">Who takes it</label><input id="eh" list="eq-people"><datalist id="eq-people">${B.D.staff.map(s => `<option value="${E(s.name)}">`).join('')}</datalist></div><div class="f"><label for="el">Where to</label><input id="el" placeholder="e.g. Kansanshi site"></div><div class="f"><label for="eb">Back by</label><input id="eb" type="date"></div></div>` });
  if (!v || !v.eh.trim()) return;
  e.returnTo = e.location; e.out = true; e.holder = v.eh.trim(); e.location = v.el.trim() || e.location; e.outOn = B.today(); e.backBy = v.eb || '';
  (e.moves = e.moves || []).push({ date: B.today(), text: `Out with ${e.holder} to ${e.location}` }); B.save(); B.log(`${e.name} sent out with ${e.holder}`); again();
};
const open = (id, again) => {
  const e = B.get('equipment', id); if (!e) return; const s = Y.equipState(e);
  const sh = U.sheet({ title: e.name, body: `${U.dl([['Asset number', E(e.code || '—')], ['Type', E(e.cat || '—')], ['Where', E(e.location || '—')], e.out && ['With', `${E(e.holder)} since ${B.d(e.outOn)}${e.backBy ? `, back by ${B.d(e.backBy)}` : ''}`], ['Next service', e.serviceDue ? B.d(e.serviceDue) : '—'], ['Next calibration', e.calibDue ? B.d(e.calibDue) : '—'], e.serial && ['Serial', E(e.serial)], (B.sees('money') || B.isAdmin()) && e.value && ['Value', B.money(e.value)], e.notes && ['Notes', E(e.notes)]])}
    <h3 class="tv-h">Moves</h3><div class="tv-list">${(e.moves || []).slice().reverse().map(m => `<div><span>${E(m.text)}<small>${B.d(m.date)}</small></span></div>`).join('') || '<p class="muted">None yet.</p>'}</div>`,
    foot: `<button class="btn ghost ed">${B.ic('edit')}Edit</button><button class="btn ghost sd">${B.ic('wrench')}Serviced today</button><span class="sp"></span><button class="btn pri mv">${e.out ? 'Mark as back' : 'Send out'}</button>` });
  U.$('.ed', sh.el).onclick = () => { sh.close(); U.edit({ title: 'Edit', fields: FIELDS, rec: e, coll: 'equipment', wide: true, onSave: again }); };
  U.$('.mv', sh.el).onclick = () => { sh.close(); move(e, again); };
  U.$('.sd', sh.el).onclick = () => { (e.moves = e.moves || []).push({ date: B.today(), text: 'Serviced' }); e.serviceDue = B.addDays(B.today(), 180); B.save(); B.log(`${e.name} serviced`); sh.close(); again(); U.toast('Next service set for six months from today'); };
};

B.views.equipment = (root, arg) => {
  const again = () => B.views.equipment(root), list = [...B.D.equipment].sort((a, b) => a.name.localeCompare(b.name)), st = list.map(e => [e, Y.equipState(e)]);
  root.innerHTML = U.band({ title: 'Equipment', sub: 'Every tool and machine: where it is, who has it, and when it is due a service or calibration.', acts: `<button class="btn white add">${B.ic('plus')}Add equipment</button>`,
    figs: [{ l: 'Items', v: String(list.length) }, { l: 'Out on site', v: String(list.filter(e => e.out).length) }, { l: 'Late back', v: String(st.filter(([, s]) => s.late).length), hot: st.some(([, s]) => s.late) }, { l: 'Service due in 14 days', v: String(st.filter(([, s]) => s.due && s.due.days <= 14).length), hot: st.some(([, s]) => s.due && s.due.days < 0) }] }) + `
  <div class="content"><div class="card">${U.table([{ l: 'Item', v: e => `<b>${E(e.name)}</b><span class="sub">${E(e.code || '')} · ${E(e.cat || '')}</span>` }, { l: 'Where', v: e => `${E(e.location || '—')}${e.out ? `<span class="sub">with ${E(e.holder)}</span>` : ''}` },
    { l: 'Next due', v: e => { const s = Y.equipState(e); return s.due ? `${s.due.k} ${B.d(s.due.d)}` : '—'; } }, { l: '', v: e => { const s = Y.equipState(e); return s.late ? U.pill('Late back', 'bad') : s.due && s.due.days < 0 ? U.pill('Overdue', 'bad') : s.due && s.due.days <= 14 ? U.pill('Due soon', 'warn') : e.out ? U.pill('Out', 'blue') : U.pill('In', 'ok'); } }], list, 'No equipment added yet.')}</div></div>`;
  U.rowClicks(root, id => open(id, again));
  U.$('.add', root).onclick = () => U.edit({ title: 'Add equipment', fields: FIELDS, coll: 'equipment', wide: true, onSave: (o, isNew) => { if (o && isNew) B.log(`Equipment added: ${o.name}`); again(); } });
  if (arg && B.get('equipment', arg)) open(arg, again);
};

})();