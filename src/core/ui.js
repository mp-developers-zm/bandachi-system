/* core/ui */
(()=>{
/* Shared UI: page band, tables, forms, sheet, dialog, toast, menu, motion helpers */
B.ui = {};
const U = B.ui, E = B.esc;
U.$ = (s, r = document) => r.querySelector(s);
U.$$ = (s, r = document) => [...r.querySelectorAll(s)];
U.reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

U.np = (txt, delay = 0) => `<span class="np" aria-label="${E(txt)}">${[...String(txt)].map((c, i) => `<i aria-hidden="true" style="animation-delay:${delay + Math.min(i * 35, 400)}ms">${c === ' ' ? '&nbsp;' : E(c)}</i>`).join('')}</span>`;

U.band = ({ title, title2 = '', sub = '', acts = '', figs = [] }) => `<section class="band"><div class="grain"></div>
  <div class="row"><div class="reveal"><h1><span class="ln">${E(title)}${title2 ? ` <em>${E(title2)}</em>` : ''}</span></h1>${sub ? `<p class="sub ln">${sub}</p>` : ''}</div><div class="acts">${acts}</div></div>
  ${figs.length ? `<div class="figs">${figs.map((f, i) => `<div class="fig ${f.hot ? 'hot' : ''}"><span>${E(f.l)}</span><b>${U.np(f.v, i * 80)}</b>${f.s ? `<small>${E(f.s)}</small>` : ''}</div>`).join('')}</div>` : ''}</section>`;

U.pill = (txt, k = '') => `<span class="pill ${k}">${E(txt)}</span>`;

// cols: [{l, v:row=>html, r:true}], rows; click handler gets the row id
U.table = (cols, rows, empty = 'Nothing here yet.') => rows.length ? `<div class="tw"><table class="stack"><thead><tr>${cols.map(c => `<th class="${c.r ? 'r' : ''}">${E(c.l)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr class="click" data-id="${E(r.id)}" tabindex="0">${cols.map(c => `<td class="${c.r ? 'r num' : ''}">${c.v(r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : `<div class="empty">${E(empty)}</div>`;
U.rowClicks = (root, fn) => U.$$('tr.click', root).forEach(tr => { tr.onclick = () => fn(tr.dataset.id); tr.onkeydown = e => { if (e.key === 'Enter') fn(tr.dataset.id); }; });

const opts = (o, v) => (typeof o === 'function' ? o() : o).map(x => { const [val, lab] = Array.isArray(x) ? x : [x, x]; return `<option value="${E(val)}" ${String(val) === String(v ?? '') ? 'selected' : ''}>${E(lab)}</option>`; }).join('');
U.refOpts = (coll, label = 'name', filter = () => true) => () => [['', 'Choose…'], ...B.D[coll].filter(filter).map(x => [x.id, x[label]])];
U.form = (fields, o = {}) => `<div class="form">${fields.map(f => {
  const v = o[f.k] ?? f.d ?? '', id = 'f_' + f.k;
  if (f.t === 'h') return `<h4 class="fsec">${E(f.l)}${f.sub ? `<small>${E(f.sub)}</small>` : ''}</h4>`;
  if (f.t === 'files') return `<div class="f wide ffiles" data-k="${f.k}"><label>${E(f.l)}</label>${U.attach(Array.isArray(v) ? v : [])}<input type="hidden" id="${id}" value="${E(JSON.stringify(Array.isArray(v) ? v : []))}">${f.hint ? `<span class="hint">${E(f.hint)}</span>` : ''}<span class="msg" aria-live="polite"></span></div>`;
  if (f.t === 'photo') { const src = B.fileSrc(v) || (typeof v === 'string' ? v : ''); return `<div class="f ${f.wide ? 'wide' : ''} fphoto" data-k="${f.k}"><label>${E(f.l)}</label><div class="ph-pick ${src ? 'has' : ''}"><img alt="" ${src ? `src="${E(src)}"` : ''}><label class="btn sm light ph-btn">${B.ic('plus')}<span>${src ? 'Change photo' : 'Upload a photo'}</span><input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" hidden data-max="${f.max || 900}"></label><label class="btn sm ghost ph-cam">${B.ic('photo') || B.ic('plus')}<span>Take a picture</span><input type="file" accept="image/*" capture="environment" hidden data-max="${f.max || 900}"></label><small class="ph-drop">or drop a picture here</small><button type="button" class="btn sm ghost ph-rm" ${src ? '' : 'hidden'}>Remove</button><input type="hidden" id="${id}" value="${E(typeof v === 'string' ? v : v ? JSON.stringify(v) : '')}"></div>${f.hint ? `<span class="hint">${E(f.hint)}</span>` : ''}<span class="msg" aria-live="polite"></span></div>`; }
  if (f.t === 'check') return `<div class="f ${f.wide ? 'wide' : ''}"><label class="check"><input type="checkbox" id="${id}" ${v ? 'checked' : ''}><span class="box"><svg viewBox="0 0 16 16"><path d="M3 8.5l3 3 7-7"/></svg></span>${E(f.l)}</label></div>`;
  const inp = f.t === 'sel' ? `<select id="${id}">${opts(f.o, v)}</select>`
    : f.t === 'area' ? `<textarea id="${id}" placeholder="${E(f.ph || '')}">${E(v)}</textarea>`
    : `<input id="${id}" type="${f.t === 'date' ? 'date' : 'text'}" ${f.t === 'num' ? 'inputmode="decimal"' : ''} value="${E(v)}" placeholder="${E(f.ph || '')}" ${f.ac ? `autocomplete="${f.ac}"` : ''} ${f.inputmode ? `inputmode="${f.inputmode}"` : ''} ${f.list ? `list="${id}_dl"` : ''}>${f.list ? `<datalist id="${id}_dl">${(typeof f.list === 'function' ? f.list() : f.list).map(x => `<option value="${E(x)}">`).join('')}</datalist>` : ''}`;
  return `<div class="f ${f.wide ? 'wide' : ''}" data-k="${f.k}"><label for="${id}">${E(f.l)}${f.req ? ' *' : ''}</label>${inp}${f.hint ? `<span class="hint">${E(f.hint)}</span>` : ''}<span class="msg" aria-live="polite"></span></div>`;
}).join('')}</div>`;
U.read = (root, fields, o = {}) => {
  let bad = null;
  for (const f of fields) {
    const el = U.$('#f_' + f.k, root); if (!el) continue;
    let v = f.t === 'check' ? el.checked : el.value.trim();
    if (f.t === 'photo') v = v.startsWith('{') ? JSON.parse(v) : v ? { data: v, type: 'image/jpeg', name: f.k + '.jpg' } : '';
    if (f.t === 'files') { try { v = JSON.parse(v || '[]'); } catch { v = []; } if (f.req && !v.length) v = ''; }
    if (f.t === 'num') v = v === '' ? '' : B.n(v);
    const box = el.closest('.f'), msg = box && U.$('.msg', box);
    if (f.req && (v === '' || v == null)) { box.classList.add('err'); msg.textContent = `${f.l} is needed`; bad = bad || box; continue; }
    if (box) { box.classList.remove('err'); if (msg) msg.textContent = ''; }
    o[f.k] = v;
  }
  if (bad) { U.shake(bad); U.$('input,select,textarea', bad)?.focus(); return null; }
  return o;
};
// attached files: a list with open and remove, and a button to add more (photos, PDFs, Word and Excel files)
U.attach = (files = []) => `<div class="att"><div class="att-list">${files.map((f, i) => `<div class="att-i">${B.ic('doc')}<span class="n">${E(f.name || 'File')}<small>${E([B.logi?.kind?.(f), f.at ? 'added ' + B.d(f.at) : ''].filter(Boolean).join(' · '))}</small></span><button type="button" class="btn sm ghost att-open" data-i="${i}">Open</button><button type="button" class="btn sm ghost att-rm" data-i="${i}" aria-label="Remove ${E(f.name || 'file')}">${B.ic('x')}</button></div>`).join('')}</div><label class="btn sm ghost att-add">${B.ic('plus')}<span>Attach files</span><input type="file" multiple hidden accept="image/*,application/pdf,.doc,.docx,.xls,.xlsx,.csv,.txt"></label></div>`;
const attBox = el => el.closest('.ffiles') || el.closest('[data-att]');
const attGet = box => { const h = box.querySelector('input[type=hidden]'); try { return JSON.parse(h.value || '[]'); } catch { return []; } };
const attSet = (box, list) => { const h = box.querySelector('input[type=hidden]'); h.value = JSON.stringify(list); box.querySelector('.att').outerHTML = U.attach(list); h.dispatchEvent(new Event('change', { bubbles: true })); };
document.addEventListener('change', async e => {
  const inp = e.target.closest?.('.att-add input[type=file]'); if (!inp) return;
  const box = attBox(inp); if (!box) return; const msg = box.querySelector('.msg'), list = attGet(box);
  for (const file of [...inp.files]) { try { list.push(await B.logi.readFile(file, { any: true })); } catch (err) { if (msg) msg.textContent = `${file.name}: ${err.message}`; else U.toast(err.message); } }
  if (list.length > 12) { list.length = 12; U.toast('Up to 12 files'); }
  attSet(box, list);
});
document.addEventListener('click', e => {
  const o = e.target.closest?.('.att-open'), r = e.target.closest?.('.att-rm'); if (!o && !r) return;
  const box = attBox(o || r); if (!box) return; const list = attGet(box), i = +(o || r).dataset.i;
  if (o) return B.viewFile?.(list[i], list[i]?.name || 'File');
  list.splice(i, 1); attSet(box, list);
});
U.shake = el => { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); };

U.sheet = ({ title, body, foot = '', wide = false }) => {
  const w = document.createElement('div');
  w.className = 'sheet-wrap';
  w.innerHTML = `<div class="dim"></div><section class="sheet ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${E(title)}"><header><h2>${E(title)}</h2><button class="btn icon ghost x" aria-label="Close">${B.ic('x')}</button></header><div class="body">${body}</div>${foot ? `<footer>${foot}</footer>` : ''}</section>`;
  document.body.append(w);
  const prev = document.activeElement;
  const close = () => { w.classList.add('closing'); setTimeout(() => w.remove(), 200); prev?.focus?.(); document.removeEventListener('keydown', esc); };
  const esc = e => { if (e.key === 'Escape' && document.body.lastElementChild === w) close(); };
  document.addEventListener('keydown', esc);
  U.$('.dim', w).onclick = close; U.$('.x', w).onclick = close;
  setTimeout(() => U.$('.body input,.body select,.body textarea,.body button', w)?.focus({ preventScroll: true }), 60);
  return { el: w, close };
};
// photos: only pictures, shrunk on this device before saving so they work offline and sync quickly
U.shrinkImage = (file, max = 900, q = 0.72) => new Promise((res, rej) => {
  if (!file || !/^image\//.test(file.type)) return rej(new Error('Choose a picture (JPG, PNG or WebP).'));
  if (file.size > 25e6) return rej(new Error('That picture is over 25 MB. Choose a smaller one.'));
  const url = URL.createObjectURL(file), img = new Image();
  img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); let d = c.toDataURL('image/jpeg', q); if (d.length > 240000) d = c.toDataURL('image/jpeg', 0.55); res(d); };
  img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('This picture could not be opened. Try a JPG or PNG.')); };
  img.src = url;
});
document.addEventListener('change', async e => {
  const inp = e.target.closest?.('.ph-pick input[type=file]'); if (!inp) return;
  await takePhoto(inp.closest('.ph-pick'), inp.files[0], +inp.dataset.max || 900);
  inp.value = '';
});
const takePhoto = async (box, file, max) => { const f = box.closest('.f'), msg = U.$('.msg', f);
  try { const d = await U.shrinkImage(file, max); U.$('input[type=hidden]', box).value = d; U.$('img', box).src = d; box.classList.add('has'); U.$('.ph-btn span', box).textContent = 'Change photo'; U.$('.ph-rm', box).hidden = false; if (msg) msg.textContent = ''; box.dispatchEvent(new Event('input', { bubbles: true })); }
  catch (err) { if (msg) msg.textContent = err.message; U.shake(f); } };
document.addEventListener('dragover', e => { const box = e.target.closest?.('.ph-pick'); if (!box) return; e.preventDefault(); box.classList.add('drag'); });
document.addEventListener('dragleave', e => e.target.closest?.('.ph-pick')?.classList.remove('drag'));
document.addEventListener('drop', e => { const box = e.target.closest?.('.ph-pick'); if (!box) return; e.preventDefault(); box.classList.remove('drag'); const file = e.dataTransfer?.files?.[0]; if (file) takePhoto(box, file, +U.$('input[type=file]', box).dataset.max || 900); });
document.addEventListener('click', e => { const b = e.target.closest?.('.ph-rm'); if (!b) return; const box = b.closest('.ph-pick'); U.$('input[type=hidden]', box).value = ''; U.$('img', box).removeAttribute('src'); box.classList.remove('has'); b.hidden = true; U.$('.ph-btn span', box).textContent = 'Upload a photo'; });
// a small round picture for lists and cards
U.thumb = (p, alt = '', cls = '') => { const src = B.fileSrc(p) || (typeof p === 'string' ? p : ''); return src ? `<img class="thumb ${cls}" src="${E(src)}" alt="${E(alt)}" loading="lazy">` : ''; };
// read a form as it stands, without checking it (for live previews)
U.peek = (root, fields, base = {}) => { const o = { ...base }; fields.forEach(f => { const el = U.$('#f_' + f.k, root); if (!el) return; o[f.k] = f.t === 'check' ? el.checked : f.t === 'num' ? B.n(el.value) : el.value; }); return o; };
// split a wide sheet: the form on the left and the finished document on the right, redrawn as you type
U.live = (sh, render) => {
  const s = U.$('.sheet', sh.el), body = U.$('.body', s);
  s.classList.add('live', 'wide');
  const form = document.createElement('div'); form.className = 'live-form';
  while (body.firstChild) form.append(body.firstChild);
  const pv = document.createElement('div'); pv.className = 'live-pv'; pv.setAttribute('aria-label', 'Live preview');
  pv.innerHTML = '<div class="live-h"><b>Live preview</b><small>Changes as you type</small></div><div class="docwrap"><div class="docin"></div></div>';
  body.append(form, pv);
  const tg = document.createElement('button'); tg.type = 'button'; tg.className = 'btn sm dark live-tg'; tg.textContent = 'Show preview';
  tg.onclick = () => { const on = s.classList.toggle('pv-on'); tg.textContent = on ? 'Back to the form' : 'Show preview'; draw(); };
  U.$('header', s).insertBefore(tg, U.$('.x', s));
  let raf = 0, last = '';
  const draw = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { let html = ''; try { html = render(); } catch (e) { console.warn('preview', e); return; } const box = U.$('.docin', pv); if (html !== last) { box.innerHTML = html; last = html; } B.fitDoc(U.$('.docwrap', pv)); }); };
  s.addEventListener('input', draw); s.addEventListener('change', draw); s.addEventListener('click', () => setTimeout(draw, 0));
  if (window.ResizeObserver) new ResizeObserver(() => B.fitDoc(U.$('.docwrap', pv))).observe(pv);
  draw();
  return draw;
};
U.dialog = ({ title, text = '', ok = 'OK', cancel = 'Cancel', danger = false, html = '' }) => new Promise(res => {
  const w = document.createElement('div');
  w.className = 'dlg-wrap';
  w.innerHTML = `<div class="dlg" role="alertdialog" aria-modal="true"><h3>${E(title)}</h3><p class="muted">${E(text)}</p>${html}<div class="acts">${cancel ? `<button class="btn no">${E(cancel)}</button>` : ''}<button class="btn ${danger ? 'pri' : 'dark'} yes">${E(ok)}</button></div></div>`;
  document.body.append(w);
  const done = v => { w.remove(); res(v); };
  U.$('.yes', w).onclick = () => done(html ? Object.fromEntries([...w.querySelectorAll('input[id],textarea[id],select[id]')].map(e => [e.id, e.value])) : true); U.$('.no', w) && (U.$('.no', w).onclick = () => done(false));
  w.onclick = e => { if (e.target === w) done(false); };
  U.$('.yes', w).focus();
});
U.success = (title, text) => U.dialog({ title, text, cancel: '', ok: 'Done', html: `<svg class="done-check" viewBox="0 0 84 84"><circle cx="42" cy="42" r="40"/><path d="M26 43l11 11 21-23"/></svg>` });

U.toast = msg => {
  let box = U.$('.toasts'); if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('aria-live', 'polite'); document.body.append(box); }
  const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = B.ic('check') + `<span>${E(msg)}</span>`;
  box.append(t);
  const go = () => { t.classList.add('out'); setTimeout(() => t.remove(), 180); };
  let x0 = null; t.onpointerdown = e => (x0 = e.clientX); t.onpointerup = e => { if (x0 != null && Math.abs(e.clientX - x0) > 40) go(); };
  setTimeout(go, 3200);
};

U.menu = (anchor, items) => {
  U.$('.menu-pop')?.remove();
  const r = anchor.getBoundingClientRect(), m = document.createElement('div');
  m.className = 'menu-pop'; m.setAttribute('role', 'menu');
  m.innerHTML = items.map((it, i) => `<button role="menuitem" style="animation-delay:${i * 25}ms" data-i="${i}">${B.ic(it.icon || 'arrow')}${E(it.label)}</button>`).join('');
  document.body.append(m);
  const mw = m.offsetWidth, left = Math.max(8, Math.min(r.right - mw, innerWidth - mw - 8)), below = r.bottom + 6 + m.offsetHeight < innerHeight;
  m.style.left = left + 'px'; m.style.top = (below ? r.bottom + 6 : r.top - m.offsetHeight - 6) + 'px';
  m.style.setProperty('--o', `${r.right - left - 16}px ${below ? 'top' : 'bottom'}`);
  U.$$('button', m).forEach(b => (b.onclick = () => { m.remove(); items[+b.dataset.i].fn(); }));
  m.querySelector('button')?.focus();
  setTimeout(() => document.addEventListener('pointerdown', function off(e) { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('pointerdown', off); } }), 0);
  m.onkeydown = e => { if (e.key === 'Escape') { m.remove(); anchor.focus(); } };
};

// Save → Saving… → Saved, the old label leaves up through blur
U.swapText = (btn, txt) => {
  let l = U.$('.lbl', btn);
  if (!l) { btn.innerHTML = `<span class="lbl"><span>${btn.innerHTML}</span></span>`; l = U.$('.lbl', btn); }
  const old = l.lastElementChild, nw = document.createElement('span');
  nw.className = 'pre'; nw.textContent = txt; l.append(nw);
  requestAnimationFrame(() => { old.classList.add('out'); nw.classList.remove('pre'); setTimeout(() => old.remove(), 260); });
};
U.confetti = el => {
  if (U.reduced() || !el) return;
  const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, cols = ['#d62828', '#13284d', '#2453a6', '#ffffff', '#f2b705'];
  for (let i = 0; i < 32; i++) {
    const p = document.createElement('i'); p.className = 'confetti'; p.style.background = cols[i % 5]; p.style.left = cx + 'px'; p.style.top = cy + 'px';
    document.body.append(p);
    const a = Math.random() * Math.PI - Math.PI, v = 120 + Math.random() * 160, dx = Math.cos(a) * v, dy = Math.sin(a) * v;
    p.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: `translate(${dx}px,${dy}px) rotate(${Math.random() * 540}deg)`, opacity: 1, offset: .55 }, { transform: `translate(${dx * 1.2}px,${dy + 160}px) rotate(${Math.random() * 720}deg)`, opacity: 0 }], { duration: 1000 + Math.random() * 300, easing: 'cubic-bezier(.22,1,.36,1)' }).onfinish = () => p.remove();
  }
};
U.sparks = el => {
  if (U.reduced()) return;
  const r = el.getBoundingClientRect();
  for (let i = 0; i < 8; i++) { const s = document.createElement('i'); s.className = 'spark'; s.style.background = i % 2 ? '#e8a100' : '#d62828'; s.style.left = r.left + r.width / 2 + 'px'; s.style.top = r.top + r.height / 2 + 'px'; document.body.append(s); const a = i / 8 * Math.PI * 2; s.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * 22}px,${Math.sin(a) * 22}px) scale(0)`, opacity: 0 }], { duration: 500, easing: 'ease-out' }).onfinish = () => s.remove(); }
};
U.tilt = root => {
  if (U.reduced() || !matchMedia('(hover:hover) and (pointer:fine)').matches) return;
  U.$$('.tilt', root).forEach(c => {
    if (!U.$('.glare', c)) c.insertAdjacentHTML('beforeend', '<span class="glare"></span>');
    c.onpointermove = e => { const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; c.style.transform = `perspective(800px) rotateX(${(0.5 - y) * 8}deg) rotateY(${(x - 0.5) * 8}deg)`; c.style.setProperty('--gx', x * 100 + '%'); c.style.setProperty('--gy', y * 100 + '%'); };
    c.onpointerleave = () => (c.style.transform = '');
  });
};
// search box: on clear, the words dissolve one by one and focus stays
U.searchBox = (id, val, ph) => `<div class="field-search"><input id="${id}" type="search" value="${E(val)}" placeholder="${E(ph)}" aria-label="${E(ph)}"><button class="clr" aria-label="Clear search" ${val ? '' : 'hidden'}>${B.ic('x')}</button></div>`;
U.bindSearch = (root, id, fn) => {
  const inp = U.$('#' + id, root), clr = inp.nextElementSibling;
  inp.oninput = () => { clr.hidden = !inp.value; fn(inp.value); };
  clr.onclick = () => {
    const words = inp.value.split(/\s+/).filter(Boolean), box = inp.parentElement, d = document.createElement('div');
    d.className = 'dissolve'; d.innerHTML = words.map((w, i) => `<span style="animation-delay:${i * 50}ms">${E(w)}</span>`).join('');
    inp.style.color = 'transparent'; box.style.position = 'relative'; box.append(d);
    setTimeout(() => { d.remove(); inp.style.color = ''; inp.value = ''; clr.hidden = true; fn(''); inp.focus(); }, U.reduced() ? 0 : 300 + words.length * 50);
  };
};
U.copy = async (txt, msg = 'Copied') => { try { await navigator.clipboard.writeText(txt); U.toast(msg); } catch { U.dialog({ title: 'Copy this text', text: 'Your browser blocked copying, so select the text below and copy it.', cancel: '', html: `<textarea style="width:100%;min-height:160px;margin-top:10px">${E(txt)}</textarea>` }); } };
// add/edit sheet for one record: fields as in U.form; returns after save
U.edit = ({ title, fields, rec = {}, coll, onSave, del = true, wide = false, extra = '' }) => {
  const isNew = !rec.id;
  const sh = U.sheet({ title, wide, body: U.form(fields, rec) + extra, foot: `${!isNew && del ? `<button class="btn ghost danger del">${B.ic('trash')}Delete</button>` : ''}<span class="sp"></span><button class="btn cancel">Cancel</button><button class="btn dark save">${isNew ? 'Add' : 'Save'}</button>` });
  U.$('.cancel', sh.el).onclick = sh.close;
  U.$('.save', sh.el).onclick = () => {
    const o = U.read(sh.el, fields, { ...rec }); if (!o) return;
    const saved = B.put(coll, o); sh.close(); U.toast(isNew ? 'Added' : 'Saved'); onSave?.(saved, isNew);
  };
  const d = U.$('.del', sh.el);
  if (d) d.onclick = async () => { if (await U.dialog({ title: 'Delete this?', text: 'This cannot be undone.', ok: 'Delete', danger: true })) { B.del(coll, rec.id); sh.close(); U.toast('Deleted'); onSave?.(null); } };
  return sh;
};
U.tabs = (tabs, on) => `<div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" data-tab="${k}" class="${k === on ? 'on' : ''}" aria-selected="${k === on}">${E(l)}</button>`).join('')}</div>`;
U.bindTabs = (root, fn) => U.$$('[data-tab]', root).forEach(b => (b.onclick = () => fn(b.dataset.tab)));
U.dl = rows => `<dl class="kv">${rows.filter(Boolean).map(([k, v]) => `<dt>${E(k)}</dt><dd>${v}</dd>`).join('')}</dl>`;
U.filterRows = (root, v) => { const s = String(v || '').toLowerCase().trim(); U.$$('tbody tr, .tcard, .fcard, .irow', root).forEach(r => (r.hidden = !!s && !r.textContent.toLowerCase().includes(s))); };

})();
/* Dates: every date box becomes three plain lists, Day, Month and Year, instead of the browser's calendar
   (which is hard to use on phones, above all for the year). The original box stays, hidden, and keeps the
   date as YYYY-MM-DD, so everything that reads it works as before. */
(() => {
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const days = (y, m) => new Date(y || 2000, m || 1, 0).getDate();
  const opt = (v, t, on) => `<option value="${v}"${on ? ' selected' : ''}>${t}</option>`;
  const enhance = inp => {
    if (inp.dataset.dmy) return; inp.dataset.dmy = '1';
    const now = new Date().getFullYear();
    const lo = +(String(inp.min || '').slice(0, 4)) || now - 70, hi = +(String(inp.max || '').slice(0, 4)) || now + 10;
    const [y0, m0, d0] = String(inp.value || '').split('-').map(Number);
    const box = document.createElement('div'); box.className = 'dmy'; box.setAttribute('role', 'group');
    const lab = inp.id && document.querySelector(`label[for="${CSS.escape(inp.id)}"]`); if (lab) box.setAttribute('aria-label', lab.textContent);
    const yrs = []; for (let y = hi; y >= lo; y--) yrs.push(y);
    if (y0 && !yrs.includes(y0)) yrs.push(y0), yrs.sort((a, b) => b - a);
    box.innerHTML = `<select class="dmy-d" aria-label="Day">${opt('', 'Day', !d0)}${Array.from({ length: 31 }, (_, i) => opt(i + 1, i + 1, d0 === i + 1)).join('')}</select>
      <select class="dmy-m" aria-label="Month">${opt('', 'Month', !m0)}${MON.map((n, i) => opt(i + 1, n, m0 === i + 1)).join('')}</select>
      <select class="dmy-y" aria-label="Year">${opt('', 'Year', !y0)}${yrs.map(y => opt(y, y, y0 === y)).join('')}</select>`;
    const [sd, sm, sy] = box.querySelectorAll('select');
    const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    const put = () => {
      const y = +sy.value, m = +sm.value; let d = +sd.value;
      const max = days(y, m); [...sd.options].forEach(o => { if (o.value) o.disabled = +o.value > max; }); if (d > max) { d = max; sd.value = d; }
      const v = y && m && d ? `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` : '';
      if (v !== desc.get.call(inp)) { desc.set.call(inp, v); inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); }
    };
    [sd, sm, sy].forEach(s => s.addEventListener('change', put));
    if (inp.disabled || inp.readOnly) [sd, sm, sy].forEach(s => (s.disabled = true));
    inp.type = 'hidden'; inp.after(box);
    // when the program changes the date itself, the lists follow
    Object.defineProperty(inp, 'value', { configurable: true, get() { return desc.get.call(this); }, set(v) { desc.set.call(this, v); const [y, m, d] = String(v || '').split('-').map(Number); if (y && ![...sy.options].some(o => +o.value === y)) sy.insertAdjacentHTML('beforeend', opt(y, y, false)); sy.value = y || ''; sm.value = m || ''; sd.value = d || ''; } });
  };
  const scan = root => { if (root.matches?.('input[type="date"]')) enhance(root); root.querySelectorAll?.('input[type="date"]').forEach(enhance); };
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 && scan(n)))).observe(document.documentElement, { childList: true, subtree: true });
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', () => scan(document)) : scan(document);
})();

/* Money boxes: every amount gets a K / $ switch. In $ you type US dollars and the box beside it holds the kwacha
   at the dollar rate, so everything is still saved and added up in kwacha. Tap the kwacha line to change the rate. */
(() => {
  const RK = 'bandachi-usd-rate';
  B.fx = () => B.n((() => { try { return localStorage.getItem(RK); } catch { return ''; } })()) || B.n(B.D?.settings?.usdRate) || 21.45;
  B.setFx = v => { v = B.n(v); if (!(v > 0)) return; if (B.isAdmin?.()) { B.D.settings.usdRate = v; B.save(); try { localStorage.removeItem(RK); } catch {} } else { try { localStorage.setItem(RK, String(v)); } catch {} } };
  const LINE = '.lp,.bp,.xp,.pc,.pip';
  const isMoney = i => { if (i.dataset.fx || i.type === 'hidden' || i.type === 'checkbox' || i.closest('.fxw, .dmy')) return false; if (i.matches(LINE)) return true; const lab = i.closest('.f')?.querySelector('label'); return !!lab && /\(K\)/.test(lab.textContent); };
  const fmtK = v => 'K' + B.fmt(v);
  const wrap = i => {
    i.dataset.fx = '1';
    const w = document.createElement('span'); w.className = 'fxw'; i.replaceWith(w); w.append(i);
    w.insertAdjacentHTML('beforeend', `<input class="fxu" inputmode="decimal" placeholder="$ 0.00" aria-label="Amount in US dollars" hidden><button type="button" class="fxb" title="Switch between kwacha and US dollars" aria-label="Amount in kwacha. Tap to type it in US dollars">K</button><small class="fxk" hidden></small>`);
  };
  const scan = root => root.querySelectorAll?.('input').forEach(i => { if (isMoney(i)) wrap(i); });
  const push = (w, usd) => { const k = w.querySelector('input:not(.fxu)'), r = B.fx(), v = usd === '' ? '' : String(B.round(B.n(usd) * r)); k.value = v; w.querySelector('.fxk').textContent = usd === '' ? `$1 = K${B.fmt(r)} · change rate` : `= ${fmtK(B.n(v))} at K${B.fmt(r)} per $1 · change rate`; k.dispatchEvent(new Event('input', { bubbles: true })); k.dispatchEvent(new Event('change', { bubbles: true })); };
  document.addEventListener('click', async e => {
    const b = e.target.closest?.('.fxb'), kk = e.target.closest?.('.fxk');
    if (b) { const w = b.closest('.fxw'), k = w.querySelector('input:not(.fxu)'), u = w.querySelector('.fxu'), cap = w.querySelector('.fxk'), toUsd = !b.classList.contains('usd');
      if (toUsd && k.readOnly) return U.toast('This amount is added up from the items. Switch the items to $ instead.');
      b.classList.toggle('usd', toUsd); b.textContent = toUsd ? '$' : 'K'; b.setAttribute('aria-label', toUsd ? 'Amount in US dollars. Tap to type it in kwacha' : 'Amount in kwacha. Tap to type it in US dollars');
      k.hidden = toUsd; u.hidden = !toUsd; cap.hidden = !toUsd;
      if (toUsd) { u.value = k.value ? String(B.round(B.n(k.value) / B.fx())) : ''; push(w, u.value); u.focus(); } else k.focus();
      return; }
    if (kk) { const v = await U.dialog({ title: 'Dollar rate', ok: 'Use this rate', html: `<div class="form"><div class="f wide"><label for="fxr">Kwacha for $1</label><input id="fxr" inputmode="decimal" value="${B.fx()}"></div></div><p class="muted" style="margin:8px 0 0">${B.isAdmin?.() ? 'Saved for everyone.' : 'Saved on this device. The admin sets the rate for everyone in Settings.'}</p>` });
      if (!v || !(B.n(v.fxr) > 0)) return; B.setFx(v.fxr); document.querySelectorAll('.fxw').forEach(w => { const u = w.querySelector('.fxu'); if (!u.hidden) push(w, u.value); }); U.toast(`Dollar rate K${B.fmt(B.n(v.fxr))}`); }
  });
  document.addEventListener('input', e => { const u = e.target.closest?.('.fxu'); if (u) { e.stopPropagation(); push(u.closest('.fxw'), u.value); } }, true);
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) { if (n.matches?.('input') && isMoney(n)) wrap(n); else scan(n); } }))).observe(document.documentElement, { childList: true, subtree: true });
  scan(document);
})();
