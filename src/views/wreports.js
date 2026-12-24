/* views/wreports */
(()=>{
/* Weekly reports page. Staff write and send their own report each week; the admin reads every report, asks questions and marks each one checked. */
const U = B.ui, E = B.esc, R = B.wr;
let tab = '', who = '', mon = '';
const say = (to, text) => { B.D.messages.push({ id: 'm' + B.uid(), ch: 'dm:' + [B.session, to].sort().join('|'), from: B.session, at: new Date().toISOString(), text }); B.save(); };
const day = iso => (iso ? B.ymd(new Date(iso)) : '');
const pill = r => U.pill(...(r.status === 'Sent' && r.answered ? ['Answered, waiting for the admin', 'blue'] : R.PILL[r.status]));
const stars = n => `<span class="wstars" aria-label="${n} of 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= Math.round(n) ? 'on' : ''}">★</i>`).join('')}</span>`;
const flags = r => `${R.late(r) ? U.pill('Sent late', 'warn') : ''}${r.workload === 'Too much' ? U.pill('Workload too much', 'bad') : ''}${String(r.help || '').trim() ? U.pill('Asks for help', 'warn') : ''}`;

const FIELDS = [
  { k: 'summary', l: 'This week in short', t: 'area', wide: true, req: true, ph: 'Two or three lines on how the week went' },
  { k: 'done', l: 'Work done', t: 'area', wide: true, req: true, ph: 'What you did, one thing per line' },
  { k: 'wins', l: 'Results and wins', t: 'area', wide: true, ph: 'e.g. Got the DEC order delivered a day early' },
  { k: 'problems', l: 'Problems or delays', t: 'area', wide: true, ph: 'Anything that slowed you down, and why' },
  { k: 'help', l: 'Help needed from the admin', t: 'area', wide: true, ph: 'Leave empty if you need nothing' },
  { k: 'people', l: 'Clients, suppliers and people met', t: 'area', wide: true, ph: 'Who you met or called, and what came of it' },
  { k: 'next', l: 'Plan for next week', t: 'area', wide: true, req: true, ph: 'One thing per line. Next week you tick off what got done.' },
  { k: 'workload', l: 'How was your workload?', t: 'sel', o: [['', 'Choose…'], ...R.WORKLOAD.map(x => [x, x])] },
  { k: 'files', l: 'Photos or documents', t: 'files', wide: true }
];

// the week as the system saw it: figures, tasks finished with start, finish and time taken, and tasks still open
const facts = f => `<div class="wfacts"><div class="mini-figs"><div><b>${f.days}</b><span>days in${f.late ? `, ${f.late} late` : ''}</span></div><div><b>${B.work.hours(f.mins)}</b><span>active in the system</span></div><div><b>${f.done.length}</b><span>tasks finished</span></div></div>
  ${f.done.length ? `<div class="list wtasks">${f.done.map(t => `<div class="li"><span class="ic ok">${B.ic('check')}</span><span class="t"><b>${E(t.title)}</b><span>${t.start ? `Started ${B.d(day(t.start))}, ` : ''}finished ${B.d(day(t.end))} · took ${E(R.took(t.took))}${t.accepted ? '' : ' · waiting for the admin'}</span></span></div>`).join('')}</div>` : '<p class="muted">No tasks finished in the system this week.</p>'}
  ${f.open.length ? `<p class="muted wopen">Still open: ${f.open.map(t => E(t.title) + (t.due ? ` (due ${B.d(t.due)})` : '')).join(' · ')}</p>` : ''}</div>`;

const plan = (r, edit) => { const p = r.plan || []; if (!p.length) return ''; return `<div class="wplan"><h3>Last week's plan</h3>${p.map((t, i) => `<label class="check li"><input type="checkbox" data-pi="${i}" ${(r.planDone || [])[i] ? 'checked' : ''} ${edit ? '' : 'disabled'}><span class="box"><svg viewBox="0 0 16 16"><path d="M3 8.5l3 3 7-7"/></svg></span>${E(t)}</label>`).join('')}</div>`; };
const thread = r => (r.thread || []).length ? `<h3>Questions and answers</h3><div class="wthread">${r.thread.map(t => `<div class="wq ${t.by === r.user ? 'me' : 'adm'} ${t.kind}"><b>${E(B.name('users', t.by))}${t.kind === 'query' ? ' asked' : ''}</b><p>${E(t.t)}</p><small>${B.d(day(t.at))} ${new Date(t.at).toTimeString().slice(0, 5)}</small></div>`).join('')}</div>` : '';
const read = r => `${U.dl([['Week', R.label(r.week)], ['Staff member', E(B.name('users', r.user))], ['Stage', pill(r) + ' ' + flags(r)], ['Sent', r.sentAt ? B.d(day(r.sentAt)) + ' ' + new Date(r.sentAt).toTimeString().slice(0, 5) : 'Not yet'], r.status === 'Checked' && ['Checked', `${B.d(day(r.checkedAt))}${B.n(r.score) ? ' ' + stars(r.score) : ''}${r.adminNote ? ' · ' + E(r.adminNote) : ''}`]])}
  ${facts(r.facts || R.facts(r.user, r.week))}${plan(r, false)}
  ${FIELDS.filter(f => f.t === 'area' && String(r[f.k] || '').trim()).map(f => `<div class="wsec"><h3>${E(f.l)}</h3><p>${E(r[f.k])}</p></div>`).join('')}
  ${r.workload ? `<div class="wsec"><h3>Workload</h3><p>${E(r.workload)}</p></div>` : ''}${(r.files || []).length ? `<div class="wsec"><h3>Photos or documents</h3>${U.attach(r.files)}</div>` : ''}${thread(r)}`;

// write or change a report; staff only, for their own week
const edit = (w, again) => {
  const me = B.session, old = R.of(me, w), r = old ? { ...old } : { id: R.idOf(me, w), user: me, week: w, status: 'Draft', thread: [], made: Date.now(), plan: R.lastPlan(me, w) };
  if (!r.plan) r.plan = R.lastPlan(me, w);
  const f = R.facts(me, w);
  const sh = U.sheet({ title: `My report, ${R.label(w)}`, wide: true, body: `<div class="wrgrid"><aside><h3>Your week in the system</h3>${facts(f)}${plan(r, true)}<p class="muted" style="font-size:12px">Due ${E(R.dueText())}. This part fills itself from your check-ins, active time and tasks.</p></aside>
    <div>${f.done.length ? `<button class="btn ghost sm fill">${B.ic('plus')}Add my finished tasks to Work done</button>` : ''}${U.form(FIELDS, r)}</div></div>`,
    foot: `<span class="muted dsv"></span><span class="sp"></span><button class="btn ghost draft">Save draft</button><button class="btn dark send">${B.ic('check')}Send to the admin</button>` });
  U.$('.fill', sh.el)?.addEventListener('click', () => { const t = U.$('#f_done', sh.el), add = f.done.map(x => `• ${x.title} (took ${R.took(x.took)})`).filter(x => !t.value.includes(x)); t.value = [t.value.trim(), ...add].filter(Boolean).join('\n'); t.focus(); U.toast('Tasks added'); });
  const grab = () => { const o = U.peek(sh.el, FIELDS, r); o.files = U.read(sh.el, FIELDS.filter(x => x.t === 'files'), {}).files || r.files || []; o.planDone = (r.plan || []).map((_, i) => !!U.$(`[data-pi="${i}"]`, sh.el)?.checked); return o; };
  U.$('.draft', sh.el).onclick = () => { const o = grab(); if (o.status === 'Query' || o.status === 'Sent') return U.toast('Use Send to the admin to update a sent report'); B.put('wreports', { ...o, status: 'Draft', upd: new Date().toISOString() }); sh.close(); U.toast('Draft saved'); again(); };
  U.$('.send', sh.el).onclick = async () => {
    const chk = U.read(sh.el, FIELDS, {}); if (!chk) return;
    const o = { ...grab(), ...chk, planDone: grab().planDone }, wasQ = o.status === 'Query', first = !o.sentAt;
    o.status = 'Sent'; o.facts = R.facts(me, w); o.upd = new Date().toISOString();
    if (first) o.sentAt = o.upd; else o.resentAt = o.upd;
    if (wasQ) o.answered = true;
    B.put('wreports', o); B.log(`Weekly report for ${R.label(w)} sent${R.late(o) ? ' (late)' : ''}`);
    say('u_admin', `${B.name('users', me)} ${wasQ ? 'updated' : 'sent'} the weekly report for ${R.label(w)}.`);
    sh.close(); again(); U.success(wasQ ? 'Report updated' : 'Report sent', 'The admin will read it and mark it checked, or ask you a question.');
  };
};

const open = (id, again) => {
  const r = B.get('wreports', id); if (!r) return;
  const admin = B.isAdmin(), mine = r.user === B.session, live = ['Sent', 'Query'].includes(r.status);
  const canReply = mine && live, canEdit = mine && ['Draft', 'Query'].includes(r.status);
  const foot = `<button class="btn ghost dl">${B.ic('down')}PDF</button><button class="btn ghost dw">${B.ic('doc')}Word</button><span class="sp"></span>${canEdit ? `<button class="btn ghost ed">${B.ic('edit')}Change report</button>` : ''}${admin && live ? `<button class="btn ghost aq">Ask a question</button><button class="btn pri ck">${B.ic('check')}Mark as checked</button>` : ''}`;
  const sh = U.sheet({ title: `${B.name('users', r.user)}, ${R.label(r.week)}`, wide: true, body: read(r) + (canReply ? `<div class="form wreply"><div class="f wide"><label for="wrt">${r.status === 'Query' ? 'Your answer' : 'Add a note for the admin'}</label><textarea id="wrt" placeholder="Type here"></textarea></div><button class="btn dark rp">Send</button></div>` : ''), foot });
  const re = () => { sh.close(); again(); open(id, again); };
  U.$('.dl', sh.el).onclick = () => B.pdf(R.doc(r), R.fileName(r));
  U.$('.dw', sh.el).onclick = () => B.docx(R.doc(r), R.fileName(r));
  U.$('.ed', sh.el)?.addEventListener('click', () => { sh.close(); edit(r.week, again); });
  U.$('.rp', sh.el)?.addEventListener('click', () => {
    const t = U.$('#wrt', sh.el).value.trim(); if (!t) return U.shake(U.$('#wrt', sh.el).closest('.f'));
    const o = { ...r, thread: [...(r.thread || []), { by: B.session, at: new Date().toISOString(), t, kind: 'reply' }] };
    if (r.status === 'Query') { o.status = 'Sent'; o.answered = true; }
    B.put('wreports', o); say('u_admin', `${B.name('users', r.user)} answered on the weekly report for ${R.label(r.week)}: ${t}`); U.toast('Sent'); re();
  });
  U.$('.aq', sh.el)?.addEventListener('click', async () => {
    const a = await U.dialog({ title: 'Ask about this report', text: `${B.name('users', r.user)} gets your question as a message and answers on the report.`, ok: 'Send question', html: '<textarea id="aqt" style="width:100%;min-height:96px;margin-top:10px" placeholder="e.g. Which supplier did you use for the mops, and why?"></textarea>' });
    const t = String(a?.aqt || '').trim(); if (!t) return;
    B.put('wreports', { ...r, status: 'Query', answered: false, thread: [...(r.thread || []), { by: B.session, at: new Date().toISOString(), t, kind: 'query' }] });
    B.log(`Question on ${B.name('users', r.user)}'s weekly report`); say(r.user, `Question on your weekly report for ${R.label(r.week)}: ${t}`); U.toast('Question sent'); re();
  });
  U.$('.ck', sh.el)?.addEventListener('click', async e => {
    const btn = e.currentTarget;
    const pick = ev => { if (ev.target.name === 'wscore') document.getElementById('score').value = ev.target.value; };
    document.addEventListener('change', pick);
    const a = await U.dialog({ title: 'Mark this report checked?', text: 'Rate the week if you like. It counts in the month summary.', ok: 'Mark as checked', html: `<div class="wrate" role="radiogroup" aria-label="Rating, 1 to 5">${[5, 4, 3, 2, 1].map(i => `<input type="radio" name="wscore" value="${i}" id="ws${i}" aria-label="${i} of 5"><label for="ws${i}">★</label>`).join('')}</div><input type="hidden" id="score" value=""><textarea id="cknote" style="width:100%;min-height:70px;margin-top:10px" placeholder="A note for them (optional)"></textarea>` });
    document.removeEventListener('change', pick);
    if (!a) return; const score = B.n(a.score);
    B.put('wreports', { ...r, status: 'Checked', checkedBy: B.session, checkedAt: new Date().toISOString(), score, adminNote: String(a.cknote || '').trim() });
    B.log(`${B.name('users', r.user)}'s weekly report for ${R.label(r.week)} checked`); say(r.user, `Your weekly report for ${R.label(r.week)} is checked.${score ? ` Rating ${score} of 5.` : ''}${a.cknote ? ' ' + String(a.cknote).trim() : ''}`);
    U.confetti(btn); setTimeout(() => { sh.close(); again(); }, 450);
  });
};

const missing = () => { const w = R.monday(), lw = B.addDays(w, -7); return R.staff().flatMap(u => [lw, w].filter(x => x === w || R.overdue(x)).filter(x => !R.sent(R.of(u.id, x))).map(x => ({ id: `${u.id}|${x}`, u, w: x, r: R.of(u.id, x) }))); };
const remind = m => say(m.u.id, `Reminder: your weekly report for ${R.label(m.w)} is due ${R.dueText()}${R.overdue(m.w) ? ' and is now late' : ''}. Open Weekly reports to write it.`);

const adminPage = (root, again) => {
  const all = B.D.wreports.filter(r => R.sent(r) && (!who || r.user === who)), miss = missing().filter(m => !who || m.u.id === who);
  const g = { check: all.filter(r => r.status === 'Sent'), query: all.filter(r => r.status === 'Query'), done: all.filter(r => r.status === 'Checked') };
  tab = tab || 'check'; mon = mon || B.month(B.today());
  const row = [{ l: 'Report', v: r => `<b>${E(B.name('users', r.user))}</b><span class="sub">${R.label(r.week)}${r.sentAt ? ' · sent ' + B.d(day(r.sentAt)) : ''}</span>` }, { l: 'Stage', v: r => pill(r) + flags(r) }, { l: 'Rating', r: 1, v: r => (B.n(r.score) ? stars(r.score) : '—') }];
  const body = tab === 'miss' ? `${miss.length ? `<div class="tools"><span class="muted">Due ${E(R.dueText())}.</span><span class="sp"></span><button class="btn sm dark rall">Remind everyone</button></div>` : ''}${miss.length ? `<div class="list">${miss.map(m => `<div class="li"><span class="ic ${R.overdue(m.w) ? 'bad' : 'warn'}">${B.ic('doc')}</span><span class="t"><b>${E(m.u.name)}</b><span>${R.label(m.w)} · ${m.r ? 'draft started, not sent' : 'not started'}${R.overdue(m.w) ? ' · late' : ''}</span></span><button class="btn sm ghost" data-rm="${E(m.id)}">Remind</button></div>`).join('')}</div>` : '<p class="muted">Everyone has sent their report.</p>'}`
    : tab === 'month' ? `<div class="tools"><div class="chips">${B.calc.months(3).map(m => `<button class="chip ${m === mon ? 'on' : ''}" data-mon="${m}">${B.monthName(m)}</button>`).join('')}</div></div>${U.table([{ l: 'Name', v: x => `<b>${E(x.u.name)}</b>` }, { l: 'Reports', r: 1, v: x => `${x.m.sent} of ${x.m.weeks}` }, { l: 'On time', r: 1, v: x => String(x.m.onTime) }, { l: 'Rating', r: 1, v: x => (x.m.rating ? `${stars(x.m.rating)} ${x.m.rating.toFixed(1)}` : '—') }, { l: 'Tasks done', r: 1, v: x => String(x.m.tasks) }, { l: 'Average time per task', r: 1, v: x => (x.m.tasks ? R.took(x.m.avg) : '—') }, { l: 'Questions', r: 1, v: x => String(x.m.queries) }], R.staff().filter(u => !who || u.id === who).map(u => ({ id: u.id, u, m: R.month(u.id, mon) })), 'No staff yet.')}`
    : U.table(row, (g[tab] || []).sort((a, b) => b.week.localeCompare(a.week) || String(a.sentAt).localeCompare(String(b.sentAt))), tab === 'check' ? 'No reports waiting. You are up to date.' : 'Nothing here.');
  root.innerHTML = U.band({ title: 'Weekly reports', sub: `Each staff member sends a detailed report every week, due ${R.dueText()}. Read it, ask a question if something is unclear, then mark it checked.`,
    acts: `<button class="btn white due">${B.ic('clock')}Due day</button>`,
    figs: [{ l: 'To check', v: String(g.check.length), hot: g.check.length > 0 }, { l: 'Questions open', v: String(g.query.length) }, { l: 'Not sent', v: String(miss.length), hot: miss.some(m => R.overdue(m.w)) }] }) + `
  <div class="content"><div class="card"><div class="tools">${U.tabs([['check', 'To check'], ['query', 'Questions'], ['done', 'Checked'], ['miss', 'Not sent'], ['month', 'Month summary']], tab)}<span class="sp"></span><select class="wwho" aria-label="Staff member"><option value="">Everyone</option>${R.staff().map(u => `<option value="${E(u.id)}" ${u.id === who ? 'selected' : ''}>${E(u.name)}</option>`).join('')}</select></div>${body}</div></div>`;
  U.bindTabs(root, k => { tab = k; again(); });
  U.$('.wwho', root).onchange = e => { who = e.target.value; again(); };
  U.rowClicks(root, id => (tab === 'month' ? (who = id, tab = 'done', again()) : open(id, again)));
  U.$$('[data-mon]', root).forEach(b => (b.onclick = () => { mon = b.dataset.mon; again(); }));
  U.$$('[data-rm]', root).forEach(b => (b.onclick = () => { const m = miss.find(x => x.id === b.dataset.rm); remind(m); U.swapText(b, 'Reminded'); b.disabled = true; }));
  U.$('.rall', root)?.addEventListener('click', e => { miss.forEach(remind); U.toast(`Reminder sent to ${new Set(miss.map(m => m.u.id)).size} people`); e.currentTarget.disabled = true; });
  U.$('.due', root).onclick = async () => {
    const a = await U.dialog({ title: 'When are weekly reports due?', ok: 'Save', html: `<div class="form" style="margin-top:10px"><div class="f"><label for="rday">Day</label><select id="rday">${R.DAYS.map((d, i) => `<option value="${i}" ${i === R.day() ? 'selected' : ''}>${d}</option>`).join('')}</select></div><div class="f"><label for="rby">By (HH:MM)</label><input id="rby" value="${E(R.by())}"></div></div>` });
    if (!a) return; const by = /^\d{1,2}:\d{2}$/.test(String(a.rby).trim()) ? String(a.rby).trim().padStart(5, '0') : R.by();
    B.D.settings.reportDay = +a.rday; B.D.settings.reportBy = by; B.save(); U.toast(`Due ${R.dueText()}`); again();
  };
};

const staffPage = (root, again) => {
  const me = B.session, w = R.monday(), lw = B.addDays(w, -7), cur = R.of(me, w), last = R.of(me, lw);
  const mine = B.D.wreports.filter(r => r.user === me).sort((a, b) => b.week.localeCompare(a.week)), qs = mine.filter(r => r.status === 'Query');
  const lbl = !cur ? "Write this week's report" : cur.status === 'Draft' ? "Finish this week's report" : "Open this week's report";
  const rated = mine.filter(r => B.n(r.score));
  root.innerHTML = U.band({ title: 'My weekly reports', sub: `Send a detailed report every week, due ${R.dueText()}. Your tasks, days in and active time fill in by themselves.`,
    acts: `<button class="btn white wnow">${B.ic(cur ? 'doc' : 'plus')}${lbl}</button>`,
    figs: [{ l: 'This week', v: cur ? R.PILL[cur.status][0] : R.overdue(w) ? 'Late' : 'Not started', hot: !R.sent(cur) && R.overdue(w) }, { l: 'Questions to answer', v: String(qs.length), hot: qs.length > 0 }, { l: 'Average rating', v: rated.length ? (rated.reduce((s, r) => s + B.n(r.score), 0) / rated.length).toFixed(1) : '—' }] }) + `
  <div class="content">${!R.sent(last) && R.overdue(lw) ? `<div class="note warn">Last week's report (${R.label(lw)}) was not sent. <button class="btn sm ghost wlast">Write it now</button></div>` : ''}<div class="card">
  ${U.table([{ l: 'Week', v: r => `<b>${R.label(r.week)}</b><span class="sub">${r.sentAt ? 'Sent ' + B.d(day(r.sentAt)) : 'Not sent yet'}</span>` }, { l: 'Stage', v: r => pill(r) + (R.late(r) ? U.pill('Sent late', 'warn') : '') }, { l: 'Rating', r: 1, v: r => (B.n(r.score) ? stars(r.score) : '—') }], mine, 'No reports yet. Press the button above to write this week\'s report.')}</div></div>`;
  U.$('.wnow', root).onclick = () => (!cur || cur.status === 'Draft' ? edit(w, again) : open(cur.id, again));
  U.$('.wlast', root)?.addEventListener('click', () => edit(lw, again));
  U.rowClicks(root, id => { const r = B.get('wreports', id); r.status === 'Draft' ? edit(r.week, again) : open(id, again); });
};

B.views.weekly = (root, arg) => {
  const again = () => B.views.weekly(root);
  (B.isAdmin() ? adminPage : staffPage)(root, again);
  if (arg && B.get('wreports', arg)) open(arg, again);
};

// a card on a staff member's dashboard while this week's report waits, or a question waits for an answer
R.card = () => {
  const me = B.me(); if (!me?.staff || B.isAdmin()) return '';
  const w = R.monday(), cur = R.of(me.id, w), q = B.D.wreports.find(r => r.user === me.id && r.status === 'Query');
  if (R.sent(cur) && !q) return '';
  const late = !R.sent(cur) && R.overdue(w);
  return `<div class="card"><header><h2>Weekly report</h2><a class="more" href="#weekly">Open<i></i></a></header><div class="list"><a class="li" href="#weekly${q ? '/' + E(q.id) : ''}"><span class="ic ${q || late ? 'bad' : 'warn'}">${B.ic('doc')}</span><span class="t"><b>${q ? 'The admin asked a question on your report' : late ? "This week's report is late" : `This week's report is due ${E(R.dueText())}`}</b><span>${q ? R.label(q.week) : cur ? 'Draft started, not sent' : 'Not started'}</span></span></a></div></div>`;
};

})();
