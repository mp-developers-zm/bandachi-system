/* core/wreport */
(()=>{
/* Weekly reports: each staff member writes one report a week from their own account; the admin reads them, asks questions and marks them checked.
   Draft -> Sent (waiting for the admin) -> Query (the admin asked something) -> Sent again when answered -> Checked */
const E = B.esc, S = () => B.D.settings;
const R = B.wr = {};
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
R.DAYS = DAYS;
R.PILL = { Draft: ['Draft, not sent', 'plain'], Sent: ['Waiting for the admin', 'blue'], Query: ['Question from the admin', 'warn'], Checked: ['Checked', 'ok'] };
R.WORKLOAD = ['Light', 'About right', 'Heavy', 'Too much'];

R.monday = (d = B.today()) => { const x = B.date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return B.ymd(x); };
R.label = w => `${B.d(w)} to ${B.d(B.addDays(w, 6))}`;
R.idOf = (user, w) => `wr-${user}-${w}`;
R.of = (user, w) => B.get('wreports', R.idOf(user, w));
R.day = () => (S().reportDay ?? 5);
R.by = () => S().reportBy || '17:00';
R.dueText = () => `${DAYS[R.day()]} by ${R.by()}`;
// the moment a week's report is due, on this device's clock
R.dueAt = w => new Date(`${B.addDays(w, (R.day() + 6) % 7)}T${R.by()}:00`);
R.overdue = w => Date.now() > R.dueAt(w).getTime();
R.late = r => !!r.sentAt && new Date(r.sentAt) > R.dueAt(r.week);
R.staff = () => B.D.users.filter(u => u.staff && u.active && u.id !== 'u_admin');
R.sent = r => r && r.status !== 'Draft';

const localDay = iso => (iso ? B.ymd(new Date(iso)) : '');
const between = (a, b) => (a && b ? Math.max(0, Math.round((new Date(b) - new Date(a)) / 60000)) : 0);
const logged = j => (j.log || []).reduce((s, l) => s + B.n(l.mins), 0);
R.took = m => (m >= 1440 ? `${Math.floor(m / 1440)} day${m >= 2880 ? 's' : ''} ${B.work.hours(m % 1440)}` : B.work.hours(m));

// what the system already knows about one person's week: tasks finished, tasks still open, days in, late days and active hours
R.facts = (user, w) => {
  const end = B.addDays(w, 6), inW = d => !!d && d >= w && d <= end;
  const att = B.D.attendance.filter(a => a.user === user && inW(a.date));
  const mins = B.D.work.filter(x => x.user === user && inW(x.date)).reduce((s, x) => s + B.n(x.mins), 0);
  const mine = B.D.jobs.filter(j => j.to === user);
  const done = mine.filter(j => ['Done', 'Accepted'].includes(j.status) && inW(localDay(j.doneAt))).map(j => ({ id: j.id, title: j.title, start: j.opened || j.sent || '', end: j.doneAt, took: between(j.opened || j.sent, j.doneAt), logged: logged(j), accepted: j.status === 'Accepted' }));
  const open = mine.filter(j => ['New', 'Working'].includes(j.status)).map(j => ({ id: j.id, title: j.title, due: j.due || '', back: !!j.back }));
  return { days: att.length, late: att.filter(a => a.late).length, mins, done, open, at: new Date().toISOString() };
};
R.lastPlan = (user, w) => String(R.of(user, B.addDays(w, -7))?.next || '').split('\n').map(x => x.replace(/^[\s•*-]+/, '').trim()).filter(Boolean);

// a person's month: how many weeks had a report, how many on time, average rating, tasks done and how fast
R.month = (user, m) => {
  const reps = B.D.wreports.filter(r => r.user === user && R.sent(r) && B.month(r.week) === m);
  const weeks = []; for (let d = R.monday(`${m}-01`); B.month(d) <= m; d = B.addDays(d, 7)) if (B.month(d) === m && d <= B.today()) weeks.push(d);
  const rated = reps.filter(r => B.n(r.score));
  const jobs = B.D.jobs.filter(j => j.to === user && ['Done', 'Accepted'].includes(j.status) && B.month(localDay(j.doneAt)) === m);
  const avg = jobs.length ? Math.round(jobs.reduce((s, j) => s + between(j.opened || j.sent, j.doneAt), 0) / jobs.length) : 0;
  return { weeks: weeks.length, sent: reps.length, onTime: reps.filter(r => !R.late(r)).length, rating: rated.length ? rated.reduce((s, r) => s + B.n(r.score), 0) / rated.length : 0, tasks: jobs.length, avg, queries: reps.reduce((s, r) => s + (r.thread || []).filter(t => t.kind === 'query').length, 0) };
};

R.badge = () => {
  if (B.isAdmin()) return B.D.wreports.filter(r => r.status === 'Sent').length;
  const me = B.me(); if (!me?.staff) return 0;
  const w = R.monday(), mine = R.of(me.id, w);
  return B.D.wreports.filter(r => r.user === me.id && r.status === 'Query').length + (!R.sent(mine) && new Date().getDay() === R.day() ? 1 : R.overdue(w) && !R.sent(mine) ? 1 : 0);
};

// the printable copy, on the letterhead
const sec = (lab, txt) => (String(txt || '').trim() ? `<div class="terms wrs"><div class="lab">${lab}</div><p>${E(txt).replace(/\n/g, '<br>')}</p></div>` : '');
R.doc = r => {
  const P = B.docParts, f = r.facts || {}, u = B.get('users', r.user) || {}, role = B.get('roles', u.role)?.name || '';
  const tasks = (f.done || []).map((t, i) => `<tr><td class="no">${B.pad(i + 1, 2)}</td><td><b>${E(t.title)}</b><small>${t.start ? `Started ${B.d(localDay(t.start))}, ` : ''}finished ${B.d(localDay(t.end))}</small></td><td></td><td></td><td class="r">${E(R.took(t.took))}</td></tr>`).join('');
  return `<article class="doc">${P.head()}<div class="ttl"><small>FOR THE OFFICE</small><h1>Weekly report</h1></div>
  ${P.hd(`<small>STAFF MEMBER</small><h2>${E(u.name || '—')}</h2><p>${E(role)}</p>`, '', [['WEEK', R.label(r.week)], ['SENT', r.sentAt ? B.d(localDay(r.sentAt)) + (R.late(r) ? ' (late)' : '') : 'Not sent'], ['DAYS IN', `${f.days || 0}${f.late ? `, ${f.late} late` : ''}`], ['STATUS', R.PILL[r.status][0]]])}
  ${tasks ? `<table class="tbl"><thead><tr><th>NO.</th><th>TASKS FINISHED THIS WEEK</th><th></th><th></th><th class="r">TIME TAKEN</th></tr></thead><tbody>${tasks}</tbody></table>` : ''}
  ${sec('THIS WEEK IN SHORT', r.summary)}${sec('WORK DONE', r.done)}${sec('RESULTS AND WINS', r.wins)}${sec('PROBLEMS OR DELAYS', r.problems)}${sec('HELP NEEDED', r.help)}${sec('CLIENTS, SUPPLIERS AND PEOPLE MET', r.people)}${sec('PLAN FOR NEXT WEEK', r.next)}
  ${r.workload ? sec('WORKLOAD', r.workload) : ''}
  ${(r.thread || []).length ? sec('QUESTIONS AND ANSWERS', r.thread.map(t => `${B.name('users', t.by)} (${B.d(localDay(t.at))}): ${t.t}`).join('\n')) : ''}
  ${r.status === 'Checked' ? sec('CHECKED', `Checked by ${B.issuer(r.checkedBy)} on ${B.dlong(localDay(r.checkedAt))}${B.n(r.score) ? `. Rating ${r.score} of 5` : ''}${r.adminNote ? `. ${r.adminNote}` : ''}`) : ''}
  ${P.foot()}</article>`;
};
R.fileName = r => `Weekly report ${B.name('users', r.user)} ${r.week}.pdf`;

})();
