/* views/letters */
(()=>{
/* Letters on the company headed paper */
const U = B.ui, E = B.esc;
const FIELDS = [
  { k: 'date', l: 'Date', t: 'date', req: true }, { k: 'no', l: 'Our reference' },
  { k: 'to', l: 'To (name and address)', t: 'area', wide: true, req: true, ph: 'The Procurement Manager\nCompany name\nP.O. Box, Town' },
  { k: 'subject', l: 'Subject', wide: true, req: true },
  { k: 'body', l: 'Letter', t: 'area', wide: true, req: true, ph: 'Dear Sir or Madam,\n\n…\n\nYours faithfully,' }
]; // the signers come from Settings › Company › Who signs letters
const STARTERS = [
  ['Blank letter', '', 'Dear Sir or Madam,\n\n\n\nYours faithfully,'],
  ['Introduce Bandachi', 'Introduction of Bandachi Enterprises Limited as a supplier', 'Dear Sir or Madam,\n\nWe write to introduce Bandachi Enterprises Limited, a citizen-owned Zambian company that supplies mining and industrial equipment, builds and maintains electrical and water systems, and moves cargo with its own fleet.\n\nOur company profile is attached. We would welcome the chance to quote on your next requirement.\n\nYours faithfully,'],
  ['Payment reminder', 'Outstanding balance on our account', 'Dear Sir or Madam,\n\nOur records show that the invoices listed below are still open on your account.\n\n[List the invoices here]\n\nWe would be grateful if you could arrange payment, or let us know if there is any query.\n\nYours faithfully,'],
  ['Tender cover letter', 'Submission of bid for [tender reference]', 'Dear Sir or Madam,\n\nWe are pleased to submit our bid for the above tender. Our bid documents, prices and the required company papers are enclosed.\n\nWe confirm that our offer stays valid for the period stated in the bidding document.\n\nYours faithfully,'],
  ['Confirmation of delivery', 'Confirmation of delivery', 'Dear Sir or Madam,\n\nWe confirm that the goods below were delivered to your site on [date] in good order.\n\nThank you for your business.\n\nYours faithfully,']
];

const edit = (rec, again) => {
  const s = B.D.settings, isNew = !rec?.id;
  const r = rec || { date: B.today(), no: `BEL/LTR/${B.pad(B.D.counters.letter + 1, 3)}`, sign: s.preparedBy, role: 'For: Bandachi Enterprises Limited', body: STARTERS[0][2] };
  const sh = U.sheet({ title: isNew ? 'New letter' : r.subject, wide: true, body: `${isNew ? `<div class="chips" style="margin-bottom:14px">${STARTERS.map((x, i) => `<button class="chip" data-st="${i}">${E(x[0])}</button>`).join('')}</div>` : ''}${U.form(FIELDS, r)}`,
    foot: `${!isNew ? `<button class="btn ghost danger del">${B.ic('trash')}Delete</button>` : ''}<span class="sp"></span><button class="btn view">${B.ic('print')}Save and print</button><button class="btn dark save">Save</button>` });
  U.$$('[data-st]', sh.el).forEach(b => (b.onclick = () => { const [, sub, body] = STARTERS[+b.dataset.st]; U.$('#f_subject', sh.el).value = sub; U.$('#f_body', sh.el).value = body; U.$$('[data-st]', sh.el).forEach(x => x.classList.toggle('on', x === b)); }));
  const save = () => { const o = U.read(sh.el, FIELDS, { ...r }); if (!o) return null; if (isNew) B.next('letter'); B.put('letters', o); B.log(`Letter ${o.no} saved`); return o; };
  U.$('.save', sh.el).onclick = () => { if (save()) { sh.close(); again(); U.toast('Letter saved'); } };
  U.$('.view', sh.el).onclick = () => { const o = save(); if (o) { sh.close(); again(); B.print(B.doc('letter', o)); } };
  U.live(sh, () => B.doc('letter', U.peek(sh.el, FIELDS, r)));
  const d = U.$('.del', sh.el); if (d) d.onclick = async () => { if (await U.dialog({ title: 'Delete this letter?', ok: 'Delete', danger: true })) { B.del('letters', r.id); sh.close(); again(); } };
};
const show = (r, again) => {
  const html = B.doc('letter', r);
  const sh = U.sheet({ title: r.subject, wide: true, body: B.docView(html), foot: `<button class="btn ghost ed">${B.ic('edit')}Edit</button><span class="sp"></span><button class="btn cp">${B.ic('copy')}Copy text</button><button class="btn pr">${B.ic('print')}Print</button><button class="btn dlw">${B.ic('doc')}Download Word</button><button class="btn dark dlp">${B.ic('down')}Download PDF</button>` });
  requestAnimationFrame(() => B.fitDoc(U.$('.docwrap', sh.el)));
  U.$('.pr', sh.el).onclick = () => B.print(html);
  U.$('.dlp', sh.el).onclick = () => B.pdf(html, B.pdfName(r.no, r.subject));
  U.$('.dlw', sh.el).onclick = () => B.docx(html, B.pdfName(r.no, r.subject));
  U.$('.cp', sh.el).onclick = () => U.copy(`${r.to}\n\nRE: ${r.subject}\n\n${r.body}\n\n${B.letterSigners().map(p => `${p.title.toUpperCase()} – ${p.name.toUpperCase()}`).join('\n')}`);
  U.$('.ed', sh.el).onclick = () => { sh.close(); edit(r, again); };
};

B.views.letters = (root, arg) => {
  const again = () => B.views.letters(root);
  root.innerHTML = U.band({ title: 'Letters', sub: 'Official letters on the Bandachi headed paper. Start from a ready letter, change the words, then print or save as PDF.', acts: `<button class="btn white add">${B.ic('plus')}New letter</button><button class="btn light hp">${B.ic('print')}Blank headed paper</button>` }) + `
  <div class="content"><div class="card">${U.table([{ l: 'Ref', v: x => `<b>${E(x.no)}</b>` }, { l: 'Subject', v: x => `${E(x.subject)}<span class="sub">${E(String(x.to).split('\n').slice(0, 2).join(', '))}</span>` }, { l: 'Date', v: x => B.d(x.date) }], [...B.D.letters].sort((a, b) => b.date.localeCompare(a.date)), 'No letters yet.')}</div></div>`;
  U.rowClicks(root, id => show(B.get('letters', id), again));
  U.$('.add', root).onclick = () => edit(null, again);
  U.$('.hp', root).onclick = () => { const html = B.doc('blank'); const sh = U.sheet({ title: 'Blank headed paper', wide: true, body: B.docView(html), foot: `<span class="sp"></span><button class="btn dark pr">${B.ic('print')}Print or PDF</button>` }); requestAnimationFrame(() => B.fitDoc(U.$('.docwrap', sh.el))); U.$('.pr', sh.el).onclick = () => B.print(html); };
  if (arg === 'new') edit(null, again);
};

})();