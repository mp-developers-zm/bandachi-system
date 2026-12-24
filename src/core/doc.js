/* core/doc */
(()=>{
/* Printable documents in the Bandachi letterhead: quotation, invoice, receipt, purchase order, letter */
const E = B.esc;
const S = () => B.D.settings;
const nl = s => E(s).replace(/\n/g, '<br>');
const pad6 = no => String(no);

const head = () => `<div class="hb"></div><div class="pad">
  <div class="lh"><div class="id"><img src="${B_IMG.mark}" alt="Bandachi Enterprises logo"><div class="nm"><b>BANDACHI</b><span>ENTERPRISES LTD</span><small><em>TPIN</em>${E(S().tpin)}</small></div></div>
  <div class="ho"><h5>HEAD OFFICE</h5>${nl(S().headOffice)}<br>${E(S().phones)}<br>${E(S().email)}</div></div>`;
const foot = () => `<div class="co"><em>CORPORATE OFFICE</em>${E(S().corporate)}<small>${E(String(S().phones || '').split('·')[0].trim())} · ${E(S().email)}${S().tpin ? ` · TPIN ${E(S().tpin)}` : ''}</small>${S().creditOnDocs ? `<div class="cr">Developed by <img src="${B_IMG.isell}" alt="iSell"> Powered by <img src="${B_IMG.mp}" alt="M&amp;P Developers"></div>` : ''}</div></div><div class="fb"></div>`;
const client = id => B.get('clients', id) || {};
const party = (lab, c) => `<div><div class="lab">${lab}</div><b>${E(c.name || '—')}</b>${c.contact ? `<p><span>Attention</span>${E(c.contact)}</p>` : ''}${c.phone ? `<p><span>Phone</span>${E(c.phone)}</p>` : ''}${c.email ? `<p><span>Email</span><a class="em">${E(c.email)}</a></p>` : ''}${c.town && !c.phone && !c.email ? `<p><span>Town</span>${E(c.town)}</p>` : ''}</div>`;
// the route as on the original quotation: towns, dotted road, the truck in the middle
const cold = r => /refrig|reefer|cool|cold|frozen|chill/i.test(`${r.service} ${r.label} ${r.eyebrow}`);
const truck = reefer => `<svg class="rtruck" viewBox="0 0 48 28" aria-hidden="true"><rect x="1" y="3" width="29" height="18" rx="2" fill="#14294f"/>${reefer ? '<g stroke="#fff" stroke-width="1.5" stroke-linecap="round"><path d="M15.5 6.5v11M10.7 9.25l9.6 5.5M10.7 14.75l9.6-5.5"/><path d="M13.8 7.4l1.7 1.3 1.7-1.3M13.8 16.6l1.7-1.3 1.7 1.3"/></g>' : '<path d="M7 12h17" stroke="#fff" stroke-width="1.5" stroke-linecap="round" opacity=".6"/>'}<path d="M31 8h8.5l6.5 6.5V21H31z" fill="#d62828"/><path d="M33.5 10.5h5l4 4h-9z" fill="#fff" opacity=".9"/><rect x="1" y="20.2" width="45" height="1.8" fill="#0d1c38"/><circle cx="9" cy="23" r="3.6" fill="#14294f" stroke="#fff" stroke-width="1.5"/><circle cx="17" cy="23" r="3.6" fill="#14294f" stroke="#fff" stroke-width="1.5"/><circle cx="39" cy="23" r="3.6" fill="#14294f" stroke="#fff" stroke-width="1.5"/></svg>`;
const strip = r => { const rf = cold(r), km = B.n(r.km) && r.showKm !== false && r.showKm !== undefined ? `<small class="km">${B.fmt(r.km, 0)} km by road${r.mins ? ` · about ${E(B.roads?.hours(r.mins) || '')} driving` : ''}</small>` : '';
  return `<div class="route"><div class="rt-top"><b>${E(r.from)}</b><b>${E(r.to)}</b></div><div class="rt-line"><i class="a"></i><span class="d"></span>${truck(rf)}<span class="d"></span><i class="b"></i></div><div class="rt-cap"><small>Collection point</small><small class="m">${rf ? 'Cooling unit running all the way' : 'Door to door, one truck all the way'}${km}</small><small class="e">Delivery point</small></div></div>`; };
const routeH = r => `<h2>${E(r.from)} <em>to</em> ${E(r.to)}</h2>`;
// the fuel line on a freight quotation names the day the price holds until
const fuelUntil = (txt, r) => String(txt || '').replace(/hold for (\d+) days(?!,? until)\.?/i, (m, n) => `hold for ${n} days, until ${B.dlong(B.addDays(r.date || B.today(), +n))}.`);
const table = lines => `<table class="tbl"><thead><tr><th>NO.</th><th>DESCRIPTION</th><th class="r">QTY</th><th class="r">UNIT PRICE<small>ZMW</small></th><th class="r">AMOUNT<small>ZMW</small></th></tr></thead><tbody>${lines.map((l, i) => `<tr><td class="no">${B.pad(i + 1, 2)}</td><td><b>${E(l.desc)}</b>${l.detail ? `<small>${E(l.detail)}</small>` : ''}</td><td class="r q">${B.fmt(l.qty, B.n(l.qty) % 1 ? 2 : 0)}${l.unit ? ` ${E(l.unit)}` : ''}</td><td class="r">${B.fmt(l.price)}</td><td class="r"><b>${B.fmt(B.n(l.qty) * B.n(l.price))}</b></td></tr>`).join('')}</tbody></table>`;
const totals = (doc, label = 'TOTAL DUE', amount) => {
  const t = B.calc.totals(doc), big = amount ?? t.total;
  return `<div class="sum"><div class="w"><div class="lab">AMOUNT IN WORDS</div><p>${E(B.calc.words(big))}</p></div><div class="tot">
  ${doc.vat || doc.vatIncl ? `<div class="sl"><span>${t.incl ? 'Amount before VAT' : 'Subtotal'}</span><b>K${B.fmt(t.sub)}</b></div><div class="sl"><span>VAT ${B.fmt(S().vatRate, 0)}%${t.incl ? ' (included)' : ''}</span><b>K${B.fmt(t.vat)}</b></div>` : ''}
  <div class="big"><span>${label}<small>ZMW</small></span><b><em>K</em>${B.fmt(big)}</b></div></div></div>`;
};
const bank = () => `<div class="bank"><div class="lab">BANK DETAILS</div><h4>${E(S().bank)}</h4><small>ACCOUNT NAME</small><p>${E(S().accName)}</p><small>ACCOUNT NUMBER</small><p>${E(S().accNo)}</p><small>BANK ADDRESS</small><p>${E(S().bankAddr)}</p></div>`;
const terms = txt => `<div class="terms"><div class="lab">TERMS</div>${String(txt || '').split('\n').filter(Boolean).map(t => { const m = t.match(/^([^.]{2,24}\.)\s+(.+)$/); return `<p>${m ? `<b>${E(m[1])}</b> ${E(m[2])}` : E(t)}</p>`; }).join('')}</div>`;
// the person named on documents: the name in Settings (Name on documents), never a sign-in account like "Admin"
B.issuer = by => { const v = String(by || '').trim(); return !v || /^(u_)?admin$/i.test(v) || B.D.users.some(u => !u.staff && (u.name === v || u.id === v)) ? (S().preparedBy || v) : v; };
const sign = (by, date, a = 'PREPARED BY', b = 'SIGNATURE') => `<div class="sign"><div><b>${E(B.issuer(by).toUpperCase())}</b>${a}</div><div class="sg">${b}</div><div>${date ? `<b>${E(B.dlong(date))}</b>` : ''}DATE</div></div>`;
const accept = c => `<div class="accept"><div class="lab">ACCEPTED BY THE CLIENT</div><p>We accept this quotation and its terms${c.name ? ` for ${E(c.name)}` : ''}.</p><div class="sign"><div>NAME</div><div>SIGNATURE AND STAMP</div><div>DATE</div></div></div>`;
const hd = (eyebrow, title, rows, big) => `<div class="hd"><div class="l">${eyebrow}</div><div class="nbox"><div><span>${rows[0][0]}</span><b>${E(rows[0][1])}</b></div>${rows.slice(1).map(([k, v]) => `<div><span>${k}</span><b>${E(v)}</b></div>`).join('')}</div></div>`;

// the terms a quotation starts with; staff and the admin can change them on each quotation
B.usualTerms = r => { const s = S(), route = r.from && r.to; return `Validity. This quotation is valid for ${s.quoteDays} days.\nPayment terms. ${s.payDays} days.${route ? `\nFuel price. Prices are based on current fuel prices and hold for ${s.fuelHoldDays || 14} days. If fuel prices change before the trip, the price may be adjusted.` : ''}${r.vat ? `\nVAT. Prices include VAT at ${s.vatRate}%.` : ''}`; };

B.doc = (kind, r) => {
  const s = S();
  if (kind === 'quote') {
    const c = client(r.client), route = r.from && r.to;
    const left = route ? `${r.eyebrow ? `<small>${E(r.eyebrow.toUpperCase())}</small>` : ''}${routeH(r)}<p>${E(r.service || '')}</p>` : `<small>${E((r.eyebrow || 'Quotation for').toUpperCase())}</small><h2 style="font-size:28px">${E(r.label || 'Supply of goods')}</h2><p>${E(r.service || B.name('clients', r.client))}</p>`;
    const svc = route ? `${r.service ? `<p><span>Vehicle</span>${E(r.service)}</p>` : ''}<p><span>Route</span>${E(r.from)} to ${E(r.to)}</p>` : `<b>${E(r.label || '')}</b>${r.service ? `<p>${E(r.service)}</p>` : ''}`;
    return `<article class="doc${r.accept ? ' tight' : ''}">${head()}<div class="ttl"><small>${E((r.label || 'Price offer').toUpperCase())}</small><h1>Quotation</h1></div>
    ${hd(left, '', [['QUOTATION NO.', pad6(r.no)], ['DATE', B.dlong(r.date)], ['VALID UNTIL', B.dlong(r.valid)]])}
    <div class="two">${party('PREPARED FOR', r.attn ? { ...c, contact: r.attn } : c)}<div><div class="lab">SERVICE</div>${svc}${r.cargo ? `<p><span>Cargo</span>${E(r.cargo)}</p>` : ''}${r.delivery ? `<p><span>When</span>${E(r.delivery)}</p>` : ''}${r.ref ? `<p><span>Your ref</span>${E(r.ref)}</p>` : ''}</div></div>
    ${route ? strip(r) : ''}
    ${table(r.lines)}${totals(r)}<div class="lower">${terms(fuelUntil(r.terms || B.usualTerms(r), r))}${bank()}</div>
    ${sign(r.by || s.preparedBy, '')}${r.accept ? accept(c) : ''}<p class="thanks">Thank you for considering Bandachi Enterprises.</p>${foot()}</article>`;
  }
  if (kind === 'invoice') {
    const c = client(r.client), t = B.calc.totals(r), paid = B.calc.paid(r), bal = B.round(t.total - paid);
    return `<article class="doc">${head()}<div class="ttl"><small>${r.vat || r.vatIncl ? 'TAX INVOICE' : 'INVOICE'}</small><h1>Invoice</h1></div>
    ${hd(r.from && r.to ? `<small>${E((r.eyebrow || r.division || '').toUpperCase())}</small>${routeH(r)}<p>${E(r.service || '')}${s.vatNo ? ` · VAT no. ${E(s.vatNo)}` : ''}</p>` : `<small>${E((r.division || '').toUpperCase())}</small><h2 style="font-size:28px">${E(r.title || 'Invoice')}</h2><p>VAT no. ${E(s.vatNo)}</p>`, '', [['INVOICE NO.', r.no], ['DATE', B.dlong(r.date)], ['DUE DATE', B.dlong(r.due)]])}
    <div class="two">${party('BILL TO', r.attn ? { ...c, contact: r.attn } : c)}<div><div class="lab">PAYMENT</div><b>${bal <= 0.005 && t.total > 0 ? '<span class="stamp">PAID</span>' : `Balance K${B.fmt(bal)}`}</b>${paid ? `<p><span>Received</span>K${B.fmt(paid)}</p>` : ''}<p><span>Terms</span>${E(c.terms || s.payDays)} days</p>${r.ref ? `<p><span>Your PO</span>${E(r.ref)}</p>` : ''}${r.quote ? `<p><span>Quotation</span>${E(B.get('quotes', r.quote)?.no || '')}</p>` : ''}</div></div>
    ${r.from && r.to ? strip(r) : ''}${table(r.lines)}${totals(r, bal > 0.005 && paid ? 'BALANCE DUE' : 'TOTAL DUE', bal > 0.005 && paid ? bal : t.total)}
    <div class="lower">${terms(r.terms || `Please pay within ${c.terms || s.payDays} days of the invoice date.\nQuote invoice ${r.no} as your payment reference.`)}${bank()}</div>
    ${sign(r.by || s.preparedBy, r.date, 'ISSUED BY')}<p class="thanks">Thank you for your business.</p>${foot()}</article>`;
  }
  if (kind === 'receipt') {
    const iv = B.get('invoices', r.invoice) || { lines: [] }, c = client(iv.client), bal = iv.id ? B.calc.balance(iv) : 0;
    return `<article class="doc">${head()}<div class="ttl"><small>PAYMENT RECEIVED</small><h1>Receipt</h1></div>
    ${hd(iv.from && iv.to ? `<small>PAYMENT FOR</small>${routeH(iv)}<p>${E(iv.service || iv.title || '')}</p>` : `<small>PAYMENT FOR</small><h2 style="font-size:28px">${E(iv.title || (iv.no ? 'Invoice ' + iv.no : '—'))}</h2><p>${E(c.name || '')}</p>`, '', [['RECEIPT NO.', r.no], ['DATE', B.dlong(r.date)], ['FOR INVOICE', iv.no || '—']])}
    <div class="two">${party('RECEIVED FROM', c)}<div><div class="lab">PAYMENT</div><p><span>Method</span>${E(r.method || '—')}</p>${r.ref ? `<p><span>Reference</span>${E(r.ref)}</p>` : ''}<p><span>Invoice total</span>K${B.fmt(iv.id ? B.calc.totals(iv).total : 0)}</p></div></div>
    <table class="tbl"><thead><tr><th>NO.</th><th>DESCRIPTION</th><th class="r">AMOUNT<small>ZMW</small></th></tr></thead><tbody><tr><td class="no">01</td><td><b>Payment for invoice ${E(iv.no || '')}</b><small>${E(iv.title || '')}</small></td><td class="r"><b>${B.fmt(r.amount)}</b></td></tr></tbody></table>
    <div class="sum"><div class="w"><div class="lab">AMOUNT IN WORDS</div><p>${E(B.calc.words(r.amount))}</p><p style="margin-top:14px">${bal <= 0.005 ? '<span class="stamp">PAID IN FULL</span>' : `Balance still due on ${E(iv.no)}: <b>K${B.fmt(bal)}</b>`}</p></div><div class="tot"><div class="big"><span>AMOUNT RECEIVED<small>ZMW</small></span><b><em>K</em>${B.fmt(r.amount)}</b></div></div></div>
    <div class="lower">${terms(`Receipt. This confirms the payment above was received by ${s.company || 'Bandachi Enterprises'}.\nQueries. Quote receipt ${r.no} if you have any question about this payment.`)}${bank()}</div>
    ${sign(r.by || s.preparedBy, r.date, 'RECEIVED BY')}<p class="thanks">Thank you for your payment.</p>${foot()}</article>`;
  }
  if (kind === 'po') {
    const sp = B.get('suppliers', r.supplier) || {}, lines = r.lines.map(l => { const p = B.get('products', l.product) || {}; return { desc: p.name || l.desc || 'Item', detail: p.sku, qty: l.qty, unit: p.unit, price: l.cost }; });
    return `<article class="doc">${head()}<div class="ttl"><small>PLEASE SUPPLY</small><h1>Purchase order</h1></div>
    ${hd(`<small>SUPPLIER</small><h2 style="font-size:28px">${E(sp.name || '—')}</h2><p>${E(sp.country || '')}</p>`, '', [['ORDER NO.', r.no], ['DATE', B.d(r.date)], ['STATUS', r.status]])}
    ${table(lines)}${totals({ lines, vat: false }, 'ORDER TOTAL')}
    <div class="lower">${terms(`Deliver to ${s.headOffice.replace(/\n/g, ', ')}.\nQuote ${r.no} on your invoice and delivery note.`)}<div></div></div>
    ${sign(r.by || s.preparedBy, r.date, 'ORDERED BY', 'AUTHORISED')}${foot()}</article>`;
  }
  if (kind === 'waybill') { // delivery note: what was loaded, signed by the receiver
    const c = client(r.client), tr = B.get('trucks', r.truck) || {}, rows = (r.items || []).map(l => ({ desc: l.desc, detail: l.detail, qty: l.qty, unit: l.unit || '', price: 0 }));
    return `<article class="doc">${head()}<div class="ttl"><small>GOODS DISPATCHED</small><h1>Delivery note</h1></div>
    ${hd(`<small>FROM</small><h2>${E(r.from || '—')}</h2><p class="rt">to <b>${E(r.to || '—')}</b></p>`, '', [['NOTE NO.', r.no], ['DATE', B.d(r.date)], ['TRUCK', r.hireReg || tr.reg || '—'], ['DRIVER', r.drvName || B.name('staff', r.driver) || '—']])}
    <div class="parties">${party('DELIVER TO', c)}<div><div class="lab">ORDER</div><b>${E(r.po || '—')}</b>${r.trip ? `<p><span>Trip</span>${E(B.get('trips', r.trip)?.no || '')}</p>` : ''}</div></div>
    <table class="tbl"><thead><tr><th>NO.</th><th>DESCRIPTION</th><th class="r">QTY</th><th class="r">UNIT</th></tr></thead><tbody>${rows.map((l, i) => `<tr><td class="no">${B.pad(i + 1, 2)}</td><td><b>${E(l.desc)}</b>${l.detail ? `<small>${E(l.detail)}</small>` : ''}</td><td class="r">${E(l.qty)}</td><td class="r">${E(l.unit)}</td></tr>`).join('')}</tbody></table>
    <div class="lower">${terms(r.notes || 'Check the goods before signing. Note any damage or shortage on this delivery note.')}<div></div></div>
    ${sign(r.receivedBy || '', r.signedOn || r.date, 'RECEIVED BY (NAME AND SIGNATURE)', 'DRIVER SIGNATURE')}${foot()}</article>`;
  }
  if (kind === 'tripsheet') { // internal: one trip's costs, advances and profit
    const t = r, tr = B.get('trucks', t.truck) || {}, money = B.sees('money'), C = B.calc;
    const costs = [['Fuel', t.hired ? 0 : B.n(t.fuelL) * B.n(t.fuelPrice), t.fuelL ? `${t.fuelL} L at K${B.fmt(t.fuelPrice)}` : ''], ['Tolls', t.tolls], ['Driver allowances', t.allow], ['Border and clearing', t.border], ['Other', t.other], ...(t.hired ? [['Hired truck', t.hireCost, t.hireVendor]] : []), ...(t.costs || []).map(c => [c.cat, c.amount, [B.d(c.date), c.note].filter(Boolean).join(' · ')])].filter(c => B.n(c[1]));
    const adv = B.logi.tripAdv(t);
    return `<article class="doc">${head()}<div class="ttl"><small>FOR THE OFFICE</small><h1>Trip sheet</h1></div>
    ${hd(`<small>ROUTE</small><h2>${E(t.from)}</h2><p class="rt">to <b>${E(t.to)}</b></p>`, '', [['TRIP NO.', t.no], ['LEAVES', B.d(t.depart)], ['TRUCK', t.hired ? t.hireReg || 'Hired' : tr.reg || '—'], ['DRIVER', t.hired ? t.hireDriver || '—' : B.name('staff', t.driver) || '—']])}
    <div class="parties">${party('CLIENT', client(t.client))}<div><div class="lab">LOAD</div><b>${E(t.cargo || '—')}</b><p>${t.tonnes ? E(t.tonnes) + ' t' : ''}${t.po ? ` · PO ${E(t.po)}` : ''}</p><p><span>Km</span>${t.odoStart ? `${B.fmt(t.odoStart, 0)} to ${B.fmt(t.odoEnd, 0)}` : B.fmt(B.n(t.km) * 2, 0) + ' planned'}</p><p><span>POD</span>${t.pod ? 'Received' : 'Not yet'}</p></div></div>
    <table class="tbl"><thead><tr><th>NO.</th><th>TRIP COST</th><th class="r"></th><th class="r"></th><th class="r">AMOUNT ZMW</th></tr></thead><tbody>${costs.map((c, i) => `<tr><td class="no">${B.pad(i + 1, 2)}</td><td><b>${E(c[0])}</b>${c[2] ? `<small>${E(c[2])}</small>` : ''}</td><td></td><td></td><td class="r">${money ? B.fmt(c[1]) : '•••'}</td></tr>`).join('')}${adv.map(a => `<tr><td class="no">·</td><td><b>${a.kind === 'returned' ? 'Change returned by driver' : 'Advance given to driver'}</b><small>${B.d(a.date)}${a.note ? ' · ' + E(a.note) : ''}</small></td><td></td><td></td><td class="r">${money ? B.fmt(a.amount) : '•••'}</td></tr>`).join('')}</tbody></table>
    ${money ? `<div class="sum"><div class="w"><div class="lab">NOTES</div><p>${E(t.notes || '—')}</p></div><div class="tot"><div class="sl"><span>Freight</span><b>K${B.fmt(C.freightK(t))}</b></div><div class="sl"><span>Trip costs</span><b>K${B.fmt(C.tripCost(t))}</b></div><div class="big"><span>TRIP PROFIT</span><b><em>K</em>${B.fmt(C.tripProfit(t))}</b></div></div></div>` : ''}
    ${sign(B.name('staff', t.driver) || '', t.depart, 'DRIVER', 'OPERATIONS')}${foot()}</article>`;
  }
  if (kind === 'payslip') { // r = { run, line, staff }
    const l = r.line, st = r.staff || {}, row = (a, b) => `<tr><td>${a}</td><td class="r"><b>${B.fmt(b)}</b></td></tr>`;
    const earn = [['Basic pay', l.basic], ['Housing allowance', st.housing], ['Transport allowance', st.transport], ['Other allowances', st.other]].filter(x => B.n(x[1]));
    return `<article class="doc">${head()}<div class="ttl"><small>CONFIDENTIAL</small><h1>Payslip</h1></div>
    ${hd(`<small>${E((st.role || '').toUpperCase())}</small><h2 style="font-size:28px">${E(st.name || '')}</h2><p>${E(st.dept || '')}</p>`, '', [['PAY MONTH', B.monthName(r.run.month)], ['PAY DATE', B.d(r.run.date)], ['STAFF NO.', 'BEL-' + E(String(st.id || '').replace(/\D/g, '').padStart(3, '0'))]])}
    <div class="two"><div><div class="lab">EARNINGS</div><table class="tbl"><tbody>${earn.map(x => row(x[0], x[1])).join('')}${row('<b>Gross pay</b>', l.gross)}</tbody></table></div>
    <div><div class="lab">DEDUCTIONS</div><table class="tbl"><tbody>${row('PAYE to ZRA', l.paye)}${row(`NAPSA ${B.fmt(s.napsaRate, 0)}%`, l.napsa)}${row(`NHIMA ${B.fmt(s.nhimaRate, 0)}%`, l.nhima)}${row('<b>Total deductions</b>', l.paye + l.napsa + l.nhima)}</tbody></table></div></div>
    <div class="sum"><div class="w"><div class="lab">TAKE-HOME IN WORDS</div><p>${E(B.calc.words(l.net))}</p><p style="margin-top:12px;font-size:12px;color:#6a7690">Bandachi also pays NAPSA K${B.fmt(l.er?.napsa)}, NHIMA K${B.fmt(l.er?.nhima)} and the skills levy K${B.fmt(l.er?.sdl)} for you. These are not taken from your pay.</p></div><div class="tot"><div class="big"><span>TAKE-HOME PAY</span><b><em>K</em>${B.fmt(l.net)}</b></div></div></div>
    <div class="lower"><div class="terms"><div class="lab">DAYS AT WORK</div><p>${l.days ? `${l.days.present} days present, ${l.days.late} late, ${l.days.absent} absent.` : 'Not recorded.'}</p></div><div class="bank"><div class="lab">PAID INTO</div><h4>${E(st.bank || 'Bank not added yet')}</h4><small>ACCOUNT NUMBER</small><p>${st.accNo ? '•••• ' + E(String(st.accNo).slice(-4)) : '—'}</p><small>BRANCH</small><p>${E(st.branch || '—')}</p></div></div>
    ${sign(s.preparedBy, r.run.date, 'APPROVED BY', 'RECEIVED BY')}${foot()}</article>`;
  }
  if (kind === 'statement') { // r = { client, from, st, ages }
    const c = r.client, st = r.st, a = r.ages;
    return `<article class="doc">${head()}<div class="ttl"><small>ACCOUNT</small><h1>Statement</h1></div>
    ${hd(`<small>STATEMENT FOR</small><h2 style="font-size:28px">${E(c.name)}</h2><p>From ${E(B.d(r.from))} to ${E(B.d(B.today()))}</p>`, '', [['DATE', B.d(B.today())], ['PAYS WITHIN', `${c.terms || s.payDays} days`], ['BALANCE', 'K' + B.fmt(st.close)]])}
    <div class="two">${party('ACCOUNT HOLDER', c)}<div><div class="lab">HOW OLD THE BALANCE IS</div>${B.x.AGES.map(([k, l]) => `<p><span>${E(l)}</span>K${B.fmt(a[k])}</p>`).join('')}</div></div>
    <table class="tbl"><thead><tr><th>DATE</th><th>DETAILS</th><th class="r">INVOICED ZMW</th><th class="r">PAID ZMW</th><th class="r">BALANCE ZMW</th></tr></thead><tbody>
    <tr><td class="no">${E(B.d(r.from))}</td><td><b>Balance brought forward</b></td><td class="r"></td><td class="r"></td><td class="r"><b>${B.fmt(st.open)}</b></td></tr>
    ${st.rows.map(x => `<tr><td class="no">${E(B.d(x.date))}</td><td><b>${E(x.ref)}</b><small>${E(x.what)}</small></td><td class="r">${x.debit ? B.fmt(x.debit) : ''}</td><td class="r">${x.credit ? B.fmt(x.credit) : ''}</td><td class="r"><b>${B.fmt(x.bal)}</b></td></tr>`).join('')}</tbody></table>
    <div class="sum"><div class="w"><div class="lab">AMOUNT IN WORDS</div><p>${E(B.calc.words(Math.max(0, st.close)))}</p></div><div class="tot"><div class="sl"><span>Past due</span><b>K${B.fmt(a.total - a.now)}</b></div><div class="big"><span>BALANCE DUE</span><b><em>K</em>${B.fmt(st.close)}</b></div></div></div>
    <div class="lower">${terms('Please pay the past-due amount now and the rest by each invoice\'s due date.\nIf a payment is missing from this statement, send us the proof of payment.')}${bank()}</div>
    ${sign(s.preparedBy, B.today())}${foot()}</article>`;
  }
  if (kind === 'rfq') { // r = request, sup = supplier
    const sp = r.sup || {};
    return `<article class="doc">${head()}<div class="ttl"><small>PLEASE QUOTE</small><h1>Request for quotation</h1></div>
    ${hd(`<small>FOR</small><h2 style="font-size:26px">${E(r.title || 'Supply of goods')}</h2><p>Please reply by ${E(B.d(r.due))}</p>`, '', [['RFQ NO.', r.no], ['DATE', B.d(r.date)], ['REPLY BY', B.d(r.due)]])}
    <div class="two">${party('TO', sp)}<div><div class="lab">PLEASE INCLUDE</div><p>Unit price in kwacha, VAT shown separately, delivery time to Kitwe, and how long the price holds.</p></div></div>
    <table class="tbl"><thead><tr><th>NO.</th><th>ITEM</th><th class="r">QTY</th><th class="r">UNIT PRICE ZMW</th><th class="r">AMOUNT ZMW</th></tr></thead><tbody>${(r.items || []).map((it, i) => `<tr><td class="no">${B.pad(i + 1, 2)}</td><td><b>${E(it.desc)}</b></td><td class="r">${E(it.qty)}</td><td class="r"></td><td class="r"></td></tr>`).join('')}</tbody></table>
    <div class="lower">${terms('Send your quotation to the email below.\nPrices in Zambian kwacha unless agreed.')}<div class="bank"><div class="lab">REPLY TO</div><h4>${E(s.company)}</h4><small>EMAIL</small><p>${E(s.email)}</p><small>PHONE</small><p>${E(s.phones)}</p></div></div>
    ${sign(s.preparedBy, r.date)}${foot()}</article>`;
  }
  if (kind === 'cnote' || kind === 'dnote') { // credit note to a client, debit note to a supplier
    const cn = kind === 'cnote', iv = cn ? B.get('invoices', r.invoice) || {} : {}, who = cn ? client(r.client || iv.client) : B.get('suppliers', r.supplier) || {}, sub = B.n(r.amount), vat = r.vat ? B.round(sub * B.n(s.vatRate) / 100) : 0, tot = B.round(sub + vat);
    return `<article class="doc">${head()}<div class="ttl"><small>${cn ? 'SALES RETURN OR CREDIT' : 'PURCHASE RETURN'}</small><h1>${cn ? 'Credit note' : 'Debit note'}</h1></div>
    ${hd(`<small>${cn ? 'CREDIT TO' : 'DEBIT TO'}</small><h2 style="font-size:28px">${E(who.name || '—')}</h2><p>${cn ? `Against invoice ${E(iv.no || '—')}` : r.ref ? `Your ref ${E(r.ref)}` : ''}</p>`, '', [[cn ? 'CREDIT NOTE NO.' : 'DEBIT NOTE NO.', r.no || ''], ['DATE', B.d(r.date)], [cn ? 'INVOICE' : 'TPIN', cn ? iv.no || '—' : who.tpin || '—']])}
    <table class="tbl"><thead><tr><th>NO.</th><th>REASON</th><th class="r">AMOUNT ZMW</th></tr></thead><tbody><tr><td class="no">01</td><td><b>${E(r.reason || '')}</b></td><td class="r"><b>${B.fmt(sub)}</b></td></tr></tbody></table>
    <div class="sum"><div class="w"><div class="lab">AMOUNT IN WORDS</div><p>${E(B.calc.words(tot))}</p></div><div class="tot">${vat ? `<div class="sl"><span>Before VAT</span><b>K${B.fmt(sub)}</b></div><div class="sl"><span>VAT ${B.fmt(s.vatRate, 0)}%</span><b>K${B.fmt(vat)}</b></div>` : ''}<div class="big"><span>${cn ? 'CREDITED' : 'DEBITED'}</span><b><em>K</em>${B.fmt(tot)}</b></div></div></div>
    <div class="lower">${terms(cn ? `This amount is taken off what you owe Bandachi on invoice ${iv.no || ''}.` : 'Please take this amount off what Bandachi owes you, and send us your credit note.')}<div></div></div>
    ${sign(s.preparedBy, r.date, 'ISSUED BY', 'RECEIVED BY')}${foot()}</article>`;
  }
  if (kind === 'report') return `<article class="doc report">${head()}<div class="ttl"><small>${E(String(r.sub || '').toUpperCase())}</small><h1>${E(r.title)}</h1></div><div class="rep">${r.table || ''}</div>${foot()}</article>`;
  if (kind === 'blank') return `<article class="doc letter">${head()}<p class="tagl">Top-quality supply solutions tailored to the unique demands of a wide range of industries.<br><b>Rock drilling tools · Shotcreting systems · Pneumatic and hydraulic components · Water treatment solutions · Logistics</b></p><div style="flex:1"></div>${foot()}</article>`;
  if (kind === 'letter') {
    return `<article class="doc letter">${head()}<p class="tagl">Top-quality supply solutions tailored to the unique demands of a wide range of industries.<br><b>Rock drilling tools · Shotcreting systems · Pneumatic and hydraulic components · Water treatment solutions · Logistics</b></p><div style="margin-top:34px;display:flex;justify-content:space-between;font-size:12.5px"><div><div class="lab">OUR REF</div>${E(r.no)}</div><div style="text-align:right"><div class="lab">DATE</div>${E(B.dlong(r.date))}</div></div>
    <p style="margin:26px 0 0;font-size:13.5px;line-height:1.55">${nl(r.to)}</p>
    <p style="margin:22px 0 0;font-weight:700;font-size:14px;text-decoration:underline;text-underline-offset:3px">RE: ${E(String(r.subject || '').toUpperCase())}</p>
    <div style="margin-top:16px;font-size:13.5px;line-height:1.65">${String(r.body || '').split(/\n\n+/).map(p => `<p style="margin:0 0 12px">${nl(p)}</p>`).join('')}</div>
    ${B.letterSigners().map(p => `<div class="lsgc"><div class="lsgi" data-who="${p.who}"></div><b>${E(p.title.toUpperCase())} – ${E(p.name.toUpperCase())}</b><div class="lsgd" data-who="${p.who}">Date: ____________________</div></div>`).join('').replace(/^/, '<div class="lsg2">') + '</div>'}
    <div style="flex:1"></div>${foot()}</article>`;
  }
  return '';
};

// print in the offline copy; the preview frame blocks printing, so explain instead
// who signs letters: the Chairman (the admin account) and, once chosen in Settings, the Secretary from their own account
B.letterSigners = () => {
  const s = B.D.settings, out = [{ who: 'chair', title: s.chairTitle || 'Chairman', name: s.chairName || s.signName || s.preparedBy || 'Chairman' }];
  // which block comes first is set in Settings (Chairman first, or the Secretary first)
  if (s.secUser) out[s.signOrder === 'chair' ? 'push' : 'unshift']({ who: 'sec', title: s.secTitle || 'Secretary', name: s.secName || B.name('users', s.secUser) });
  return out;
};
B.print = html => {
  if (window.self !== window.top) {
    B.ui.dialog({ title: 'Printing works in the offline copy', text: 'This preview blocks printing. Open bandachi-system.html on the computer, then use Print or Save as PDF there.', cancel: '', ok: 'OK' });
    return;
  }
  let root = document.querySelector('.printroot');
  if (!root) { root = document.createElement('div'); root.className = 'printroot'; document.body.append(root); }
  root.innerHTML = html; document.body.classList.add('printing');
  setTimeout(() => { window.print(); document.body.classList.remove('printing'); }, 60);
};
// scale an A4 page to fit its box
B.fitDoc = wrap => { const d = wrap.querySelector('.doc'); if (!d) return; const s = Math.min(1, (wrap.clientWidth - 36) / 794); d.style.transform = `scale(${s})`; d.style.transformOrigin = 'top left'; wrap.querySelector('.docin').style.height = 1123 * s + 'px'; wrap.querySelector('.docin').style.width = 794 * s + 'px'; };
B.docView = html => `<div class="docwrap"><div class="docin" style="margin:0 auto">${html}</div></div>`;

// shared letterhead parts for documents built in other files (weekly reports)
B.docParts = { head, foot, hd };

})();