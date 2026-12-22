/* views/settings */
(()=>{
/* Settings (admin only): company details, money rules, work hours, who can see what, and backup */
const U = B.ui, E = B.esc;
let tab = 'access';
const S = () => B.D.settings;
const COMPANY = [{ k: 'company', l: 'Company name', wide: true }, { k: 'tpin', l: 'TPIN' }, { k: 'vatNo', l: 'VAT number' }, { k: 'headOffice', l: 'Head office', t: 'area' }, { k: 'corporate', l: 'Corporate office', t: 'area' }, { k: 'phones', l: 'Phone numbers' }, { k: 'email', l: 'Email' },
  { k: 'bank', l: 'Bank' }, { k: 'accName', l: 'Account name' }, { k: 'accNo', l: 'Account number' }, { k: 'bankAddr', l: 'Branch' }, { k: 'preparedBy', l: 'Name on documents' }, { k: 'creditOnDocs', l: 'Show "Developed by iSell, Powered by M&P Developers" on printed documents', t: 'check', wide: true }];
const MONEY = [{ k: 'vatRate', l: 'VAT (%)', t: 'num' }, { k: 'vatDefault', l: 'Add VAT to new quotations and invoices', t: 'check' }, { k: 'quoteDays', l: 'Quotations valid for (days)', t: 'num' }, { k: 'payDays', l: 'Invoices due after (days)', t: 'num' },
  { k: 'napsaRate', l: 'NAPSA, each side (%)', t: 'num' }, { k: 'napsaCeiling', l: 'NAPSA monthly ceiling (K)', t: 'num' }, { k: 'nhimaRate', l: 'NHIMA, each side (%)', t: 'num' }, { k: 'sdlRate', l: 'Skills levy (%)', t: 'num' }, { k: 'wcfRate', l: "Workers' compensation (%)", t: 'num', hint: 'Use the rate on your WCFCB assessment.' },
  { k: 'usdRate', l: 'Dollar rate (K for $1)', t: 'num', hint: 'Used when an amount is typed in US dollars, and for trips priced in dollars.' }, { k: 'fuelPrice', l: 'Diesel price (K per litre)', t: 'num' }, { k: 'fuelUse', l: 'Truck fuel use (litres per 100 km)', t: 'num' }, { k: 'allowance', l: 'Driver allowance per day (K)', t: 'num' }, { k: 'usdRate', l: 'Dollar rate (K for US$1)', t: 'num', hint: 'Used for trips and hires priced in US dollars. Update it when the rate moves.' }, { k: 'runHours', l: 'Usual hours, Zambia to Congo run', t: 'num' }, { k: 'margin', l: 'Freight margin (%)', t: 'num' }];
const HOURS = [{ k: 'inFrom', l: 'Check-in opens at' }, { k: 'inBy', l: 'Late after', hint: 'People who check in after this time show as late.' }, { k: 'outAt', l: 'Work ends at' }];

const access = () => `<div style="display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap"><p class="muted" style="margin:0;flex:1;min-width:240px">Pick each person's role, which decides the parts of the system they can open. Sensitive information stays hidden from everyone except you unless you tick it for that person.</p><button class="btn sm dark nr">${B.ic('plus')}New role</button><a class="btn sm ghost" href="#settings/org">Departments</a></div>
  <div class="tw"><table><thead><tr><th>Person</th><th>Role</th>${B.SENS.map(s => `<th title="${E(s[1])}">${E(s[1].split(',')[0])}</th>`).join('')}<th></th></tr></thead><tbody>${B.D.users.filter(u => u.id !== 'u_admin').length ? '' : `<tr><td colspan="${B.SENS.length + 3}" class="muted">No staff accounts yet. Add people in People › Staff and they appear here.</td></tr>`}${B.D.users.filter(u => u.id !== 'u_admin').map(u => `<tr data-u="${u.id}" class="${u.active ? '' : 'off'}"><td><b>${E(u.name)}</b><span class="sub">${u.pinHash ? 'PIN set' : 'Sets a PIN on first sign-in'}${u.active ? '' : ' · switched off'}</span></td>
  <td><select class="rl" aria-label="Role for ${E(u.name)}">${B.D.roles.filter(r => !r.admin).map(r => `<option value="${r.id}" ${r.id === u.role ? 'selected' : ''}>${E(r.name)}</option>`).join('')}<option value="__new">＋ New role…</option></select></td>
  ${B.SENS.map(([k, l]) => `<td><label class="check"><input type="checkbox" class="sn" data-k="${k}" ${(u.sens || []).includes(k) ? 'checked' : ''} aria-label="${E(l)} for ${E(u.name)}"><span class="box"><svg viewBox="0 0 16 16"><path d="M3 8.5l3 3 7-7"/></svg></span></label></td>`).join('')}
  <td><button class="btn sm ghost um" aria-label="More for ${E(u.name)}">${B.ic('dots')}</button></td></tr>`).join('')}</tbody></table></div>
  <h3 style="margin-top:26px">Roles</h3><p class="muted" style="margin-top:0">A role decides which parts of the system a person can open. Make one for each kind of job in your company. Tap a role to change or remove it.</p><div class="rolegrid">${B.D.roles.map(r => { const ppl = B.D.users.filter(u => u.role === r.id && u.active).length, mods = r.admin ? ['Everything, including salaries and profit'] : r.mods.map(m => B.MODS.find(x => x[0] === m)?.[1]).filter(Boolean); return `<button class="rolec" data-r="${r.id}"><span class="rh"><span class="ric">${B.ic('lock')}</span><b>${E(r.name)}</b><small>${ppl} ${ppl === 1 ? 'person' : 'people'}</small></span><span class="rmods">${mods.map(m => `<i>${E(m)}</i>`).join('')}</span><em>${r.admin ? 'Fixed' : 'Change'}</em></button>`; }).join('')}</div>
  <button class="btn ghost nr" style="margin-top:10px">${B.ic('plus')}New role</button>`;

const roleSheet = (r, again, made) => {
  const sh = U.sheet({ title: r.id ? r.name : 'New role', body: `<div class="form"><div class="f wide"><label>Role name</label><input class="rn" value="${E(r.name || '')}"></div></div><h3>Can open</h3>${B.MODS.map(([k, l]) => `<label class="check" style="display:flex;padding:6px 0"><input type="checkbox" value="${k}" ${(r.mods || []).includes(k) ? 'checked' : ''}><span class="box"><svg viewBox="0 0 16 16"><path d="M3 8.5l3 3 7-7"/></svg></span>${E(l)}</label>`).join('')}<p class="muted">Payroll amounts, bank details, profit and finance reports also need the person's sensitive ticks.</p>`,
    foot: `${r.id ? `<button class="btn ghost danger rdel">${B.ic('trash')}Remove role</button>` : ''}<span class="sp"></span><button class="btn cancel">Cancel</button><button class="btn dark sv">Save role</button>` });
  U.$('.cancel', sh.el).onclick = sh.close;
  U.$('.rdel', sh.el)?.addEventListener('click', async () => {
    const ppl = B.D.users.filter(u => u.role === r.id), n = ppl.length, others = B.D.roles.filter(x => x.id !== r.id && !x.admin);
    if (n && !others.length) return U.toast('Make another role first, so these people have one to move to');
    const a = await U.dialog({ title: `Remove the ${r.name} role?`, text: n ? `${n} ${n === 1 ? 'person has' : 'people have'} this role. Choose the role they move to.` : 'Nobody has this role. Departments that start new people with it will use another role.', ok: 'Remove role', danger: true,
      html: n ? `<div class="form" style="margin-top:10px"><div class="f wide"><select id="rl_to">${others.map(x => `<option value="${E(x.id)}">${E(x.name)}</option>`).join('')}</select></div></div>` : '' });
    if (!a) return;
    if (n) ppl.forEach(u => { u.role = a.rl_to; B.put('users', u); });
    B.del('roles', r.id); B.log(`Role ${r.name} removed${n ? `, ${n} moved to ${B.D.roles.find(x => x.id === a.rl_to)?.name}` : ''}`); sh.close(); again(); U.toast('Role removed');
  });
  U.$('.sv', sh.el).onclick = () => { const n = U.$('.rn', sh.el).value.trim(); if (!n) return U.shake(U.$('.rn', sh.el)); if (B.D.roles.some(x => x.id !== r.id && x.name.trim().toLowerCase() === n.toLowerCase())) { U.toast('A role with that name is already there'); return U.shake(U.$('.rn', sh.el)); }
    const saved = B.put('roles', { ...r, name: n, mods: U.$$('input[type=checkbox]:checked', sh.el).map(i => i.value) }); B.log(`Role ${n} saved`); sh.close(); if (made) made(saved); else again(); U.toast('Role saved'); };
};

B.views.settings = (root, arg) => {
  if (arg && ['access', 'org', 'company', 'money', 'hours', 'sync', 'backup'].includes(arg)) { tab = arg; history.replaceState(null, '', '#settings'); }
  const again = () => B.views.settings(root);
  let body = '';
  if (tab === 'access') body = B.pinReset.panel() + access();
  if (tab === 'org') body = B.orgUI.html();
  if (tab === 'company') body = U.form(COMPANY, S()) + `<button class="btn dark svf" style="margin-top:14px">Save</button>` + B.approve.sigPanel();
  if (tab === 'money') body = U.form(MONEY, S()) + `<h3>PAYE bands (monthly)</h3><p class="muted">2026 bands from ZRA. Update them when the 2027 budget changes them.</p><div class="form">${S().paye.map(([top, rate], i) => `<div class="f"><label>Up to (K)</label><input class="pt" data-i="${i}" value="${top == null || top === Infinity ? '' : top}" placeholder="No limit"></div><div class="f"><label>Rate (%)</label><input class="pr" data-i="${i}" value="${rate}"></div>`).join('')}</div><button class="btn dark svf" style="margin-top:14px">Save</button>`;
  if (tab === 'hours') body = U.form(HOURS, S()) + `<h3>Work days</h3><div class="chips">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, i) => `<button class="chip wd ${S().workDays.includes(i) ? 'on' : ''}" data-d="${i}">${d}</button>`).join('')}</div><button class="btn dark svf" style="margin-top:14px">Save</button>`;
  if (tab === 'sync') body = B.syncUI.settings();
  if (tab === 'backup') body = `<p class="muted" style="margin-top:0">${B.sync.backend ? 'Everything is saved on this device and in the shared online system.' : 'Everything is saved on this device.'} Download a backup every week as well and keep it somewhere safe.</p><div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn dark bk">${B.ic('copy')}Download a backup</button><label class="btn ghost">Restore a backup<input type="file" accept=".bandachi,.json,application/json" class="rs" hidden></label><button class="btn ghost danger rsd">${B.sync.backend ? 'Refresh this device from the shared system' : 'Start again with sample data'}</button></div><h3 style="margin-top:26px">Sample data</h3><p class="muted" style="margin-top:0">The system now starts empty, ready for Bandachi's real records. For training, you can load made-up sample records and clear them again later. Real records are not touched.</p><div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn ghost lsd">${B.ic('plus')}Load sample data</button><button class="btn ghost danger csd">Clear sample data</button><button class="btn ghost bsd">Bring back what was cleared on this device</button></div>`;
  root.innerHTML = U.band({ title: 'Settings', sub: 'Only the admin sees this page.' }) + `<div class="content"><div class="card"><div class="tools">${U.tabs([['access', 'People and access'], ['org', 'Departments'], ['company', 'Company'], ['money', 'Tax and rates'], ['hours', 'Work hours'], ['sync', 'Online sync'], ['backup', 'Backup']], tab)}</div>${body}</div></div>`;
  U.bindTabs(root, k => { tab = k; again(); });
  B.pinReset.bindPanel(root, again);
  if (tab === 'sync') B.syncUI.bindSettings(root, again);
  if (tab === 'org') B.orgUI.bind(root, again);
  if (tab === 'company') B.approve.bindSigPanel(root, again);
  const fields = { company: COMPANY, money: MONEY, hours: HOURS }[tab];
  U.$$('.wd', root).forEach(b => (b.onclick = () => b.classList.toggle('on')));
  U.$('.svf', root)?.addEventListener('click', () => {
    const o = U.read(root, fields, { ...S() }); if (!o) return;
    if (tab === 'money') o.paye = U.$$('.pt', root).map((t, i) => [t.value.trim() ? B.n(t.value) : null, B.n(U.$$('.pr', root)[i].value)]);
    if (tab === 'hours') o.workDays = U.$$('.wd.on', root).map(b => +b.dataset.d);
    B.D.settings = o; B.save(); B.log('Settings changed'); U.toast('Saved');
  });
  U.$$('tr[data-u]', root).forEach(tr => {
    const u = B.get('users', tr.dataset.u);
    U.$('.rl', tr).onchange = e => {
      if (e.target.value === '__new') { e.target.value = u.role; return roleSheet({ mods: ['dashboard'] }, again, nr => { u.role = nr.id; B.put('users', u); B.log(`${u.name} is now ${nr.name}`); again(); }); }
      u.role = e.target.value; B.save(); B.log(`${u.name} is now ${B.role(u)?.name}`); U.toast(`${u.name}: ${B.role(u)?.name}`); };
    U.$$('.sn', tr).forEach(c => (c.onchange = () => { u.sens = U.$$('.sn:checked', tr).map(x => x.dataset.k); B.save(); B.log(`${u.name}: sensitive access ${c.checked ? 'approved' : 'removed'} for ${c.dataset.k}`); U.toast(c.checked ? 'Approved' : 'Access removed'); }));
    U.$('.um', tr).onclick = e => U.menu(e.currentTarget, [{ label: 'Reset PIN', icon: 'lock', fn: () => { u.pinHash = ''; u.fails = 0; u.lockUntil = 0; B.save(); U.toast(`${u.name} will set a new PIN at next sign-in`); again(); } }, { label: u.active ? 'Switch off sign-in' : 'Switch sign-in back on', icon: u.active ? 'x' : 'check', fn: () => { u.active = !u.active; B.save(); again(); } }]);
  });
  U.$$('.rolec', root).forEach(b => (b.onclick = () => { const r = B.get('roles', b.dataset.r); if (r.admin) return U.toast('The admin role always sees everything'); roleSheet(r, again); }));
  U.$$('.nr', root).forEach(b => b.addEventListener('click', () => roleSheet({ mods: ['dashboard'] }, again)));
  // backups hold bank details and pay, so they are locked with a passphrase (AES-256-GCM)
  U.$('.bk', root)?.addEventListener('click', async () => {
    const a = await U.dialog({ title: 'Lock the backup with a passphrase', text: 'The backup holds pay and bank details, so it is locked. Use at least 10 characters and keep the passphrase somewhere safe. Without it the backup cannot be opened.', ok: 'Download locked backup', html: '<div class="form" style="margin-top:10px"><div class="f wide"><label for="bp1">Passphrase</label><input id="bp1" type="password" autocomplete="new-password"></div><div class="f wide"><label for="bp2">Type it again</label><input id="bp2" type="password" autocomplete="new-password"></div></div>' });
    if (!a) return; if ((a.bp1 || '').length < 10) return U.toast('Use at least 10 characters'); if (a.bp1 !== a.bp2) return U.toast('The two passphrases did not match');
    try { const env = await B.crypto.seal(B.D, a.bp1); B.saveFile(`bandachi-backup-${B.today()}.bandachi`, new Blob([JSON.stringify(env)], { type: 'application/json' })); B.log('Locked backup downloaded'); } catch (e) { U.toast(e.message || 'Could not make the backup'); }
  });
  U.$('.rs', root)?.addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f || f.size > 20e6) return U.toast('That file is too big');
    try { let d = JSON.parse(await f.text());
      if (B.crypto.isSealed(d)) { const a = await U.dialog({ title: 'Unlock the backup', text: 'Type the passphrase this backup was locked with.', ok: 'Unlock', html: '<div class="form" style="margin-top:10px"><div class="f wide"><label for="bp1">Passphrase</label><input id="bp1" type="password" autocomplete="current-password"></div></div>' }); if (!a) return; try { d = await B.crypto.open(d, a.bp1 || ''); } catch { return U.toast('That passphrase did not open the backup'); } }
      if (!d.v || !Array.isArray(d.users)) throw 0; if (!(await U.dialog({ title: 'Replace everything with this backup?', text: B.sync.backend ? 'What is in the system now will be replaced, for everyone, once this device is online.' : 'What is in the system now will be replaced.', ok: 'Restore', danger: true }))) return; B.D = B.migrate(d); await B.saveNow(); location.reload(); } catch { U.toast('That is not a Bandachi backup'); }
  });
  U.$('.lsd', root)?.addEventListener('click', async () => { if (!(await U.dialog({ title: 'Load sample data?', text: 'Made-up clients, trips, staff and amounts will be added next to your real records, for everyone on the shared system. You can clear them again here.', ok: 'Load samples' }))) return; const n = B.loadSamples(); U.toast(`${n} sample records added`); again(); });
  U.$('.csd', root)?.addEventListener('click', async () => { if (!(await U.dialog({ title: 'Clear sample data?', text: 'Only the sample records are taken out, on every device. Real records stay. A copy of everything stays on this device.', ok: 'Clear it', danger: true }))) return; await B.clearSamples(); U.toast('Sample data cleared'); again(); });
  U.$('.bsd', root)?.addEventListener('click', async () => { const ok = await B.restoreCleared(); U.toast(ok ? 'What was cleared is back' : 'Nothing was cleared on this device'); again(); });
  U.$('.rsd', root)?.addEventListener('click', async () => {
    const shared = !!B.sync.backend;
    if (shared && B.sync.pending) return U.dialog({ title: 'Wait for the sync first', text: `${B.sync.pending} changes on this device have not gone up yet. Connect to the internet and let them send, then try again.`, cancel: '', ok: 'OK' });
    if (await U.dialog({ title: shared ? 'Refresh this device?' : 'Start again?', text: shared ? 'This clears this device\'s copy and downloads everything again from the shared system. Nobody else is affected.' : 'This removes everything and loads the sample data.', ok: shared ? 'Refresh this device' : 'Start again', danger: true })) { await B.sync.clearDevice(); location.reload(); }
  });
};

})();