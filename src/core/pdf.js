// Download a document as a real PDF file. Works offline: the page is drawn with the bundled
// html2canvas (MIT), then each A4 page is placed in a small PDF written here.
(() => {
const A4W = 595.28, A4H = 841.89, PXW = 794, PXH = 1123, SCALE = 2;
const enc = new TextEncoder();

// a safe file name: "INV-2275 Drug Enforcement Commission.pdf"
B.pdfName = (...parts) => (parts.filter(p => p && p !== '—').join(' ').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) || 'Document') + '.pdf';

// one PDF from JPEG pages (each { bytes, w, h } in pixels)
B.pdfBytes = pages => {
  const parts = [], offs = []; let len = 0;
  const add = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
  const obj = (n, body) => { offs[n] = len; add(`${n} 0 obj\n`); body(); add('\nendobj\n'); };
  add('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  const kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
  obj(1, () => add('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2, () => add(`<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`));
  pages.forEach((p, i) => {
    const n = 3 + i * 3, h = A4W * p.h / p.w, cs = `q ${A4W.toFixed(2)} 0 0 ${h.toFixed(2)} 0 ${(A4H - h).toFixed(2)} cm /Im0 Do Q`;
    obj(n, () => add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4W} ${A4H}] /Resources << /XObject << /Im0 ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`));
    obj(n + 1, () => add(`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`));
    obj(n + 2, () => { add(`<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>\nstream\n`); add(p.bytes); add('\nendstream'); });
  });
  const count = 3 + pages.length * 3, xref = len;
  add(`xref\n0 ${count}\n0000000000 65535 f \n` + offs.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join(''));
  add(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
};

const jpeg = c => new Promise(res => c.toBlob(b => res(b), 'image/jpeg', 0.92)).then(b => b.arrayBuffer()).then(a => new Uint8Array(a));

// draw the document off screen at A4 size, then cut it into pages
B.pdfOf = async html => {
  const box = document.createElement('div');
  box.className = 'pdfroot'; box.setAttribute('aria-hidden', 'true');
  box.style.cssText = `position:absolute;left:-${PXW * 3}px;top:0;width:${PXW}px;background:#fff;pointer-events:none`;
  box.innerHTML = html; document.body.append(box);
  try {
    box.querySelectorAll('.doc').forEach(d => { d.style.transform = 'none'; d.style.boxShadow = 'none'; d.style.margin = '0'; });
    await Promise.all([...box.querySelectorAll('img')].map(i => i.decode?.().catch(() => {})));
    if (document.fonts?.ready) await document.fonts.ready;
    const docs = [...box.querySelectorAll('.doc')], pages = [];
    for (const d of (docs.length ? docs : [box])) {
      const c = await window.html2canvas(d, { scale: SCALE, backgroundColor: '#ffffff', logging: false, useCORS: false, width: PXW, windowWidth: 1280, scrollX: 0, scrollY: 0, onclone: async cd => {
        // the drawing library mis-spaces words when font features are on, so plain settings are used for the file
        const st = cd.createElement('style'); st.textContent = '.pdfroot,.pdfroot *{font-feature-settings:normal!important;font-variant-ligatures:none!important;font-variant-numeric:normal!important;text-rendering:auto!important;-webkit-font-smoothing:auto!important}';
        cd.head.append(st);
        // the drawing library ignores CSS zoom (used to fit the page), so the same size is made with a scale instead
        const win = cd.defaultView;
        [...cd.querySelectorAll('.pdfroot *')].forEach(el => {
          const z = parseFloat(win.getComputedStyle(el).zoom);
          if (!z || Math.abs(z - 1) < 0.001 || el.parentElement.closest('[data-unzoomed]')) return;
          const w = el.parentElement.clientWidth;
          el.dataset.unzoomed = '1';
          el.style.zoom = '1'; el.style.width = (w / z) + 'px'; el.style.transformOrigin = '0 0'; el.style.transform = `scale(${z})`;
          el.style.marginBottom = (-el.offsetHeight * (1 - z)) + 'px';
        });
        // the copy the library draws from must have the document's own fonts loaded before it is measured
        if (cd.fonts) await Promise.all([...cd.fonts].map(f => f.load().catch(() => {}))).then(() => cd.fonts.ready);
      } });
      const ph = Math.round(c.width * PXH / PXW);
      for (let y = 0; y < c.height - 4; y += ph) {
        const h = Math.min(ph, c.height - y), pc = document.createElement('canvas');
        pc.width = c.width; pc.height = h;
        const g = pc.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, pc.width, h); g.drawImage(c, 0, y, c.width, h, 0, 0, c.width, h);
        pages.push({ bytes: await jpeg(pc), w: pc.width, h });
      }
    }
    return B.pdfBytes(pages);
  } finally { box.remove(); }
};

// make the file and hand it to the phone or computer
B.pdf = async (html, filename) => {
  if (!window.html2canvas) { B.ui.toast('PDF download is not ready on this device. Use Print instead.'); return; }
  B.ui.toast('Making the PDF…');
  let blob;
  try { blob = await B.pdfOf(html); } catch (e) { console.error(e); B.ui.dialog({ title: 'The PDF could not be made', text: 'Try again, or use Print and choose Save as PDF.', cancel: '', ok: 'OK' }); return; }
  const file = typeof File === 'function' ? new File([blob], filename, { type: 'application/pdf' }) : null;
  const touch = matchMedia('(pointer:coarse)').matches;
  // on a phone the share sheet offers Save to Files and WhatsApp; on a computer it downloads
  if (touch && file && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: filename.replace(/\.pdf$/, '') }); return; }
    catch (e) { if (e?.name === 'AbortError') return; }
  }
  await B.saveFile(filename, blob);
};
})();
