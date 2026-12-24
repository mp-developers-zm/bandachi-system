/* core/docx */
(()=>{
/* Download a document as a Word file (.docx) that can be edited. Works offline: the document is drawn off
   screen, then its parts (letterhead, boxes, tables, totals, terms, bank, signatures) become Word paragraphs
   and tables with the same text, colours and sizes. The .docx zip is written here, with no outside library. */
const enc = new TextEncoder();
const X = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
const NAVY = '14294F', RED = 'D62828', PAGE_W = 10466; // A4 width minus margins, in twentieths of a point

// ---------- a stored (not compressed) zip ----------
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = b => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const zip = files => {
  const parts = [], dir = []; let off = 0;
  const u16 = v => [v & 255, (v >> 8) & 255], u32 = v => [v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255];
  for (const [name, data] of files) {
    const nb = enc.encode(name), d = typeof data === 'string' ? enc.encode(data) : data, c = crc32(d);
    const h = new Uint8Array([0x50, 0x4b, 3, 4, ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(c), ...u32(d.length), ...u32(d.length), ...u16(nb.length), ...u16(0)]);
    parts.push(h, nb, d);
    dir.push(new Uint8Array([0x50, 0x4b, 1, 2, ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(c), ...u32(d.length), ...u32(d.length), ...u16(nb.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]), nb);
    off += h.length + nb.length + d.length;
  }
  const size = dir.reduce((s, p) => s + p.length, 0);
  const end = new Uint8Array([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...u16(files.length), ...u16(files.length), ...u32(size), ...u32(off), 0, 0]);
  return new Blob([...parts, ...dir, end], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
};

// ---------- pictures: every picture becomes a PNG ----------
const toPng = (src, maxW, maxH) => new Promise(res => {
  const im = new Image();
  im.onload = () => { const k = Math.min(1, maxW / im.naturalWidth, maxH / im.naturalHeight) * 2, c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); c.toBlob(b => b ? b.arrayBuffer().then(a => res({ bytes: new Uint8Array(a), w: c.width / 2, h: c.height / 2 })) : res(null), 'image/png'); };
  im.onerror = () => res(null); im.src = src;
});

// ---------- text with the look it has on screen ----------
const hex = c => { const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/.exec(c || ''); if (!m || (m[4] !== undefined && +m[4] < 0.2)) return ''; return [m[1], m[2], m[3]].map(v => (+v).toString(16).padStart(2, '0')).join('').toUpperCase(); };
const SCALE = 0.86; // the screen page is 794 px wide; Word's text area is a little narrower
const rPr = el => {
  const s = getComputedStyle(el), sz = Math.max(12, Math.round(parseFloat(s.fontSize) * 0.75 * 2 * SCALE)), col = hex(s.color);
  return `<w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>${+s.fontWeight >= 600 ? '<w:b/>' : ''}${s.fontStyle === 'italic' ? '<w:i/>' : ''}${col ? `<w:color w:val="${col}"/>` : ''}<w:sz w:val="${sz}"/>${s.textDecorationLine.includes('underline') ? '<w:u w:val="single"/>' : ''}</w:rPr>`;
};
const isBlock = n => n.nodeType === 1 && (/block|flex|grid|table|list-item/.test(getComputedStyle(n).display) || n.tagName === 'TABLE');
const runsOf = (node, ctx) => {
  let out = '', brk = false;
  node.childNodes.forEach(n => {
    if (brk && (n.nodeType === 1 || n.textContent.trim())) { out += '<w:r><w:br/></w:r>'; brk = false; }
    if (n.nodeType === 3) { let t = n.textContent.replace(/\s+/g, ' '); if (!t.trim() && !/ /.test(t)) return; const p = n.parentElement, tt = getComputedStyle(p).textTransform; if (tt === 'uppercase') t = t.toUpperCase(); out += `<w:r>${rPr(p)}<w:t xml:space="preserve">${X(t)}</w:t></w:r>`; return; }
    if (n.nodeType !== 1) return;
    if (n.tagName === 'BR') { out += '<w:r><w:br/></w:r>'; return; }
    if (n.tagName === 'IMG') { out += ctx.pic(n); return; }
    if (n.tagName === 'svg' || n.tagName === 'SVG') return;
    const blk = isBlock(n);
    if (blk && out && !out.endsWith('<w:br/></w:r>')) out += '<w:r><w:br/></w:r>';
    out += runsOf(n, ctx); if (blk) brk = true;
    // a label that has a gap after it on screen (Attention, Terms, TPIN) keeps a space in Word
    else { const cs = getComputedStyle(n); if ((parseFloat(cs.marginRight) > 0 || parseFloat(cs.paddingRight) > 0 || cs.display === 'inline-block' || cs.minWidth !== '0px' && cs.minWidth !== 'auto') && n.nextSibling && !/^\s/.test(n.nextSibling.textContent || '')) out += '<w:r><w:t xml:space="preserve"> </w:t></w:r>'; }
  });
  return out;
};
const para = (inner, o = {}) => `<w:p><w:pPr>${o.style ? `<w:pStyle w:val="${o.style}"/>` : ''}${o.shade ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.shade}"/>` : ''}${o.border ? `<w:pBdr><w:${o.border} w:val="single" w:sz="8" w:space="2" w:color="${o.bcol || NAVY}"/></w:pBdr>` : ''}<w:spacing w:before="${o.before ?? 0}" w:after="${o.after ?? 80}"/>${o.align ? `<w:jc w:val="${o.align}"/>` : ''}</w:pPr>${inner}</w:p>`;
const alignOf = el => { const a = getComputedStyle(el).textAlign; return a === 'center' ? 'center' : a === 'right' || a === 'end' ? 'right' : ''; };
const pOf = (el, ctx, o = {}) => { const r = runsOf(el, ctx); return r ? para(r, { align: alignOf(el), ...o }) : ''; };
// a table; cells are { xml, w, fill, align }
const tbl = (rows, widths, o = {}) => {
  const grid = widths.map(w => `<w:gridCol w:w="${w}"/>`).join(''), b = o.lines ? `<w:tblBorders><w:insideH w:val="single" w:sz="4" w:color="E3E7EF"/><w:bottom w:val="single" w:sz="4" w:color="E3E7EF"/></w:tblBorders>` : '<w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders>';
  return `<w:tbl><w:tblPr><w:tblW w:w="${widths.reduce((a, c) => a + c, 0)}" w:type="dxa"/>${o.align ? `<w:jc w:val="${o.align}"/>` : ''}${b}<w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="60" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${grid}</w:tblGrid>${rows.map(r => `<w:tr>${r.map((c, i) => `<w:tc><w:tcPr><w:tcW w:w="${widths[i]}" w:type="dxa"/>${c.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${c.fill}"/>` : ''}${c.top ? `<w:tcBorders><w:top w:val="single" w:sz="10" w:color="${c.top}"/></w:tcBorders>` : ''}<w:vAlign w:val="${c.v || 'top'}"/></w:tcPr>${c.xml || para('')}</w:tc>`).join('')}</w:tr>`).join('')}</w:tbl>${para('', { after: 120 })}`;
};
// a table cell holding one part of the page; w is the cell's width, so rows inside it line up
const cell = (el, ctx, w, o = {}) => ({ xml: (el && blocks(el, { ...ctx, w: w - 200 })) || para(''), ...o });
// a line with words on the left and a figure on the right, like 'VAT 16%   K4,210.88'
const split = (a, b, ctx, o = {}) => `<w:p><w:pPr>${o.shade ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.shade}"/>` : ''}<w:tabs><w:tab w:val="right" w:pos="${Math.max(1200, (ctx.w || PAGE_W) - 120)}"/></w:tabs><w:spacing w:before="${o.before ?? 0}" w:after="${o.after ?? 40}"/></w:pPr>${runsOf(a, ctx)}<w:r><w:tab/></w:r>${runsOf(b, ctx)}</w:p>`;

// ---------- the parts of a Bandachi document ----------
const blocks = (el, ctx) => {
  if (!el || el.nodeType !== 1) return '';
  const c = el.classList, kids = [...el.children];
  if (el.tagName === 'TABLE') {
    const rows = [...el.rows], n = rows[0]?.cells.length || 1, widths = n === 5 ? [700, 4766, 1500, 1700, 1800] : n === 3 ? [700, 7466, 2300] : Array(n).fill(Math.floor(PAGE_W / n));
    return tbl(rows.map((tr, ri) => [...tr.cells].map(td => ({ xml: para(runsOf(td, ctx), { align: alignOf(td), after: 0 }), fill: ri === 0 && el.tHead?.contains(td) ? NAVY : '' }))), widths, { lines: true });
  }
  if (c.contains('hb') || c.contains('fb')) return para('', { shade: c.contains('hb') ? NAVY : RED, after: 0 });
  if (el.tagName === 'IMG') return para(ctx.pic(el));
  if (c.contains('lh')) return tbl([[cell(el.querySelector('.id'), ctx, 6000), cell(el.querySelector('.ho'), ctx, 4466)]], [6000, 4466]);
  if (c.contains('hd')) return tbl([[cell(el.querySelector('.l'), ctx, 6066), { xml: [...el.querySelectorAll('.nbox > div')].map((r, i) => split(r.children[0], r.children[1], { ...ctx, w: 4200 }, { shade: i ? 'F3F5FA' : NAVY, after: 0, before: 0 })).join('') }]], [6066, 4400]);
  if (c.contains('two') || c.contains('lower') || c.contains('sum')) return tbl([kids.slice(0, 2).map((k, i) => cell(k, ctx, [5733, 4733][i], { fill: k.classList.contains('bank') ? NAVY : '' }))], [5733, 4733]);
  if (c.contains('tot')) return kids.map(k => split(k.children[0], k.children[1], ctx, k.classList.contains('big') ? { shade: NAVY, before: 80, after: 0 } : {})).join('');
  if (c.contains('sign')) return tbl([kids.map(k => cell(k, ctx, 3489, { top: NAVY, v: 'bottom' }))], [3489, 3489, 3488]);
  if (c.contains('lsg2')) return kids.map(k => tbl([[cell(k, ctx, 4200, { v: 'bottom' })]], [4200])).join('');
  if (c.contains('route')) { const t = [...el.querySelectorAll('.rt-top b')].map(b => b.textContent.trim()).join('  ●- - - - - - - - - -▶  '), cap = el.querySelector('.rt-cap .m'); return para(`<w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:b/><w:color w:val="${NAVY}"/><w:sz w:val="20"/></w:rPr><w:t xml:space="preserve">${X(t)}</w:t></w:r>`, { align: 'center', after: 0 }) + (cap ? pOf(cap, ctx, { align: 'center' }) : ''); }
  if (c.contains('co')) return pOf(el, ctx, { align: 'center', border: 'top', bcol: RED, before: 160 });
  if (el.tagName === 'SVG' || el.tagName === 'svg') return '';
  const st = getComputedStyle(el);
  if (st.display === 'flex' && kids.length === 2 && !kids.some(k => k.tagName === 'IMG' || [...k.querySelectorAll('*')].some(isBlock) || k.querySelector('img'))) return split(kids[0], kids[1], ctx);
  if (st.display === 'flex' && kids.length === 2) { const w = ctx.w || PAGE_W, a = Math.round(w * 0.42); return tbl([[cell(kids[0], ctx, a), cell(kids[1], ctx, w - a)]], [a, w - a]); }
  if (kids.some(isBlock)) {
    // block parts in order; loose words between them become their own paragraphs
    let out = '', run = [];
    const flush = () => { if (!run.length) return; const t = document.createElement('span'); el.insertBefore(t, run[0]); run.forEach(n => t.append(n)); out += pOf(t, ctx); run = []; };
    [...el.childNodes].forEach(n => { if (isBlock(n)) { flush(); out += blocks(n, ctx); } else if (n.nodeType === 1 || n.textContent.trim()) run.push(n); });
    flush(); return out;
  }
  return el.textContent.trim() || el.querySelector('img') ? pOf(el, ctx) : '';
};

// ---------- the Word file ----------
B.docxOf = async html => {
  const box = document.createElement('div');
  box.setAttribute('aria-hidden', 'true'); box.style.cssText = 'position:absolute;left:-3000px;top:0;width:794px;pointer-events:none';
  box.innerHTML = html; document.body.append(box);
  try {
    box.querySelectorAll('.doc').forEach(d => { d.style.transform = 'none'; });
    await Promise.all([...box.querySelectorAll('img')].map(i => i.decode?.().catch(() => {})));
    const media = [], picXml = new Map(), imgs = [...box.querySelectorAll('img')];
    for (const im of imgs) {
      const r = im.getBoundingClientRect(), w = Math.max(10, r.width || 120), h = Math.max(10, r.height || 40);
      const png = await toPng(im.currentSrc || im.src, w * 1.2, h * 1.2); if (!png) continue;
      const id = media.length + 1; media.push(png.bytes);
      const cx = Math.round(Math.min(w, 260) * SCALE * 9525), cy = Math.round(cx * png.h / png.w);
      picXml.set(im, `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="Picture ${id}" descr="${X(im.alt || '')}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="image${id}.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rImg${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`);
    }
    const ctx = { pic: im => picXml.get(im) || '' };
    const doc = box.querySelector('.doc') || box, pad = doc.querySelector(':scope > .pad') || doc;
    let body = (doc.querySelector(':scope > .hb') ? blocks(doc.querySelector(':scope > .hb'), ctx) : '') + [...pad.children].map(k => blocks(k, ctx)).join('');
    if (doc.classList.contains('draft')) body = para(`<w:r><w:rPr><w:b/><w:color w:val="${RED}"/><w:sz w:val="22"/></w:rPr><w:t>DRAFT: WAITING FOR APPROVAL</w:t></w:r>`, { align: 'center' }) + body;
    const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"';
    const document_ = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${W}><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720" w:header="360" w:footer="360" w:gutter="0"/></w:sectPr></w:body></w:document>`;
    const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:color w:val="${NAVY}"/><w:sz w:val="19"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="80" w:line="264" w:lineRule="auto"/><w:tabs><w:tab w:val="right" w:pos="4100"/></w:tabs></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`;
    const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>${media.map((_, i) => `<Relationship Id="rImg${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image${i + 1}.png"/>`).join('')}</Relationships>`;
    return zip([
      ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>'],
      ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rDoc" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'],
      ['word/document.xml', document_], ['word/styles.xml', styles], ['word/_rels/document.xml.rels', rels],
      ...media.map((m, i) => [`word/media/image${i + 1}.png`, m])
    ]);
  } finally { box.remove(); }
};

// make the file and hand it to the phone or computer, like the PDF
B.docx = async (html, filename) => {
  B.ui.toast('Making the Word file…');
  let blob; try { blob = await B.docxOf(html); } catch (e) { console.error(e); B.ui.dialog({ title: 'The Word file could not be made', text: 'Try again, or download the PDF instead.', cancel: '', ok: 'OK' }); return; }
  const name = filename.replace(/\.pdf$/i, '') + '.docx', file = typeof File === 'function' ? new File([blob], name, { type: blob.type }) : null;
  if (matchMedia('(pointer:coarse)').matches && file && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name.replace(/\.docx$/, '') }); return; } catch (e) { if (e?.name === 'AbortError') return; }
  }
  await B.saveFile(name, blob);
};
})();
