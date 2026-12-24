/* core/approve */
(()=>{
/* Every document that leaves Bandachi (quotation, invoice, receipt, purchase order, delivery note, letter,
   credit and debit note, request for quotation, payslip, statement) is a draft until the admin approves it.
   Only then can it be printed or saved as a PDF, and it carries the admin's signature.
   An approval holds a SHA-256 fingerprint of the document as the admin saw it, so a later change to the
   document makes it a draft again. Only the admin can save approvals (the server checks this too).
   Staff who open a draft send a request; the admin sees the requests on the Approvals page. */
const U = () => B.ui, E = B.esc;
const GATED = { quote: 'quotes', invoice: 'invoices', receipt: 'payments', po: 'pos', waybill: 'waybills', letter: 'letters', cnote: 'cnotes', dnote: 'dnotes', rfq: 'rfqs', payslip: 'payroll', statement: 'clients' };
const NAMES = { quote: 'Quotation', invoice: 'Invoice', receipt: 'Receipt', po: 'Purchase order', waybill: 'Delivery note', letter: 'Letter', cnote: 'Credit note', dnote: 'Debit note', rfq: 'Request for quotation', payslip: 'Payslip', statement: 'Statement' };
const A = (B.approve = {});

// the document's key: what kind it is and which record it comes from
const keyOf = (kind, r) => {
  if (!GATED[kind] || !r) return '';
  if (kind === 'payslip') return r.run?.id && (r.staff?.id || r.line?.staff) ? `payslip:${r.run.id}:${r.staff?.id || r.line.staff}` : '';
  if (kind === 'statement') return r.client?.id ? `statement:${r.client.id}` : '';
  if (kind === 'rfq') return r.id ? `rfq:${r.id}:${r.sup?.id || ''}` : '';
  return r.id ? `${kind}:${r.id}` : '';
};
const idOf = key => key.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 120);
A.keyOf = keyOf;

// build a document again from its key (the admin's Approvals page uses this, never text sent by staff)
const argsOf = key => {
  const [kind, a, b] = String(key).split(':'), coll = GATED[kind]; if (!coll) return null;
  if (kind === 'payslip') { const run = B.get('payroll', a), line = run?.lines?.find(l => l.staff === b); return run && line ? [kind, { run, line, staff: B.get('staff', b) }] : null; }
  if (kind === 'statement') { const c = B.get('clients', a); if (!c || !B.x?.statement) return null; const from = B.addDays(B.today(), -90); return [kind, { client: c, from, st: B.x.statement(c.id, from), ages: B.x.creditState(c) }]; }
  if (kind === 'rfq') { const q = B.get('rfqs', a); return q ? [kind, { ...q, sup: B.get('suppliers', b) }] : null; }
  const r = B.get(coll, a); return r ? [kind, r] : null;
};
A.titleOf = key => { const x = argsOf(key); if (!x) return 'A document that is no longer here'; const [k, r] = x; const no = r.no || (k === 'payslip' ? `${r.staff?.name || ''}, ${B.monthName?.(r.run.month) || ''}` : k === 'statement' ? r.client.name : k === 'letter' ? r.subject : ''); return `${NAMES[k]} ${no || ''}`.trim(); };

// fingerprints, worked out once per version of a document
const fps = new Map(), base = new Map(), waiting = new Set();
const remember = (m, k, v) => { m.delete(k); m.set(k, v); if (m.size > 80) m.delete(m.keys().next().value); };
const fpOf = html => fps.get(html);
const hashIt = (key, html) => {
  if (fps.has(html) || waiting.has(html) || !B.crypto?.digest) return;
  waiting.add(html);
  B.crypto.digest(html).then(h => { remember(fps, html, h); waiting.delete(html); refresh(key); }).catch(() => waiting.delete(html));
};
const approvalOf = key => B.D.approvals?.find(a => a.id === idOf(key) && a.key === key);
const chairOk = (key, html) => { const a = approvalOf(key), f = fpOf(html); return !!(a && f && a.fp === f); };
// letters also need the Secretary's own approval (core/cosign adds it)
const okFor = (key, html) => chairOk(key, html) && (!A.coNeeds?.(key) || !!A.coOk?.(key, fpOf(html)));

const sig = () => B.D.settings.signature || '';
const signedBy = a => B.issuer ? B.issuer(a?.name || B.D.settings.signName || '') : a?.name || 'the admin';
const stampSig = (html, a) => {
  const img = sig() ? `<img class="sgi" src="${E(sig())}" alt="Signature of ${E(signedBy(a))}">` : '';
  const who = `<small class="sgn">Approved by ${E(signedBy(a))}${a?.at ? `, ${E(B.d(String(a.at).slice(0, 10)))}` : ''}</small>`;
  if (A.coStamp && html.includes('class="lsg2"')) return A.coStamp(html, a, true);
  if (html.includes('<div class="sg">')) return html.replace(/<div class="sg">([^<]*)<\/div>/, (m, t) => `<div class="sg signed">${img}${t}${who}</div>`);
  if (html.includes('<div class="lsg"')) return html.replace('<div class="lsg"', `${img ? `<div class="lsgi">${img}</div>` : ''}<div class="lsg"`).replace(/(<div class="lsg"[^>]*><b[^>]*>[^<]*<\/b><div[^>]*>[^<]*<\/div>)/, `$1${who}`);
  return html.replace('<div class="co">', `<div class="sign"><div></div><div class="sg signed">${img}SIGNATURE${who}</div><div></div></div><div class="co">`);
};
// the document as it should show: signed if approved, marked as a draft if not
const mark = (key, html) => {
  if (!key) return html.replace('<article class="doc', '<article data-dk="" class="draft doc');
  if (okFor(key, html)) return stampSig(html.replace('<article class="doc', `<article data-dk="${E(key)}" data-st="ok" class="signed doc`), approvalOf(key));
  const d = html.replace('<article class="doc', `<article data-dk="${E(key)}" data-st="${A.coState ? A.coState(key, html) : ''}" class="draft doc`);
  return A.coStamp && d.includes('class="lsg2"') ? A.coStamp(d, approvalOf(key), false, key, html) : d;
};

// every document goes through here
const build = B.doc;
B.doc = (kind, r) => {
  const html = build(kind, r); if (!html || !GATED[kind]) return html;
  const key = keyOf(kind, r);
  if (key) { remember(base, key, html); hashIt(key, html); }
  return mark(key, html);
};
// when a fingerprint or approval arrives, redraw that document where it is on screen
const refresh = key => {
  const html = base.get(key); if (!html) return;
  document.querySelectorAll('article.doc[data-dk]').forEach(d => {
    if (d.dataset.dk !== key) return;
    const t0 = document.createElement('div'); t0.innerHTML = mark(key, html); const st = t0.firstElementChild?.dataset.st ?? ''; if ((d.dataset.st ?? '') === st && d.classList.contains('signed') === (st === 'ok')) return;
    const t = document.createElement('div'); t.innerHTML = mark(key, html); const n = t.firstElementChild; if (!n) return;
    n.setAttribute('style', d.getAttribute('style') || ''); d.replaceWith(n);
  });
  document.querySelectorAll(`.apv[data-dk]`).forEach(b => { if (b.dataset.dk === key) b.outerHTML = bar(key); });
};
A.refresh = refresh;

// asking and approving
A.request = key => {
  if (!key || B.isAdmin() || !B.session) return;
  const id = idOf(key).slice(0, 88) + '__' + String(B.session).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 30), there = B.get('docreqs', id);
  if (there && there.key === key) return;
  B.put('docreqs', { id, key, by: B.session, at: new Date().toISOString(), title: A.titleOf(key) });
};
A.waiting = () => B.D.docreqs.filter(q => { const a = approvalOf(q.key); return !a || String(a.at) < String(q.at); });
A.approve = async key => {
  if (!B.isAdmin()) return false;
  const x = argsOf(key); if (!x) { U().toast('That document is no longer here'); return false; }
  const html = build(x[0], x[1]); remember(base, key, html);
  const fp = await B.crypto.digest(html); remember(fps, html, fp);
  B.put('approvals', { id: idOf(key), key, fp, by: B.session, name: B.D.settings.signName || B.D.settings.preparedBy || B.me()?.name || 'Admin', at: new Date().toISOString() });
  B.D.docreqs.filter(q => q.key === key).forEach(q => B.del('docreqs', q.id));
  B.log(`Approved ${A.titleOf(key)}`);
  refresh(key); return true;
};
A.open = key => { const x = argsOf(key); if (!x) return U().toast('That document is no longer here'); return B.showDoc(A.titleOf(key), B.doc(x[0], x[1])); };
A.unapprove = key => { const a = approvalOf(key); if (a && B.isAdmin()) { B.del('approvals', a.id); B.log(`Took back the approval of ${A.titleOf(key)}`); refresh(key); } };
A.isOk = async key => {
  const html = base.get(key); if (!html) return false;
  if (!fps.has(html)) remember(fps, html, await B.crypto.digest(html));
  return okFor(key, html);
};
A.signedHtml = key => mark(key, base.get(key) || '');
// what core/cosign needs from here
A._ = { build, base, fps, remember, fpOf, idOf, argsOf, chairOk, sig, signedBy, bar: k => bar(k) };

// printing and downloading as a PDF only once approved
const print = B.print, pdf = B.pdf, docx = B.docx;
const gate = async (html, out, verb) => {
  const m = /<article data-dk="([^"]*)"/.exec(String(html || ''));
  if (!m) return out(html);
  const key = m[1].replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  if (!key) return U().dialog({ title: 'Save it first', text: `Save the document, then the admin can approve it. It can be ${verb === 'print' ? 'printed' : 'downloaded'} once it is approved.`, cancel: '', ok: 'OK' });
  if (await A.isOk(key)) return out(A.signedHtml(key));
  if (A.coGate && await A.coGate(key, out, verb)) return;
  if (B.isAdmin()) {
    if (!sig() && !(await A.sigSheet())) return;
    if (!(await U().dialog({ title: `Approve ${A.titleOf(key)}?`, text: 'Your signature goes on it, and it can then be printed or downloaded as a PDF by whoever can open it. If it changes later, it needs your approval again.', ok: verb === 'print' ? 'Approve and print' : 'Approve and download' }))) return;
    if (await A.approve(key)) out(A.signedHtml(key));
    return;
  }
  A.request(key);
  U().dialog({ title: 'Waiting for the admin', text: 'This document is a draft until the admin approves it. The admin has been asked. Once approved, you can print it or download it as a PDF, with the admin\'s signature on it.', cancel: '', ok: 'OK' });
};
B.print = html => gate(html, print, 'print');
if (pdf) B.pdf = (html, name) => gate(html, h => pdf(h, name), 'pdf');
if (docx) B.docx = (html, name) => gate(html, h => docx(h, name), 'word');

// the bar above a document in its window
const bar = key => {
  if (key == null) return '';
  if (key && A.coBar) { const cb = A.coBar(key); if (cb) return cb; }
  const html = base.get(key) || '', ok = key && okFor(key, html), a = approvalOf(key), admin = B.isAdmin();
  if (!key) return `<div class="apv draft" data-dk="">${B.ic('lock')}<span><b>Draft.</b> Save it, then the admin approves it before it can be printed.</span></div>`;
  if (ok) return `<div class="apv ok" data-dk="${E(key)}">${B.ic('check')}<span><b>Approved</b> by ${E(signedBy(a))}${a?.at ? ` on ${E(B.d(String(a.at).slice(0, 10)))}` : ''}. Ready to print or save as a PDF.</span>${admin ? `<button class="btn sm ghost apv-undo" data-dk="${E(key)}">Take back</button>` : ''}</div>`;
  const asked = B.D.docreqs.some(q => q.key === key);
  return `<div class="apv draft" data-dk="${E(key)}">${B.ic('lock')}<span><b>Waiting for approval.</b> ${admin ? (asked ? 'Staff asked you to approve this.' : 'Approve it to sign it and allow printing.') : 'The admin approves it before it can be printed or saved as a PDF.'}</span>${admin ? `<button class="btn sm dark apv-go" data-dk="${E(key)}">${B.ic('check')}Approve and sign</button>` : ''}</div>`;
};
const view = B.docView;
B.docView = html => {
  const m = /<article data-dk="([^"]*)"/.exec(String(html || ''));
  if (!m) return view(html);
  const key = m[1].replace(/&amp;/g, '&').replace(/&quot;/g, '"');
  if (key && !B.isAdmin()) setTimeout(() => { A.isOk(key).then(ok => { if (!ok) A.request(key); }); }, 0);
  return bar(key) + view(html);
};
document.addEventListener('click', async e => {
  const go = e.target.closest?.('.apv-go'), undo = e.target.closest?.('.apv-undo');
  if (go) { if (!sig() && !(await A.sigSheet())) return; go.disabled = true; if (await A.approve(go.dataset.dk)) U().toast('Approved and signed'); else go.disabled = false; }
  if (undo && await U().dialog({ title: 'Take back the approval?', text: 'It becomes a draft again and cannot be printed until you approve it again.', ok: 'Take back', danger: true })) A.unapprove(undo.dataset.dk);
});

// the admin's signature: a picture, kept in the shared settings (not in the website files)
// mine: a signer's own signature, kept on their own account (the Secretary on letters)
A.sigSheet = (mine = false) => new Promise(done => {
  const s = B.D.settings, ui = U();
  let pic = (mine ? B.me()?.sig : s.signature) || '';
  const sh = ui.sheet({ title: 'Your signature', body: `<p class="muted" style="margin-top:0">${mine ? 'It goes on the letters you approve, under your name.' : 'It goes on every document you approve.'} Upload a picture of it (PNG with a clear background works best), or sign in the box.</p>
    <div class="sig-pad"><canvas width="600" height="200" aria-label="Sign here"></canvas><img class="sig-prev" alt="" ${pic ? `src="${E(pic)}"` : 'hidden'}></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><label class="btn ghost">${B.ic('plus')}Upload a picture<input type="file" accept="image/png,image/jpeg,image/webp" hidden class="sig-up"></label><button class="btn ghost sig-clear">Clear</button></div>
    ${mine ? '' : `<div class="form" style="margin-top:14px"><div class="f wide"><label for="sig-n">Name printed under it</label><input id="sig-n" maxlength="60" value="${E(s.signName || s.preparedBy || '')}"></div></div>`}<p class="msg" style="color:var(--bad);min-height:18px"></p>`,
    foot: `<span class="sp"></span><button class="btn cancel">Cancel</button><button class="btn dark sig-save">Save signature</button>` });
  const cv = ui.$('canvas', sh.el), x = cv.getContext('2d'), prev = ui.$('.sig-prev', sh.el); let drew = false, down = false;
  x.lineWidth = 3.2; x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = '#14294f';
  const pt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
  cv.onpointerdown = e => { down = true; cv.setPointerCapture(e.pointerId); const [a, b] = pt(e); x.beginPath(); x.moveTo(a, b); if (pic) { pic = ''; prev.hidden = true; } };
  cv.onpointermove = e => { if (!down) return; const [a, b] = pt(e); x.lineTo(a, b); x.stroke(); drew = true; };
  cv.onpointerup = () => (down = false);
  ui.$('.sig-clear', sh.el).onclick = () => { x.clearRect(0, 0, cv.width, cv.height); drew = false; pic = ''; prev.hidden = true; };
  ui.$('.sig-up', sh.el).onchange = e => {
    const f = e.target.files[0]; if (!f) return; const msg = ui.$('.msg', sh.el);
    if (!/^image\/(png|jpeg|webp)$/.test(f.type) || f.size > 3e6) { msg.textContent = 'Use a PNG or JPG picture under 3 MB.'; return; }
    const url = URL.createObjectURL(f), im = new Image();
    im.onload = () => { const k = Math.min(1, 600 / im.width, 220 / im.height), c = document.createElement('canvas'); c.width = Math.round(im.width * k) || 1; c.height = Math.round(im.height * k) || 1; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); pic = c.toDataURL('image/png'); prev.src = pic; prev.hidden = false; x.clearRect(0, 0, cv.width, cv.height); drew = false; URL.revokeObjectURL(url); msg.textContent = ''; };
    im.onerror = () => { msg.textContent = 'That picture could not be opened.'; URL.revokeObjectURL(url); };
    im.src = url;
  };
  const close = v => { sh.close(); done(v); };
  ui.$('.cancel', sh.el).onclick = () => close(false);
  ui.$('.sig-save', sh.el).onclick = () => {
    const out = pic || (drew ? cv.toDataURL('image/png') : '');
    if (!out) { ui.$('.msg', sh.el).textContent = 'Sign in the box or upload a picture first.'; return; }
    if (mine) { const u = B.me(); if (!u) return close(false); u.sig = out; B.put('users', u); B.log('Signature saved'); }
    else { s.signature = out; s.signName = ui.$('#sig-n', sh.el).value.trim() || s.preparedBy || 'Admin'; B.save(); B.log('Admin signature saved'); }
    ui.toast('Signature saved'); close(true);
  };
});
A.sigPanel = () => `<h3 style="margin-top:24px">Signature on approved documents</h3><p class="muted" style="margin-top:0">Documents can be printed only after you approve them, and they then carry this signature.</p>
  <div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap">${sig() ? `<img src="${E(sig())}" alt="Your signature" style="max-height:70px;max-width:240px;background:#fff;border-radius:10px;padding:6px 10px;border:1px solid var(--line)"><span class="muted">${E(B.D.settings.signName || '')}</span>` : '<span class="muted">No signature yet.</span>'}<button class="btn ghost sig-edit">${B.ic('edit')}${sig() ? 'Change signature' : 'Add your signature'}</button></div>`;
A.bindSigPanel = (root, again) => B.ui.$('.sig-edit', root)?.addEventListener('click', async () => { if (await A.sigSheet()) again(); });

// the admin's list of documents waiting
B.views.approvals = (root) => {
  const ui = U(), again = () => B.views.approvals(root);
  if (!B.isAdmin()) { root.innerHTML = ui.band({ title: 'Approvals', sub: 'Only the admin approves documents.' }); return; }
  const list = A.waiting().sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const recent = [...B.D.approvals].sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 12);
  root.innerHTML = ui.band({ title: 'Approvals', sub: 'Documents are drafts until you approve them. Approving puts your signature on them and lets staff print or save them as a PDF.', acts: `<button class="btn white sig-edit">${B.ic('edit')}${sig() ? 'My signature' : 'Add my signature'}</button>`,
    figs: [{ l: 'Waiting', v: String(list.length + B.jobcost.waiting().length), hot: list.length + B.jobcost.waiting().length > 0 }, { l: 'Approved', v: String(B.D.approvals.length) }] }) + `
  <div class="content"><div class="card"><header><h2>Waiting for you</h2></header>${list.length ? `<div class="list">${list.map(q => `<div class="li"><span class="ic">${B.ic('doc')}</span><span class="t"><b>${E(A.titleOf(q.key))}</b><span>Asked by ${E(B.name('users', q.by) || 'staff')} · ${E(B.d(String(q.at || '').slice(0, 10)))}</span></span><button class="btn sm ghost ap-see" data-k="${E(q.key)}">Look</button><button class="btn sm dark ap-ok" data-k="${E(q.key)}">${B.ic('check')}Approve</button></div>`).join('')}</div>` : '<p class="muted">Nothing waiting. New documents show here when staff open them.</p>'}</div>
  <div class="card"><header><h2>Approved lately</h2></header>${recent.length ? `<div class="list">${recent.map(a => `<div class="li"><span class="ic ok">${B.ic('check')}</span><span class="t"><b>${E(A.titleOf(a.key))}</b><span>${E(B.d(String(a.at || '').slice(0, 10)))}</span></span><button class="btn sm ghost ap-see" data-k="${E(a.key)}">Look</button></div>`).join('')}</div>` : '<p class="muted">None yet.</p>'}</div></div>`;
  A.bindSigPanel(root, again);
  ui.$$('.ap-see', root).forEach(b => (b.onclick = () => { const x = argsOf(b.dataset.k); if (!x) return ui.toast('That document is no longer here'); const sh = B.showDoc(A.titleOf(b.dataset.k), B.doc(x[0], x[1])); const t = setInterval(() => { if (!sh.el.isConnected) { clearInterval(t); again(); } }, 800); }));
  ui.$$('.ap-ok', root).forEach(b => (b.onclick = async () => { if (!sig() && !(await A.sigSheet())) return; b.disabled = true; if (await A.approve(b.dataset.k)) { ui.toast('Approved and signed'); again(); } else b.disabled = false; }));
};
// Needs attention counts the waiting ones for the admin
const alerts = B.calc?.alerts;
if (alerts) B.calc.alerts = () => { const a = alerts(); const n = B.isAdmin() ? A.waiting().length : 0; if (n) a.unshift({ k: 'warn', ic: 'doc', t: `${n} ${n === 1 ? 'document' : 'documents'} to approve`, s: 'Staff are waiting to print them', go: '#approvals' }); return a; };
})();
