/* core/cosign */
(()=>{
/* Letters on the headed paper need two approvals: the Chairman (the admin account) and the Secretary
   chosen in Settings, each from their own account. Each signature goes on the letter only when that person
   approves this exact version, and the letter prints or downloads only once both have. The Secretary's
   approval is kept in "signoffs", which the server lets each person write only for themselves. */
const A = B.approve, I = A._, U = () => B.ui, E = B.esc, S = () => B.D.settings;
const isLetter = key => String(key).startsWith('letter:');
const soId = (key, u) => I.idOf(key).slice(0, 88) + '__' + String(u).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 30);
const secOf = key => { const u = S().secUser; return u ? B.D.signoffs?.find(x => x.id === soId(key, u) && x.key === key && x.by === u) : null; };
const unesc = v => String(v || '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const day = at => (at ? B.d(String(at).slice(0, 10)) : '');
const raw = key => I.base.get(key) || '';

A.isSigner = () => !!S().secUser && B.session === S().secUser;
A.coNeeds = key => isLetter(key) && !!S().secUser;
A.coOk = (key, fp) => { const s = secOf(key); return !!(s && fp && s.fp === fp); };
A.coState = (key, html) => (A.coNeeds(key) ? `${I.chairOk(key, html) ? 1 : 0}${A.coOk(key, I.fpOf(html)) ? 1 : 0}` : '');
// letters still waiting for the Secretary
A.coWaiting = () => !S().secUser ? [] : B.D.letters.filter(r => { const key = `letter:${r.id}`, s = secOf(key); if (!s) return true; const f = I.fpOf(raw(key)); return f ? s.fp !== f : false; });

// each signer's signature, only where that signer approved this version
A.coStamp = (html, a, full, key, rawHtml) => {
  const k = key || unesc(/data-dk="([^"]*)"/.exec(html)?.[1]), r = rawHtml || raw(k), so = secOf(k);
  const chairIn = full || I.chairOk(k, r), secIn = !!so && (full || A.coOk(k, I.fpOf(r)));
  const put = (h, who, img, alt, at) => h.replace(`<div class="lsgi" data-who="${who}"></div>`, `<div class="lsgi" data-who="${who}">${img ? `<img src="${E(img)}" alt="${E(alt)}">` : ''}</div>`)
    .replace(`<div class="lsgd" data-who="${who}">Date: ____________________</div>`, `<div class="lsgd" data-who="${who}">Date: ${E(day(at))}</div>`);
  let h = html;
  if (chairIn) h = put(h, 'chair', I.sig(), 'Signature of the Chairman', a?.at);
  if (secIn) h = put(h, 'sec', so.sig, 'Signature of the Secretary', so.at);
  return h;
};

// the Secretary approves from their own account; their saved signature goes with the approval
A.signoff = async key => {
  if (!A.isSigner() || !A.coNeeds(key)) return false;
  if (!B.me()?.sig && !(await A.sigSheet(true))) return false;
  const me = B.me(), x = I.argsOf(key); if (!x || !me?.sig) { U().toast('That letter is no longer here'); return false; }
  const html = I.build(x[0], x[1]); I.remember(I.base, key, html);
  const fp = await B.crypto.digest(html); I.remember(I.fps, html, fp);
  const title = S().secTitle || 'Secretary';
  B.put('signoffs', { id: soId(key, B.session), key, fp, by: B.session, name: S().secName || me.name, title, sig: me.sig, at: new Date().toISOString() });
  B.log(`Approved ${A.titleOf(key)} as ${title}`);
  A.refresh(key); return true;
};
A.unsign = key => { const s = secOf(key); if (s && s.by === B.session) { B.del('signoffs', s.id); B.log(`Took back the approval of ${A.titleOf(key)}`); A.refresh(key); } };

const people = () => { const ps = B.letterSigners(); return { c: ps.find(p => p.who === 'chair'), s: ps.find(p => p.who === 'sec') }; };
// printing or downloading a letter: whoever is signed in approves their own part, then it goes out once both have
A.coGate = async (key, out, verb) => {
  if (!A.coNeeds(key)) return false;
  const r = raw(key), fp = I.fpOf(r) || await B.crypto.digest(r), { c, s } = people(), what = verb === 'print' ? 'printed' : 'downloaded';
  const chair = I.chairOk(key, r), sec = A.coOk(key, fp);
  if (B.isAdmin() && !chair) {
    if (!I.sig() && !(await A.sigSheet())) return true;
    if (!(await U().dialog({ title: `Approve ${A.titleOf(key)} as ${c.title}?`, text: sec ? `Your signature goes on it. ${s.name} has already approved it as ${s.title}, so it can then be ${what}.` : `Your signature goes on it. It can be ${what} once ${s.name} also approves it as ${s.title}, from their own account.`, ok: 'Approve and sign' }))) return true;
    if (!(await A.approve(key))) return true;
  } else if (A.isSigner() && !sec) {
    if (!(await U().dialog({ title: `Approve ${A.titleOf(key)} as ${s.title}?`, text: chair ? `Your saved signature goes on it. ${c.name} has already approved it as ${c.title}, so it can then be ${what}.` : `Your saved signature goes on it. It can be ${what} once ${c.name} also approves it as ${c.title}.`, ok: 'Approve and sign' }))) return true;
    if (!(await A.signoff(key))) return true;
  }
  if (await A.isOk(key)) { out(A.signedHtml(key)); return true; }
  A.request(key);
  const r2 = raw(key), left = [!I.chairOk(key, r2) && `${c.title} (${c.name})`, !A.coOk(key, I.fpOf(r2)) && `${s.title} (${s.name})`].filter(Boolean).join(' and ');
  U().dialog({ title: 'Waiting for approval', text: `Letters need two approvals, each from the signer's own account. Still to approve: ${left}. It can be ${what} once both have approved.`, cancel: '', ok: 'OK' });
  return true;
};

// the bar above a letter: who has approved, and the button for whoever is signed in
A.coBar = key => {
  if (!A.coNeeds(key)) return '';
  const r = raw(key), ch = I.chairOk(key, r), sc = A.coOk(key, I.fpOf(r)), all = ch && sc, { c, s } = people(), k = E(key);
  const tag = (ok, p) => `<span class="${ok ? 'y' : 'n'}">${B.ic(ok ? 'check' : 'lock')}${E(p.title)}, ${E(p.name)}: ${ok ? 'approved' : 'waiting'}</span>`;
  const btn = B.isAdmin() ? (ch ? `<button class="btn sm ghost apv-undo" data-dk="${k}">Take back mine</button>` : `<button class="btn sm dark apv-go" data-dk="${k}">${B.ic('check')}Approve and sign</button>`)
    : A.isSigner() ? (sc ? `<button class="btn sm ghost co-undo" data-dk="${k}">Take back mine</button>` : `<button class="btn sm dark co-go" data-dk="${k}">${B.ic('check')}Approve and sign</button>`) : '';
  return `<div class="apv ${all ? 'ok' : 'draft'}" data-dk="${k}">${B.ic(all ? 'check' : 'lock')}<span><b>${all ? 'Approved by both signers.' : 'Needs two approvals.'}</b> ${all ? 'Ready to print or download.' : 'It can be printed or downloaded once both approve, each from their own account.'}<span class="who">${tag(ch, c)}${tag(sc, s)}</span></span>${btn}</div>`;
};
document.addEventListener('click', async e => {
  const go = e.target.closest?.('.co-go'), undo = e.target.closest?.('.co-undo');
  if (go) { go.disabled = true; if (await A.signoff(unesc(go.dataset.dk))) U().toast('Approved and signed'); else go.disabled = false; }
  if (undo && await U().dialog({ title: 'Take back your approval?', text: 'Your signature comes off the letter, and it cannot be printed until you approve it again.', ok: 'Take back', danger: true })) A.unsign(unesc(undo.dataset.dk));
});

// the Secretary's Approvals page: the letters waiting for them, and their own signature
const view = B.views.approvals;
B.views.approvals = (root, arg) => {
  if (B.isAdmin() || !A.isSigner()) return view(root, arg);
  const ui = U(), again = () => B.views.approvals(root), list = A.coWaiting(), done = B.D.letters.filter(r => !list.includes(r));
  const row = (r, act) => `<div class="li"><span class="ic${act ? '' : ' ok'}">${B.ic(act ? 'doc' : 'check')}</span><span class="t"><b>${E(r.no || '')}</b><span>${E(r.subject || '')} · ${E(B.d(r.date))}</span></span><button class="btn sm ghost co-see" data-id="${E(r.id)}">See it</button></div>`;
  root.innerHTML = ui.band({ title: 'Approvals', sub: `Letters need your approval as ${S().secTitle || 'Secretary'} before they can be printed. Your saved signature goes on the letters you approve.`, acts: `<button class="btn white co-sig">${B.ic('edit')}${B.me()?.sig ? 'My signature' : 'Add my signature'}</button>`, figs: [{ l: 'Waiting', v: String(list.length), hot: list.length > 0 }] }) + `
  <div class="content"><div class="card"><header><h2>Waiting for you</h2></header>${list.length ? `<div class="list">${list.map(r => row(r, true)).join('')}</div>` : '<p class="muted pad">Nothing is waiting for you.</p>'}</div>
  ${done.length ? `<div class="card"><header><h2>Approved by you</h2></header><div class="list">${done.map(r => row(r, false)).join('')}</div></div>` : ''}</div>`;
  ui.$('.co-sig', root).onclick = async () => { if (await A.sigSheet(true)) again(); };
  ui.$$('.co-see', root).forEach(b => (b.onclick = () => { const r = B.get('letters', b.dataset.id); if (!r) return; const sh = B.showDoc(r.subject || r.no, B.doc('letter', r)); const t = setInterval(() => { if (!sh?.el?.isConnected) { clearInterval(t); again(); } }, 600); }));
};
const alerts = B.calc?.alerts;
if (alerts) B.calc.alerts = () => { const a = alerts(); const n = !B.isAdmin() && A.isSigner() ? A.coWaiting().length : 0; if (n) a.unshift({ k: 'warn', ic: 'doc', t: `${n} ${n === 1 ? 'letter' : 'letters'} to approve`, s: 'Waiting for your signature', go: '#approvals' }); return a; };

// Settings: who signs letters
const panel = A.sigPanel, bind = A.bindSigPanel;
A.sigPanel = () => {
  const s = S(), users = B.D.users.filter(u => u.id !== B.session && !B.role(u)?.admin);
  return panel() + `<h3 style="margin-top:24px">Who signs letters</h3><p class="muted" style="margin-top:0">Letters on the headed paper need two approvals. Each person approves from their own account, and only then does their signature go on the letter.</p>
  <div class="form co-form"><div class="f"><label for="co-ct">First signer's title</label><input id="co-ct" maxlength="40" value="${E(s.chairTitle || 'Chairman')}"></div><div class="f"><label for="co-cn">First signer's name (you, the admin)</label><input id="co-cn" maxlength="60" value="${E(s.chairName || s.signName || '')}"></div>
  <div class="f"><label for="co-su">Second signer's account</label><select id="co-su"><option value="">Nobody yet</option>${users.map(u => `<option value="${E(u.id)}"${u.id === s.secUser ? ' selected' : ''}>${E(u.name)}</option>`).join('')}</select></div><div class="f"><label for="co-st">Second signer's title</label><input id="co-st" maxlength="40" value="${E(s.secTitle || 'Secretary')}"></div>
  <div class="f"><label for="co-sn">Name printed for the second signer</label><input id="co-sn" maxlength="60" value="${E(s.secName || '')}" placeholder="As it should show on letters"></div>
  <div class="f"><label for="co-or">Which block comes first on the letter</label><select id="co-or"><option value="chair"${s.signOrder === 'chair' ? ' selected' : ''}>The first signer (you)</option><option value="sec"${s.signOrder !== 'chair' ? ' selected' : ''}>The second signer</option></select></div></div><button class="btn dark co-save" style="margin-top:12px">Save signers</button>`;
};
A.bindSigPanel = (root, again) => {
  bind(root, again);
  const b = B.ui.$('.co-save', root); if (!b) return;
  b.onclick = () => { const v = id => B.ui.$(id, root).value.trim(), s = S(); s.chairTitle = v('#co-ct') || 'Chairman'; s.chairName = v('#co-cn'); s.secUser = v('#co-su'); s.secTitle = v('#co-st') || 'Secretary'; s.secName = v('#co-sn'); s.signOrder = v('#co-or') === 'chair' ? 'chair' : 'sec'; B.save(); B.log('Letter signers changed'); B.ui.toast('Signers saved'); again(); };
};
})();
