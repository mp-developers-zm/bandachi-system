/* views/jobs */
(()=>{
/* Tasks from the admin: send a job to someone, they open it and work, log time, press Done; the admin accepts it or sends it back */
const U = B.ui, E = B.esc;
// New (not opened) -> Working (opened) -> Done (waiting for the admin) -> Accepted, or back to Working with a note
const PILL = { New: ['New', 'blue'], Working: ['Working on it', 'warn'], Done: ['Waiting for review', 'blue'], Accepted: ['Work accepted and completed', 'ok'] };
let tab = 'open';
const mins = j => (j.log || []).reduce((s, l) => s + B.n(l.mins), 0);
const say = (to, text) => { B.D.messages.push({ id: 'm' + B.uid(), ch: 'dm:' + [B.session, to].sort().join('|'), from: B.session, at: new Date().toISOString(), text }); B.save(); };
B.jobs = {};
B.jobs.mine = () => B.D.jobs.filter(j => j.to === B.session && j.status !== 'Accepted');
B.jobs.badge = () => (B.isAdmin() ? B.D.jobs.filter(j => j.status === 'Done').length : B.D.jobs.filter(j => j.to === B.session && (j.status === 'New' || j.back)).length);

const open = (id, again) => {
  const j = B.get('jobs', id), me = B.session, isMine = j.to === me, admin = B.isAdmin();
  if (isMine && j.status === 'New') { j.status = 'Working'; j.opened = new Date().toISOString(); B.log(`Task "${j.title}" opened`); B.save(); }
  const lk = j.link ? j.link.split(':') : null, lrec = lk && B.get(lk[0], lk[1]);
  const extra = `${(j.checklist || []).length ? `<h3>Checklist</h3><div class="list jcheck">${j.checklist.map((c, i) => `<label class="check li"><input type="checkbox" data-ci="${i}" ${c.done ? 'checked' : ''} ${isMine && j.status === 'Working' ? '' : 'disabled'}><span class="box"><svg viewBox="0 0 16 16"><path d="M3 8.5l3 3 7-7"/></svg></span>${E(c.t)}</label>`).join('')}</div>` : ''}${j.donePhoto ? `<h3>Photo of the finished work</h3>${U.thumb(j.donePhoto, 'Finished work', 'proof')}` : ''}${isMine && j.status === 'Working' && j.proof ? U.form([{ k: 'donePhoto', l: 'Photo of the finished work (needed before Done)', t: 'photo', wide: true, max: 1200 }], {}) : ''}`;
  const body = `${U.dl([['For', E(B.name('users', j.to))], ['From', E(B.name('users', j.from))], ['Kind of work', E(j.type ? j.type.replace(': ', ' · ') : 'General')], ['How urgent', j.priority === 'Urgent' ? U.pill('Urgent', 'bad') : E(j.priority || 'Normal')], ['Where', E(j.place || '—')], ['Linked to', lrec ? `<a href="#${lk[0]}/${E(lk[1])}">${E(lrec.no || lrec.ref || lrec.name || lrec.title || '')}</a>` : '—'], ['Due', j.due ? B.d(j.due) + (j.time ? ' by ' + E(j.time) : '') : 'No date'], ['Stage', U.pill(...PILL[j.status])], ['Time so far', B.work.hours(mins(j))]])}
    <p style="white-space:pre-wrap;margin:16px 0">${E(j.details || '')}</p>${extra}${j.back ? `<p class="note warn"><b>Sent back:</b> ${E(j.back)}</p>` : ''}
    <h3>Time spent</h3><div class="list">${(j.log || []).map(l => `<div class="li"><span class="ic">${B.ic('check')}</span><span class="t"><b>${B.work.hours(B.n(l.mins))}${l.note ? ' · ' + E(l.note) : ''}</b><span>${B.d(l.date)}</span></span></div>`).join('') || '<p class="muted">No time logged yet.</p>'}</div>
    ${isMine && j.status === 'Working' ? `<div class="form" style="margin-top:12px;grid-template-columns:110px 1fr auto;align-items:end"><div class="f"><label>Minutes</label><input class="lm" inputmode="numeric" placeholder="45"></div><div class="f"><label>What you did</label><input class="ln" placeholder="e.g. got prices from two suppliers"></div><button class="btn ghost lg">Log time</button></div>` : ''}`;
  const foot = isMine && j.status === 'Working' ? `<span class="sp"></span><button class="btn pri dn">${B.ic('check')}Done</button>`
    : admin && j.status === 'Done' ? `<button class="btn ghost danger sb">Send back</button><span class="sp"></span><button class="btn pri ac">${B.ic('check')}Accept the work</button>`
    : admin && j.status !== 'Accepted' ? `<button class="btn ghost danger rm">${B.ic('trash')}Remove task</button><span class="sp"></span>` : '';
  const sh = U.sheet({ title: j.title, body, foot });
  const re = () => { sh.close(); again(); open(id, again); };
  U.$('.lg', sh.el)?.addEventListener('click', () => { const m = B.n(U.$('.lm', sh.el).value); if (!m) return U.shake(U.$('.lm', sh.el).closest('.f')); (j.log = j.log || []).push({ date: B.today(), mins: m, note: U.$('.ln', sh.el).value.trim() }); B.save(); U.toast('Time logged'); re(); });
  U.$$('[data-ci]', sh.el).forEach(c => (c.onchange = () => { j.checklist[+c.dataset.ci].done = c.checked; B.save(); }));
  U.$('.dn', sh.el)?.addEventListener('click', async () => {
    if (j.proof) { const ph = U.$('#f_donePhoto', sh.el)?.value; if (!ph) { U.toast('Add a photo of the finished work first'); return U.shake(U.$('.fphoto', sh.el)); } j.donePhoto = { data: ph, type: 'image/jpeg', name: 'done.jpg' }; }
    const r = await U.dialog({ title: 'Mark this task done?', text: 'How long did it take in total? Add any time not logged yet.', ok: 'Done', html: `<div class="form" style="margin-top:12px"><div class="f"><label>More minutes</label><input id="dmins" inputmode="numeric" value="0"></div></div>` });
    if (!r) return; const extra = B.n(r.dmins); if (extra) (j.log = j.log || []).push({ date: B.today(), mins: extra, note: 'Finishing' });
    if (!mins(j)) { U.toast('Please put in how long it took'); return; }
    j.status = 'Done'; j.doneAt = new Date().toISOString(); j.back = ''; B.log(`Task "${j.title}" done in ${B.work.hours(mins(j))}`); say(j.from, `Done: ${j.title} (${B.work.hours(mins(j))})`); sh.close(); again(); U.success('Sent for review', 'The admin will check it and accept it or send it back.');
  });
  U.$('.ac', sh.el)?.addEventListener('click', e => { j.status = 'Accepted'; j.acceptedAt = new Date().toISOString(); B.log(`Task "${j.title}" accepted`); say(j.to, `Work accepted and completed: ${j.title}. Thank you.`); U.confetti(e.currentTarget); setTimeout(() => { sh.close(); again(); }, 500); });
  U.$('.sb', sh.el)?.addEventListener('click', async () => {
    const r = await U.dialog({ title: 'Send this back?', text: 'Say what still needs doing. They will get it as a message.', ok: 'Send back', danger: true, html: `<textarea id="bwhy" style="width:100%;min-height:90px;margin-top:10px">Work hasn't been completed properly. </textarea>` });
    if (!r) return; const why = String(r.bwhy || '').trim() || "Work hasn't been completed properly.";
    j.status = 'Working'; j.back = why; B.log(`Task "${j.title}" sent back`); say(j.to, `${j.title}: ${why}`); sh.close(); again();
  });
  U.$('.rm', sh.el)?.addEventListener('click', async () => { if (await U.dialog({ title: 'Remove this task?', ok: 'Remove', danger: true })) { B.del('jobs', id); sh.close(); again(); } });
};

// kinds of work to hand out, grouped by part of the business; the admin can add more of their own
const TYPES = {
  Logistics: ['Load a truck', 'Offload at the client', 'Deliver goods', 'Prepare a truck for a trip', 'Daily truck check', 'Fuel run', 'Collect the signed POD', 'Prepare border documents', 'Weighbridge and permits', 'Follow up a late truck'],
  Projects: ['Site visit', 'Electrical installation', 'Water system installation', 'Supervise the site team', 'Pick up materials', 'Take site photos and measurements', 'Snag list and hand-over', 'Safety talk on site'],
  Tenders: ['Prepare tender documents', 'Get supplier quotations', 'Price the bid', 'Renew a compliance paper', 'Submit the bid', 'Attend a site visit or clarification meeting'],
  Office: ['Make a quotation', 'Make an invoice', 'Send statements', 'Follow up a payment', 'Bank deposit or banking', 'Filing and scanning', 'Call a client back', 'Write a letter', 'Pay a supplier'],
  Stores: ['Stock count', 'Receive a delivery', 'Issue stock to a job', 'Order stock that is low', 'Tidy and label the store'],
  Workshop: ['Truck service', 'Repair a breakdown', 'Find a spare part', 'Tyre change or rotation', 'Book a fitness or road tax renewal']
};
const typeOpts = () => [['', 'Pick a kind of work…'], ...Object.entries(TYPES).flatMap(([g, l]) => l.map(t => [`${g}: ${t}`, `${g} · ${t}`])), ...(B.D.settings.taskTypes || []).map(t => [`Custom: ${t}`, `Your own · ${t}`]), ['other', 'Something else (type it below)']];
const LINKS = () => [['', 'Not linked'], ...B.D.trips.filter(t => !['Invoiced', 'Cancelled'].includes(t.status)).map(t => [`trips:${t.id}`, `Trip ${t.no || ''} ${t.from} to ${t.to}`]), ...B.D.tenders.filter(t => !['Completed', 'Lost'].includes(t.status)).map(t => [`tenders:${t.id}`, `Tender ${t.ref}`]), ...B.D.clients.map(c => [`clients:${c.id}`, `Client ${c.name}`]), ...B.D.projects.map(p => [`projects:${p.id}`, `Project ${p.name || p.title || ''}`])];
const JFIELDS = () => [
  { t: 'h', l: 'The work' },
  { k: 'type', l: 'Kind of work', t: 'sel', o: typeOpts, wide: true },
  { k: 'title', l: 'Task', req: true, wide: true, ph: 'e.g. Make a quotation for Copperbelt Millers', hint: 'Filled in from the kind of work. Change it to say exactly what to do.' },
  { k: 'details', l: 'Details', t: 'area', wide: true },
  { k: 'steps', l: 'Checklist, one step per line', t: 'area', wide: true, ph: 'Check tyres\nCheck oil\nTake a photo of the load' },
  { t: 'h', l: 'Who and when' },
  { k: 'to', l: 'Give it to', t: 'sel', req: true, o: U.refOpts('users', 'name', u => u.active && u.id !== 'u_admin') }, { k: 'priority', l: 'How urgent', t: 'sel', o: ['Normal', 'Urgent', 'Low'] },
  { k: 'due', l: 'Due', t: 'date' }, { k: 'time', l: 'By what time', ph: 'e.g. 14:00' },
  { k: 'place', l: 'Where', ph: 'e.g. Kitwe yard, Chingola site' }, { k: 'link', l: 'Linked to', t: 'sel', o: LINKS },
  { k: 'proof', l: 'Ask for a photo when it is done', t: 'check', wide: true }
];
B.taskTypes = TYPES;
B.views.tasks = (root, arg) => {
  const again = () => B.views.tasks(root), admin = B.isAdmin(), base = admin ? B.D.jobs : B.D.jobs.filter(j => j.to === B.session);
  const groups = { open: base.filter(j => j.status === 'New' || j.status === 'Working'), review: base.filter(j => j.status === 'Done'), done: base.filter(j => j.status === 'Accepted') };
  const list = groups[tab].sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
  root.innerHTML = U.band({ title: admin ? 'Tasks' : 'My tasks', sub: admin ? 'Send a job to anyone. They open it, log their time and press Done. You accept the work or send it back with a note.' : 'Jobs from the admin. Open one to start, log your time as you go, then press Done.',
    acts: admin ? `<button class="btn white add">${B.ic('plus')}Give a task</button>` : '',
    figs: [{ l: 'Open', v: String(groups.open.length) }, { l: admin ? 'To review' : 'Waiting for review', v: String(groups.review.length), hot: admin && groups.review.length > 0 }, { l: 'Completed', v: String(groups.done.length) }] }) + `
  <div class="content"><div class="card"><div class="tools">${U.tabs([['open', 'Open'], ['review', admin ? 'To review' : 'Waiting for review'], ['done', 'Completed']], tab)}</div>
  ${U.table([{ l: 'Task', v: j => `<b>${E(j.title)}</b>${j.priority === 'Urgent' ? ' ' + U.pill('Urgent', 'bad') : ''}<span class="sub">${j.type ? E(j.type.split(':')[0]) + ' · ' : ''}${admin ? E(B.name('users', j.to)) + ' · ' : ''}${j.due ? 'due ' + B.d(j.due) : 'no date'}${j.back ? ' · sent back' : ''}</span>` }, { l: 'Time', r: 1, v: j => B.work.hours(mins(j)) }, { l: 'Stage', v: j => U.pill(...(j.back && j.status === 'Working' ? ['Sent back', 'bad'] : PILL[j.status])) }], list, tab === 'open' ? 'No open tasks.' : 'Nothing here.')}</div></div>`;
  U.bindTabs(root, k => { tab = k; again(); });
  U.rowClicks(root, id => open(id, again));
  U.$('.add', root)?.addEventListener('click', () => {
    U.edit({ title: 'Give a task', coll: 'jobs', wide: true, rec: { status: 'New', from: B.session, log: [], sent: new Date().toISOString(), priority: 'Normal' }, fields: JFIELDS(),
      onSave: (o, isNew) => { if (o && isNew) { o.checklist = String(o.steps || '').split('\n').map(x => x.trim()).filter(Boolean).map(t => ({ t, done: false })); B.save(); B.log(`Task "${o.title}" given to ${B.name('users', o.to)}`); say(o.to, `New task for you${o.priority === 'Urgent' ? ' (urgent)' : ''}: ${o.title}. Open Tasks to start.`); } again(); } });
    const sh = [...document.querySelectorAll('.sheet-wrap')].pop(), ty = sh && U.$('#f_type', sh), ti = sh && U.$('#f_title', sh);
    if (ty) ty.onchange = () => { if (ty.value && ty.value !== 'other' && (!ti.value || ti.dataset.auto)) { ti.value = ty.value.split(': ').slice(1).join(': '); ti.dataset.auto = '1'; } if (ty.value === 'other') { ti.value = ''; delete ti.dataset.auto; ti.focus(); } };
    if (ti) ti.oninput = () => delete ti.dataset.auto;
    if (sh && B.isAdmin()) U.$('.sheet>footer', sh)?.insertAdjacentHTML('afterbegin', '<button class="btn ghost sm ntt">' + B.ic('plus') + 'Add a kind of work</button>');
    U.$('.ntt', sh)?.addEventListener('click', async () => { const r = await U.dialog({ title: 'Add a kind of work', ok: 'Add', html: '<div class="form" style="margin-top:10px"><div class="f wide"><label for="ntt">Name it</label><input id="ntt" placeholder="e.g. Generator service"></div></div>' }); const v = String(r?.ntt || '').trim(); if (!v) return; (B.D.settings.taskTypes = B.D.settings.taskTypes || []).push(v); B.save(); ty.insertAdjacentHTML('beforeend', `<option value="Custom: ${E(v)}">Your own · ${E(v)}</option>`); ty.value = 'Custom: ' + v; ty.onchange(); U.toast('Added to the list'); });
  });
  if (arg && B.get('jobs', arg)) open(arg, again);
};
B.seedJobs = d => {
  const T = B.today(), u = r => d.users.find(x => x.role === r && x.staff)?.id, now = new Date().toISOString();
  d.jobs = [
    { id: 'j1', title: 'Make a quotation for Copperbelt Millers, two loads Kitwe to Lusaka', details: 'They called this morning. Two 30-tonne loads next week. Use the trip price calculator.', to: u('r_log'), from: 'u_admin', due: T, status: 'New', log: [], sent: now },
    { id: 'j2', title: 'Get three supplier prices for 110 mm HDPE pipes', details: '20 pipes, PN10, delivered to Chingola.', to: u('r_store'), from: 'u_admin', due: B.addDays(T, 1), status: 'Working', log: [{ date: T, mins: 40, note: 'Called two suppliers' }], sent: now },
    { id: 'j3', title: 'Renew the ZICTA dealer certificate', details: 'It expired on 10 December. Start the renewal and bring the receipt.', to: u('r_proj'), from: 'u_admin', due: B.addDays(T, 3), status: 'Done', log: [{ date: B.addDays(T, -1), mins: 90, note: 'Filled the form' }, { date: T, mins: 35, note: 'Paid and got the receipt' }], sent: now },
    { id: 'j4', title: 'Send November statements to all clients who owe', details: '', to: u('r_acc'), from: 'u_admin', due: B.addDays(T, -2), status: 'Accepted', log: [{ date: B.addDays(T, -2), mins: 75, note: '' }], sent: now }
  ];
};

})();