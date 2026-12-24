/* views/trip-view */
(()=>{
/* One trip: move it along, costs, driver advances, signed POD, trip sheet, delivery note, client update by WhatsApp */
const U = B.ui, E = B.esc, C = B.calc, L = B.logi;
const CATS = ['Fuel', 'Toll or border', 'Allowance', 'Breakdown repair', 'Other'];

B.showDoc = (title, html) => {
  const sh = U.sheet({ title, wide: true, body: B.docView(html), foot: `<span class="sp"></span><button class="btn pr">${B.ic('print')}Print</button><button class="btn dlw">${B.ic('doc')}Download Word</button><button class="btn dark dlp">${B.ic('down')}Download PDF</button>` });
  const fit = () => B.fitDoc(U.$('.docwrap', sh.el)); requestAnimationFrame(fit); addEventListener('resize', fit, { once: true });
  U.$('.pr', sh.el).onclick = () => B.print(html);
  U.$('.dlp', sh.el).onclick = () => B.pdf(html, B.pdfName(title));
  U.$('.dlw', sh.el).onclick = () => B.docx(html, B.pdfName(title));
  return sh;
};
const viewFile = (f, title) => {
  if (f?.sb) {
    const sh = U.sheet({ title, wide: true, body: `<p class="muted vf-st">Getting ${E(f.name || 'the file')}…</p>`, foot: `<span class="sp"></span><button class="btn dark dlf" disabled>${B.ic('copy')}Download</button>` });
    B.supa.download(f.sb).then(blob => {
      if (!sh.el.isConnected) return;
      const url = URL.createObjectURL(blob), img = /^image\/(jpeg|png|webp|gif)$/.test(f.type || ''), st = U.$('.vf-st', sh.el);
      if (img) st.outerHTML = `<img src="${E(url)}" alt="${E(title)}" style="max-width:100%;border-radius:14px">`; else st.textContent = `${f.name} is ready. Download it to open it.`;
      const b = U.$('.dlf', sh.el); b.disabled = false; b.onclick = () => B.saveFile(f.name || 'file', blob);
    }).catch(e => { const st = U.$('.vf-st', sh.el); if (st) st.textContent = e.message; });
    return sh;
  }
  const src = B.fileSrc(f); if (!src) return U.toast(f?.missing ? 'This file was added on another device and is not shared yet.' : 'No file');
  const isImg = /^image\/(jpeg|png|webp|gif)$/.test(f.type || '');
  const sh = U.sheet({ title, wide: true, body: isImg ? `<img src="${E(src)}" alt="${E(title)}" style="max-width:100%;border-radius:14px">` : `<p>${/pdf/.test(f.type || '') ? 'This is a PDF' : 'This is a file'} (${E(f.name)}). Download it to open it.</p>`, foot: `<span class="sp"></span><button class="btn dark dlf">${B.ic('copy')}Download</button>` });
  U.$('.dlf', sh.el).onclick = async () => { if (!f.data) { try { B.saveFile(f.name, await (await fetch(src)).blob()); } catch { U.toast('Connect to the internet to download this file.'); } return; } const [h, b] = f.data.split(','), bin = atob(b), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); B.saveFile(f.name, new Blob([u], { type: h.slice(5).split(';')[0] })); };
  return sh;
};
B.viewFile = viewFile;

const addCost = (t, cat, done) => U.dialog({ title: `Add a trip cost: ${cat}`, ok: 'Add cost', html: `<div class="form"><div class="f"><label for="cAmt">Amount (K)</label><input id="cAmt" inputmode="decimal"></div><div class="f"><label for="cDate">Date</label><input id="cDate" type="date" value="${B.today()}"></div><div class="f wide"><label for="cNote">Where or what for</label><input id="cNote" placeholder="e.g. Kasumbalesa border fees"></div></div>` }).then(v => {
  if (!v || !B.n(v.cAmt)) return; (t.costs = t.costs || []).push({ id: B.uid(), cat, amount: B.round(v.cAmt), date: v.cDate || B.today(), note: v.cNote || '' }); B.save(); B.log(`Trip ${t.no}: ${cat} cost added`); done();
});
const addAdvance = (t, kind, done) => U.dialog({ title: kind === 'returned' ? 'Change brought back by the driver' : 'Give the driver an advance', ok: 'Save', html: `<div class="form"><div class="f"><label for="aAmt">Amount (K)</label><input id="aAmt" inputmode="decimal"></div><div class="f"><label for="aDate">Date</label><input id="aDate" type="date" value="${B.today()}"></div><div class="f wide"><label for="aNote">Note</label><input id="aNote" placeholder="e.g. fuel top-up and border fees"></div></div>` }).then(v => {
  if (!v || !B.n(v.aAmt)) return; B.put('advances', { date: v.aDate || B.today(), driver: t.driver, trip: t.id, kind, amount: B.round(v.aAmt), note: v.aNote || '' }); B.log(`Trip ${t.no}: advance ${kind === 'returned' ? 'returned' : 'given'}`); done();
});
// a delivery note made from the trip
B.makeDn = t => {
  const w = B.put('waybills', { no: 'DN-' + B.pad(B.next('dn'), 4), date: t.depart, client: t.client, trip: t.id, truck: t.truck, driver: t.driver, hireReg: t.hired ? t.hireReg : '', drvName: t.hired ? t.hireDriver : '', from: t.from, to: t.to, po: t.po || '', status: 'Dispatched', items: [{ desc: t.cargo, qty: t.tonnes || 1, unit: t.tonnes ? 'tonnes' : 'load' }] });
  t.dn = w.id; B.save(); B.log(`Delivery note ${w.no} made for trip ${t.no}`); return w;
};

B.openTrip = (id, again) => {
  const t = B.get('trips', id); if (!t) return;
  const tr = B.get('trucks', t.truck) || {}, money = B.sees('money'), price = money || B.can('invoices'), i = B.TRIP_STAGES.indexOf(t.status), next = t.status === 'Cancelled' ? null : B.TRIP_STAGES[i + 1];
  const c = B.get('clients', t.client) || {}, drv = B.get('staff', t.driver) || {}, adv = L.tripAdv(t), track = L.safeUrl(tr.track), dn = t.dn && B.get('waybills', t.dn);
  const msg = `Hello ${c.contact || c.name || ''}, an update on your load ${t.no} (${t.cargo}) from ${t.from} to ${t.to}: ${t.status.toLowerCase()}${t.hired ? (t.hireReg ? `, truck ${t.hireReg}` : '') : tr.reg ? `, truck ${tr.reg}` : ''}. Bandachi Enterprises`;
  const fk = B.x2.fuelK(t), costRows = [['Fuel', t.hired ? 0 : fk ?? B.n(t.fuelL) * B.n(t.fuelPrice), fk != null ? `${B.fmt(B.x2.fuelL(t), 0)} L logged` : t.fuelL ? `${t.fuelL} L planned` : ''], ['Tolls', t.tolls], ['Allowances', t.allow], ['Border and clearing', t.border], ['Other', t.other], ...(t.hired ? [['Hired truck', t.hireCost, t.hireVendor]] : []), ...(t.costs || []).map(x => [x.cat, x.amount, [B.d(x.date), x.note].filter(Boolean).join(' · '), x.id])].filter(x => B.n(x[1]));
  const freight = t.currency === 'USD' ? `US$${B.fmt(t.rate)} <span class="muted">at K${B.fmt(t.fx)} = ${B.money(C.freightK(t))}</span>` : B.money(t.rate);
  const sh = U.sheet({ title: `Trip ${t.no}: ${t.from} to ${t.to}`, wide: true, body: `<div class="tv-top">${U.pill(t.status, C.tripState(t.status))} ${t.pod ? U.pill('Signed POD received', 'ok') : ''} ${t.hired ? U.pill('Hired truck', 'blue') : ''}</div>
    <div class="tv-acts">${t.pod?.data || t.pod?.ref || t.pod?.missing ? `<button class="btn podv">${B.ic('doc')}View POD</button>` : ''}${t.status !== 'Cancelled' ? `<label class="btn up">${B.ic('doc')}${t.pod ? 'Replace POD' : 'Upload signed POD'}<input type="file" accept="image/*,application/pdf" hidden></label>` : ''}<button class="btn trk">${B.ic('pin')}Client tracking</button><button class="btn sheetb">${B.ic('print')}Trip sheet</button><button class="btn dnb">${B.ic('note')}${dn ? dn.no : 'Make delivery note'}</button>${c.phone ? `<a class="btn" target="_blank" rel="noopener noreferrer" href="${E(L.wa(c.phone, msg))}">${B.ic('whats')}Update client</a>` : ''}${drv.phone && !t.hired ? `<a class="btn" href="${E(L.tel(drv.phone))}">${B.ic('phone')}Call driver</a>` : ''}${track ? `<a class="btn" target="_blank" rel="noopener noreferrer" href="${E(track)}">${B.ic('pin')}Live tracking</a>` : ''}</div>
    ${U.dl([['Client', E(c.name || '—')], ['Cargo', `${E(t.cargo)}${t.tonnes ? `, ${t.tonnes} t` : ''}${t.po ? ` · PO ${E(t.po)}` : ''}`], ['Truck', t.hired ? `${E(t.hireReg || '—')} · ${E(t.hireVendor || 'transporter')}` : `${E(tr.reg || '—')} · ${E(tr.type || '')}${t.trailer ? ` · trailer ${E(B.get('trucks', t.trailer)?.reg || '')}` : ''}`], ['Driver', E(t.hired ? t.hireDriver || '—' : drv.name || '—')], ['Loading', B.d(t.depart)], ['Back', B.d(t.ret)],
      ['Distance', t.odoStart && t.odoEnd ? `${B.fmt(B.n(t.odoEnd) - B.n(t.odoStart), 0)} km on the clock` : `${B.fmt(t.km, 0)} km each way`], ['Charged', `${E(t.basis || 'Per trip')}${t.unit && t.basis !== 'Per trip' ? ` at ${t.currency === 'USD' ? 'US$' : 'K'}${B.fmt(t.unit)}` : ''}`], ['Price', price ? freight : B.hidden],
      money && ['Costs', B.money(C.tripCost(t))], money && ['Profit', `<b style="color:var(${C.tripProfit(t) < 0 ? '--bad' : '--ok'})">${B.money(C.tripProfit(t))}</b>`], t.notes && ['Notes', E(t.notes)]])}
    ${t.hired ? '' : (() => { const fl = B.x2.tripFuel(t), L = B.x2.fuelL(t), km = B.x2.tripKm(t); return `<h3 class="tv-h">Fuel for this trip</h3><div class="chips"><button class="chip lgf">${B.ic('fuel')}Log a fill-up</button></div>
    ${fl.length ? `<div class="tv-list">${fl.map(f => `<div><span>${B.fmt(f.litres, 0)} L at ${E(f.station || 'a station')}<small>${B.d(f.date)}</small></span><b>${money ? B.money(B.n(f.litres) * (B.n(f.price) || B.n(t.fuelPrice) || B.n(B.D.settings.fuelPrice))) : B.hidden}</b></div>`).join('')}</div>
    <p class="muted">${B.fmt(L, 0)} L logged${t.fuelL ? ` against ${B.fmt(t.fuelL, 0)} L planned` : ''}${km && L ? ` · ${B.fmt(km / L, 1)} km per litre` : ''}${money && fk != null && B.x2.planned(t) ? ` · ${fk > B.x2.planned(t) ? B.money(fk - B.x2.planned(t)) + ' over plan' : B.money(B.x2.planned(t) - fk) + ' under plan'}` : ''}. The trip's profit uses the fuel logged.</p>` : `<p class="muted">No fill-ups logged yet. Until then the trip's cost uses the planned fuel${t.fuelL ? ` (${B.fmt(t.fuelL, 0)} L)` : ''}.</p>`}`; })()}
    <h3 class="tv-h">Trip costs</h3><div class="chips">${t.status !== 'Cancelled' ? CATS.map(k => `<button class="chip addc" data-c="${E(k)}">${B.ic('plus')}${E(k)}</button>`).join('') : ''}</div>
    ${costRows.length ? `<div class="tv-list">${costRows.map(x => `<div><span>${E(x[0])}<small>${E(x[2] || '')}</small></span><b>${money ? B.money(x[1]) : B.hidden}</b>${x[3] ? `<button class="btn icon ghost rmc" data-id="${E(x[3])}" aria-label="Remove this cost">${B.ic('x')}</button>` : ''}</div>`).join('')}</div>` : '<p class="muted">No costs yet.</p>'}
    ${t.hired ? '' : `<h3 class="tv-h">Driver advance</h3><div class="chips"><button class="chip adv" data-k="given">${B.ic('plus')}Give advance</button><button class="chip adv" data-k="returned">${B.ic('cash')}Change returned</button></div>
    ${adv.length ? `<div class="tv-list">${adv.map(a => `<div><span>${a.kind === 'returned' ? 'Change returned' : 'Advance given'}<small>${B.d(a.date)}${a.note ? ' · ' + E(a.note) : ''}</small></span><b>${money ? B.money(a.amount) : B.hidden}</b></div>`).join('')}</div>` : ''}<p class="muted">${E(drv.name || 'The driver')} holds ${money ? B.money(L.advBal(t.driver)) : 'advances'} in total across trips.</p>`}`,
    foot: `<button class="btn ghost ed">${B.ic('edit')}Edit</button>${!t.invoice && t.status !== 'Cancelled' ? `<button class="btn ghost danger cx">Cancel trip</button>` : ''}<span class="sp"></span>${t.invoice ? `<button class="btn oi">${B.ic('invoice')}Open invoice</button>` : ''}${!t.invoice && ['Delivered', 'POD received'].includes(t.status) && B.can('invoices') ? `<button class="btn pri inv">${B.ic('invoice')}Make invoice</button>` : ''}${next && next !== 'Invoiced' ? `<button class="btn dark nx">Move to ${E(next.toLowerCase())}</button>` : ''}` });
  const el = sh.el, re = () => { sh.close(); again(); B.openTrip(id, again); };
  U.$('.ed', el).onclick = () => { sh.close(); B.editTrip(t, again); };
  const nx = U.$('.nx', el); if (nx) nx.onclick = () => { t.status = next; if (next === 'POD received') t.pod = t.pod || { at: B.today() }; B.syncTruck(t); B.save(); B.log(`Trip ${t.no} moved to ${next.toLowerCase()}`); sh.close(); again(); U.toast(`${t.no}: ${next}`); };
  const iv = U.$('.inv', el); if (iv) iv.onclick = () => { sh.close(); B.invoiceTrips([t], again); };
  const oi = U.$('.oi', el); if (oi) oi.onclick = () => { sh.close(); B.openDoc('invoice', t.invoice, again); };
  const cx = U.$('.cx', el); if (cx) cx.onclick = async () => { if (await U.dialog({ title: `Cancel trip ${t.no}?`, text: 'It stays in the records as cancelled, with no costs or income.', ok: 'Cancel trip', cancel: 'Keep it', danger: true })) { t.status = 'Cancelled'; B.syncTruck(t); B.save(); B.log(`Trip ${t.no} cancelled`); sh.close(); again(); } };
  U.$$('.addc', el).forEach(b => (b.onclick = () => addCost(t, b.dataset.c, re)));
  U.$$('.rmc', el).forEach(b => (b.onclick = () => { t.costs = (t.costs || []).filter(x => x.id !== b.dataset.id); B.save(); re(); }));
  U.$$('.adv', el).forEach(b => (b.onclick = () => addAdvance(t, b.dataset.k, re)));
  U.$('.trk', el).onclick = () => { sh.close(); B.trackSheet(t, again); };
  U.$('.lgf', el)?.addEventListener('click', async () => {
    const v = await U.dialog({ title: `Log fuel for ${t.no}`, ok: 'Save', html: `<div class="form"><div class="f"><label for="fL">Litres</label><input id="fL" inputmode="decimal"></div><div class="f"><label for="fP">Price per litre (K)</label><input id="fP" inputmode="decimal" value="${B.n(t.fuelPrice) || B.n(B.D.settings.fuelPrice)}"></div><div class="f"><label for="fS">Station</label><input id="fS"></div><div class="f"><label for="fO">Km on the clock</label><input id="fO" inputmode="numeric"></div><div class="f"><label for="fD">Date</label><input id="fD" type="date" value="${B.today()}"></div></div>` });
    if (!v || !(B.n(v.fL) > 0)) return;
    B.put('fuel', { truck: t.truck, trip: t.id, date: v.fD || B.today(), litres: B.n(v.fL), price: B.n(v.fP), station: v.fS || '', odo: v.fO ? B.n(v.fO) : '' });
    const trk = B.get('trucks', t.truck); if (trk && B.n(v.fO) > B.n(trk.odo)) { trk.odo = B.n(v.fO); B.save(); }
    B.log(`Trip ${t.no}: ${B.fmt(v.fL, 0)} L fuel logged`); re();
  });
  U.$('.sheetb', el).onclick = () => B.showDoc(`Trip sheet ${t.no}`, B.doc('tripsheet', t));
  U.$('.dnb', el).onclick = () => { const w = dn || B.makeDn(t); B.openDn(w.id, again); };
  const pv = U.$('.podv', el); if (pv) pv.onclick = () => viewFile(t.pod, `Signed POD for ${t.no}`);
  const up = U.$('.up input', el);
  if (up) up.onchange = async () => {
    try { const f = await L.readFile(up.files[0]); t.pod = f; if (t.status === 'Delivered') t.status = 'POD received'; B.save(); B.log(`Trip ${t.no}: signed POD uploaded`); U.toast('POD saved'); re(); }
    catch (e) { U.dialog({ title: 'That file did not upload', text: e.message, cancel: '', ok: 'OK' }); }
  };
};

})();