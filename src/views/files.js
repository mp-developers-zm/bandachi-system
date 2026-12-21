/* views/files */
(()=>{
/* Shared files: anyone in Bandachi can upload files and anyone can open them, sorted into folders.
   Drafts: work in progress, either a written draft or an uploaded file marked as a draft, plus the
   documents still waiting for the admin's approval. A draft becomes a shared file with "Mark as final".
   The files themselves sit in the server's private file store; only signed-in staff can open them. */
const U = B.ui, E = B.esc;
let tab = 'all', folder = '', q = '';
const mine = f => f.by === B.session;
const canChange = f => mine(f) || B.isAdmin();
const size = n => !n ? '' : n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
const folders = () => [...new Set(B.D.files.map(f => f.folder).filter(Boolean))].sort();
const kindOf = f => f.text != null ? 'Written draft' : B.logi.kind(f.file);

const upload = (again, asDraft) => {
  const sh = U.sheet({ title: asDraft ? 'Upload a draft' : 'Upload files', body: `<p class="muted" style="margin-top:0">${asDraft ? 'A draft is work in progress. Mark it as final when it is ready to share.' : 'Everyone in Bandachi can open what you upload here.'} Photos, PDFs, Word and Excel files, up to 10 MB each.</p>
    <div class="form"><div class="f wide ffiles" data-k="up"><label>Files</label>${U.attach([])}<input type="hidden" id="up_f" value="[]"><span class="msg" aria-live="polite" style="color:var(--bad)"></span></div>
    <div class="f"><label for="up_d">Folder</label><input id="up_d" list="up_dl" maxlength="40" value="${E(folder)}" placeholder="e.g. Contracts"><datalist id="up_dl">${folders().map(x => `<option value="${E(x)}">`).join('')}</datalist></div>
    <div class="f"><label for="up_n">Note</label><input id="up_n" maxlength="120" placeholder="What it is, optional"></div></div>`,
    foot: `<span class="sp"></span><button class="btn cancel">Cancel</button><button class="btn dark sv">${asDraft ? 'Save draft' : 'Save files'}</button>` });
  U.$('.cancel', sh.el).onclick = sh.close;
  U.$('.sv', sh.el).onclick = () => {
    let fl = []; try { fl = JSON.parse(U.$('#up_f', sh.el).value || '[]'); } catch {}
    if (!fl.length) return U.shake(U.$('.ffiles', sh.el));
    const fd = U.$('#up_d', sh.el).value.trim(), note = U.$('#up_n', sh.el).value.trim();
    fl.forEach(file => B.put('files', { name: file.name, file, folder: fd, note, draft: !!asDraft, by: B.session, at: new Date().toISOString() }));
    B.log(`${fl.length} ${fl.length === 1 ? 'file' : 'files'} uploaded${fd ? ' to ' + fd : ''}`);
    sh.close(); again(); U.toast(asDraft ? 'Draft saved' : 'Saved. Everyone can open it now.');
  };
};

// a written draft: a title and the words, saved as you go
const writeDraft = (again, f = null) => {
  const r = f || { name: '', text: '', folder, draft: true }, ro = f && !canChange(f);
  const sh = U.sheet({ title: f ? f.name : 'New draft', wide: true, body: `<div class="form"><div class="f wide"><label for="dr_t">Title</label><input id="dr_t" maxlength="100" value="${E(r.name)}" ${ro ? 'readonly' : ''} placeholder="e.g. Letter to ZESCO about the meter"></div>
    <div class="f"><label for="dr_d">Folder</label><input id="dr_d" list="dr_dl" maxlength="40" value="${E(r.folder || '')}" ${ro ? 'readonly' : ''}><datalist id="dr_dl">${folders().map(x => `<option value="${E(x)}">`).join('')}</datalist></div>
    <div class="f wide"><label for="dr_b">Draft</label><textarea id="dr_b" rows="16" maxlength="60000" ${ro ? 'readonly' : ''} style="min-height:320px">${E(r.text || '')}</textarea>${f ? `<span class="hint">By ${E(B.name('users', f.by) || 'staff')}${f.edited ? `, changed ${E(B.d(String(f.edited).slice(0, 10)))}` : ''}</span>` : ''}</div></div>`,
    foot: `${f && canChange(f) ? `<button class="btn ghost danger del">${B.ic('trash')}Delete</button>` : ''}<span class="sp"></span><button class="btn ghost cp">${B.ic('copy')}Copy text</button>${ro ? '' : `${f && f.draft ? `<button class="btn ghost fin">Mark as final</button>` : ''}<button class="btn dark sv">Save draft</button>`}` });
  const read = () => ({ name: U.$('#dr_t', sh.el).value.trim() || 'Untitled draft', folder: U.$('#dr_d', sh.el).value.trim(), text: U.$('#dr_b', sh.el).value });
  const save = (final = false) => { const o = Object.assign(f || { by: B.session, at: new Date().toISOString(), draft: true }, read(), { edited: new Date().toISOString() }); if (final) o.draft = false; B.put('files', o); B.log(`${final ? 'Draft made final' : 'Draft saved'}: ${o.name}`); sh.close(); again(); U.toast(final ? 'Marked as final' : 'Draft saved'); };
  U.$('.sv', sh.el)?.addEventListener('click', () => save());
  U.$('.fin', sh.el)?.addEventListener('click', () => save(true));
  U.$('.cp', sh.el).onclick = () => U.copy(U.$('#dr_b', sh.el).value, 'Draft copied');
  U.$('.del', sh.el)?.addEventListener('click', async () => { if (await U.dialog({ title: `Delete ${f.name}?`, text: 'It goes for everyone.', ok: 'Delete', danger: true })) { B.del('files', f.id); B.log(`Deleted ${f.name}`); sh.close(); again(); } });
};

const openFile = (f, again) => {
  if (f.text != null) return writeDraft(again, f);
  const sh = U.sheet({ title: f.name, body: `${U.dl([['Kind', E(kindOf(f))], f.file?.size && ['Size', E(size(f.file.size))], ['Folder', E(f.folder || 'No folder')], f.note && ['Note', E(f.note)], ['Added by', E(B.name('users', f.by) || 'staff')], ['Added', E(B.d(String(f.at || '').slice(0, 10)))], ['Status', f.draft ? U.pill('Draft', 'warn') : U.pill('Shared', 'ok')]])}`,
    foot: `${canChange(f) ? `<button class="btn ghost danger del">${B.ic('trash')}Delete</button>${f.draft ? '<button class="btn ghost fin">Mark as final</button>' : '<button class="btn ghost dft">Move to drafts</button>'}` : ''}<span class="sp"></span><button class="btn dark op">${B.ic('doc')}Open</button>` });
  U.$('.op', sh.el).onclick = () => B.viewFile(f.file, f.name);
  U.$('.fin', sh.el)?.addEventListener('click', () => { f.draft = false; B.put('files', f); B.log(`Draft made final: ${f.name}`); sh.close(); again(); });
  U.$('.dft', sh.el)?.addEventListener('click', () => { f.draft = true; B.put('files', f); sh.close(); again(); });
  U.$('.del', sh.el)?.addEventListener('click', async () => { if (await U.dialog({ title: `Delete ${f.name}?`, text: 'It goes for everyone.', ok: 'Delete', danger: true })) { B.del('files', f.id); B.log(`Deleted ${f.name}`); sh.close(); again(); } });
};

B.views.files = (root, arg) => {
  const again = () => B.views.files(root);
  if (arg === 'drafts') tab = 'drafts';
  const all = [...B.D.files].sort((a, b) => String(b.edited || b.at).localeCompare(String(a.edited || a.at)));
  const drafts = all.filter(f => f.draft), shared = all.filter(f => !f.draft);
  const waitDocs = B.isAdmin() ? B.approve.waiting() : B.D.docreqs.filter(x => x.by === B.session);
  let list = tab === 'drafts' ? drafts : tab === 'mine' ? all.filter(mine) : shared;
  if (folder) list = list.filter(f => (f.folder || '') === folder);
  const row = f => `<div class="li click fl-i" data-id="${E(f.id)}" tabindex="0"><span class="ic">${B.ic(f.text != null ? 'edit' : 'doc')}</span><span class="t"><b>${E(f.name)}</b><span>${E([kindOf(f), size(f.file?.size), f.folder, B.name('users', f.by), B.d(String(f.edited || f.at || '').slice(0, 10))].filter(Boolean).join(' · '))}</span></span>${f.draft ? U.pill('Draft', 'warn') : ''}</div>`;
  root.innerHTML = U.band({ title: 'Files', sub: 'Shared files everyone in Bandachi can open, and drafts of work in progress.', acts: `<button class="btn white up">${B.ic('plus')}Upload files</button><button class="btn white nd">${B.ic('edit')}New draft</button>`,
    figs: [{ l: 'Shared files', v: String(shared.length) }, { l: 'Drafts', v: String(drafts.length) }, { l: 'Waiting for approval', v: String(waitDocs.length), hot: waitDocs.length > 0 }] }) + `
  <div class="content"><div class="card"><div class="tools">${U.tabs([['all', 'Shared files'], ['drafts', `Drafts${drafts.length + waitDocs.length ? ' (' + (drafts.length + waitDocs.length) + ')' : ''}`], ['mine', 'Mine']], tab)}${U.searchBox('fq', q, 'Search files')}</div>
  ${folders().length ? `<div class="chips" style="margin:4px 0 12px"><button class="chip ${folder ? '' : 'on'}" data-fd="">All folders</button>${folders().map(x => `<button class="chip ${x === folder ? 'on' : ''}" data-fd="${E(x)}">${E(x)}</button>`).join('')}</div>` : ''}
  ${tab === 'drafts' ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px"><button class="btn sm dark nd">${B.ic('edit')}Write a draft</button><button class="btn sm ghost upd">${B.ic('plus')}Upload a draft</button></div>` : ''}
  ${list.length ? `<div class="list">${list.map(row).join('')}</div>` : `<p class="muted">${tab === 'drafts' ? 'No drafts yet.' : folder ? 'Nothing in this folder.' : 'No files yet. Upload the first one.'}</p>`}</div>
  ${tab === 'drafts' && waitDocs.length ? `<div class="card"><header><h2>Documents waiting for the admin</h2></header><p class="muted" style="margin-top:0">Quotations, invoices and other documents stay drafts until the admin approves them.</p><div class="list">${waitDocs.map(d => `<div class="li click wd-i" data-k="${E(d.key)}" tabindex="0"><span class="ic">${B.ic('lock')}</span><span class="t"><b>${E(B.approve.titleOf(d.key))}</b><span>${E([B.isAdmin() ? B.name('users', d.by) : '', 'asked ' + B.d(String(d.at || '').slice(0, 10))].filter(Boolean).join(' · '))}</span></span></div>`).join('')}</div></div>` : ''}</div>`;
  U.bindTabs(root, k => { tab = k; again(); });
  U.bindSearch(root, 'fq', v => { q = v; const s = v.toLowerCase().trim(); U.$$('.fl-i', root).forEach(el => (el.hidden = !!s && !el.textContent.toLowerCase().includes(s))); });
  if (q) U.$('#fq', root).oninput();
  U.$$('[data-fd]', root).forEach(b => (b.onclick = () => { folder = b.dataset.fd; again(); }));
  U.$$('.fl-i', root).forEach(el => { const go = () => openFile(B.get('files', el.dataset.id), again); el.onclick = go; el.onkeydown = e => { if (e.key === 'Enter') go(); }; });
  U.$$('.wd-i', root).forEach(el => (el.onclick = () => B.approve.open(el.dataset.k)));
  U.$$('.up', root).forEach(b => (b.onclick = () => upload(again, tab === 'drafts')));
  U.$('.upd', root)?.addEventListener('click', () => upload(again, true));
  U.$$('.nd', root).forEach(b => (b.onclick = () => { tab = 'drafts'; writeDraft(again); }));
};
})();
