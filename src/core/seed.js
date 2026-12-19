/* core/seed */
(()=>{
/* Sample data. Compliance documents are Bandachi's real ones; everything else is made up for the demo. */
B.seed = () => {
  const d = B.blank(), T = B.today();
  let r = 7; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  const pick = a => a[Math.floor(rnd() * a.length)];
  const ago = n => B.addDays(T, -n);
  const id = p => p + B.uid();

  d.clients = [
    ['Kafue Ridge Mining Plc', 'Mining', 'Chingola', 'Procurement office'],
    ['Mwambashi Gold Resources', 'Mining', 'Kalulushi', 'Stores manager'],
    ['Nkana Valley Contractors', 'Construction', 'Kitwe', 'Project manager'],
    ['Northline Quarries Ltd', 'Construction', 'Ndola', 'Plant manager'],
    ['Sabina Cold Chain Foods', 'Food & agriculture', 'Lusaka', 'Logistics desk'],
    ['Copperline Agro Millers', 'Food & agriculture', 'Ndola', 'Operations'],
    ['Kasompe Solar Farms', 'Energy', 'Chingola', 'Site engineer'],
    ['Zamcrest Engineering', 'Engineering', 'Lusaka', 'Buyer'],
    ['Sample Agro Dealers Ltd', 'Food & agriculture', 'Lusaka', 'Purchasing']
  ].map(([name, sector, town, contact], i) => ({ id: 'c' + i, name, sector, town, contact, phone: '', email: '', terms: 30, fav: i < 2 }));
  B.clientData?.seed(d); // the real client on quotation 007487, in the private build only
  const C = d.clients.map(c => c.id);

  d.staff = [
    ['Brian Kaunda', 'Logistics manager', 'Logistics', 16500], ['Natasha Mwale', 'Accountant', 'Admin', 14200], ['Mapalo Sakala', 'Electrical engineer', 'Projects', 19800],
    ['Lameck Chileshe', 'Site supervisor', 'Projects', 11200], ['Precious Ngoma', 'Stores officer', 'Supply', 8600], ['Ruth Lungu', 'Office administrator', 'Admin', 7400],
    ['Emmanuel Chola', 'Logistics officer', 'Logistics', 9800],
    ['Mwila Banda', 'Driver', 'Logistics', 7800, 'Class E', B.addDays(T, 22)], ['Chanda Mulenga', 'Driver', 'Logistics', 7800, 'Class E', B.addDays(T, 410)],
    ['Joseph Phiri', 'Driver', 'Logistics', 7400, 'Class E', B.addDays(T, 260)], ['Bwalya Zulu', 'Driver', 'Logistics', 7400, 'Class D', B.addDays(T, 180)], ['Kelvin Tembo', 'Driver', 'Logistics', 6900, 'Class E', B.addDays(T, 600)]
  ].map(([name, role, dept, basic, lic, licExp], i) => ({ id: 's' + i, name, role, dept, bank: '', branch: '', accNo: '', basic, housing: Math.round(basic * 0.2), transport: 600, other: 0, start: ago(300 + i * 140), phone: '', lic: lic || '', licExp: licExp || '' }));
  const drivers = d.staff.filter(s => s.role === 'Driver').map(s => s.id);

  d.trucks = [
    ['BCK 4417 ZM', 'Scania R460', 'Refrigerated', 30, 412300], ['BCK 4418 ZM', 'Scania R460', 'Flatbed', 34, 389100], ['BDA 2290 ZM', 'MAN TGS 33.440', 'Tipper', 20, 251800],
    ['BDA 2291 ZM', 'MAN TGS 26.440', 'Tanker', 36, 298400], ['BBX 7752 ZM', 'Volvo FH 440', 'Lowbed', 50, 514700], ['BCZ 6620 ZM', 'Isuzu FVZ', 'Dropside', 10, 176500], ['BEF 1103 ZM', 'Toyota Hilux 2.8', 'Service vehicle', 1, 98200]
  ].map(([reg, model, type, cap, odo], i) => ({ id: 't' + i, reg, model, type, cap, odo, serviceKm: odo + [900, 6200, -350, 4100, 8800, 2600, 1200][i], roadTax: B.addDays(T, [10, 140, 200, 95, 260, 45, 300][i]), insurance: B.addDays(T, [190, -8, 120, 220, 70, 300, 150][i]), fitness: B.addDays(T, [28, 160, 90, 300, 120, 210, 330][i]), permit: B.addDays(T, [240, 60, 0, 180, 150, 0, 0][i]) || '', status: 'Available', driver: drivers[i % drivers.length] }));
  d.trucks.forEach(t => { if (t.type === 'Tipper' || t.type === 'Service vehicle' || t.type === 'Dropside') t.permit = ''; });

  const routes = [['Kitwe', 'Lusaka', 360], ['Lusaka', 'Mongu', 590], ['Kitwe', 'Solwezi', 270], ['Chingola', 'Kasumbalesa', 110], ['Ndola', 'Nakonde', 870], ['Kitwe', 'Chingola', 55], ['Lusaka', 'Livingstone', 480], ['Kitwe', 'Kapiri Mposhi', 200]];
  const cargo = { Refrigerated: ['Frozen chicken', 'Fresh produce', 'Dairy'], Flatbed: ['Copper cathodes', 'HDPE pipes', 'Drill steel', 'Cement'], Tipper: ['Crushed stone', 'Lime', 'River sand'], Tanker: ['Diesel', 'Process water'], Lowbed: ['Transformer 200kVA', 'Excavator', 'Shotcrete rig'], Dropside: ['Fertiliser', 'Maize', 'Mining reagents'] };
  const fp = d.settings.fuelPrice, inv = [], pays = [];
  for (let i = 0; i < 46; i++) {
    const tr = pick(d.trucks.slice(0, 6)), [from, to, km] = pick(routes), back = 175 - i * 3.6, dep = ago(Math.max(0, Math.round(back)));
    const litres = Math.round(km * 2 * (tr.type === 'Dropside' ? 26 : 40) / 100 * (0.92 + rnd() * 0.16));
    const days = km > 500 ? 3 : km > 250 ? 2 : 1, tolls = km > 300 ? 1240 : km > 150 ? 620 : 0, border = to === 'Kasumbalesa' || to === 'Nakonde' ? 3800 : 0;
    const rate = Math.ceil((litres * fp + days * 1100 + tolls + border) * (1.45 + rnd() * 0.2) / 100) * 100;
    const st = back > 9 ? 'Invoiced' : ['POD received', 'Delivered', 'In transit', 'In transit', 'Loading', 'Planned'][Math.min(5, Math.floor((9 - back) / 1.6))];
    const no = 'TR-' + B.pad(d.counters.trip++, 4), client = pick(C.slice(0, 8));
    const t = { id: id('tr'), no, client, from, to, km, truck: tr.id, driver: tr.driver, cargo: pick(cargo[tr.type]), tonnes: Math.round(tr.cap * (0.7 + rnd() * 0.3)), depart: dep, ret: B.addDays(dep, days * 2), status: st, rate, fuelL: litres, fuelPrice: fp, tolls, allow: days * 2 * d.settings.allowance, border, other: rnd() < 0.2 ? 450 : 0, pod: st === 'Invoiced' || st === 'POD received' };
    if (st === 'Invoiced') {
      const n = d.counters.invoice++, date = B.addDays(dep, days * 2 + 1);
      const iv = { id: id('iv'), no: 'INV-' + n, date, due: B.addDays(date, 30), client, division: 'Logistics', vat: true, trip: t.id, title: `${from} to ${to}`, lines: [{ desc: `Truck hire, ${from} to ${to}`, detail: `${t.cargo}, ${t.tonnes} t · trip ${no}`, qty: 1, unit: 'trip', price: rate }] };
      t.invoice = iv.id; inv.push(iv);
      const age = B.daysTo(date) * -1;
      if (age > 40 || (age > 20 && rnd() < 0.7)) pays.push({ iv, frac: 1, date: B.addDays(date, 18 + Math.round(rnd() * 20)) });
      else if (age > 34 && rnd() < 0.5) pays.push({ iv, frac: 0.5, date: B.addDays(date, 25) });
    }
    if (['In transit', 'Loading'].includes(st)) tr.status = 'On trip';
    d.trips.push(t);
  }
  d.trucks[2].status = 'Workshop';

  d.suppliers = [
    ['Ridgeway Drilling Supplies', 'South Africa', 'Rock drilling tools', 21], ['Kalahari Pumps & Valves', 'South Africa', 'Pumps and valves', 18], ['Copperfield Chemicals', 'Zambia', 'Mining chemicals', 5],
    ['Polypipe Africa', 'Zambia', 'HDPE pipes and fittings', 4], ['Voltline Power Equipment', 'UAE', 'Switchgear and transformers', 45], ['SunGrid Solar Wholesale', 'Zambia', 'Solar panels and batteries', 7], ['Railcore Spares', 'South Africa', 'Locomotive spares', 30]
  ].map(([name, country, cat, lead], i) => ({ id: 'sp' + i, name, country, cat, lead, contact: '', email: '', phone: '' }));
  const P = (sku, name, cat, unit, cost, price, stock, reorder, sup) => ({ id: 'p_' + sku, sku, name, cat, unit, cost, price, stock, reorder, supplier: 'sp' + sup });
  d.products = [
    P('RD-DTH4', 'DTH hammer 4 inch', 'Rock drilling tools', 'each', 18500, 26900, 6, 4, 0), P('RD-BB115', 'DTH button bit 115 mm', 'Rock drilling tools', 'each', 2350, 3600, 22, 15, 0), P('RD-TB45', 'Top hammer button bit 45 mm', 'Rock drilling tools', 'each', 640, 980, 140, 80, 0),
    P('RD-R32', 'Drill rod R32, 3.66 m', 'Rock drilling tools', 'each', 1900, 2850, 35, 20, 0), P('RD-SA32', 'Shank adapter R32', 'Rock drilling tools', 'each', 2200, 3300, 9, 10, 0),
    P('PU-SL43', 'Centrifugal slurry pump 4/3', 'Chemicals & pumps', 'each', 48000, 66000, 2, 2, 1), P('PU-PH65', 'Peristaltic hose pump 65 mm', 'Chemicals & pumps', 'each', 72000, 98500, 3, 1, 1), P('PU-AD2', 'Air diaphragm pump 2 inch', 'Chemicals & pumps', 'each', 21500, 31000, 5, 3, 1),
    P('CH-SIBX', 'Flotation collector SIBX, 25 kg', 'Chemicals & pumps', 'bag', 1150, 1620, 180, 100, 2), P('CH-DS200', 'Dust suppressant, 200 L drum', 'Chemicals & pumps', 'drum', 4800, 6900, 24, 10, 2),
    P('VF-GV150', 'Gate valve DN150 PN16', 'Valves & fittings', 'each', 6400, 8900, 12, 6, 1), P('VF-BF200', 'Butterfly valve DN200', 'Valves & fittings', 'each', 4900, 7100, 5, 6, 1), P('VF-BV2', 'Ball valve 2 inch, stainless', 'Valves & fittings', 'each', 1250, 1900, 40, 20, 1),
    P('HD-110', 'HDPE pipe 110 mm PN10, 6 m', 'HDPE', 'length', 1320, 1850, 220, 120, 3), P('HD-EF110', 'Electrofusion coupler 110 mm', 'HDPE', 'each', 210, 340, 300, 150, 3),
    P('HY-4SH1', 'Hydraulic hose 1 inch 4SH', 'Hoses & fittings', 'metre', 380, 560, 160, 100, 1), P('HY-JIC1', 'Crimp fitting JIC 1 inch', 'Hoses & fittings', 'each', 140, 230, 420, 200, 1),
    P('EL-VCB11', 'Vacuum circuit breaker panel 11 kV', 'Electrical power', 'each', 185000, 248000, 1, 1, 4), P('EL-TX200', 'Distribution transformer 200 kVA 11/0.4 kV', 'Electrical power', 'each', 210000, 285000, 2, 1, 4), P('EL-SVS100', 'Servo voltage stabiliser 100 kVA', 'Electrical power', 'each', 64000, 88000, 3, 2, 4),
    P('SO-550', 'Solar panel 550 W, tier 1', 'Renewable energy', 'each', 2150, 2950, 64, 40, 5), P('SO-LB5', 'Lithium battery 5 kWh', 'Renewable energy', 'each', 17500, 23900, 8, 6, 5),
    P('LO-TC', 'Locomotive turbocharger', 'Locomotive spares', 'each', 92000, 124000, 1, 1, 6), P('LO-BS', 'Composite brake shoe', 'Locomotive spares', 'each', 1450, 2100, 48, 30, 6), P('SC-ACC', 'Shotcrete accelerator, 25 kg', 'Shotcreting', 'bag', 690, 980, 96, 60, 2)
  ];
  const supplySales = [[0, ['RD-BB115', 12], ['RD-R32', 8]], [1, ['CH-SIBX', 60], ['PU-AD2', 1]], [3, ['RD-TB45', 80]], [0, ['VF-GV150', 4], ['HY-4SH1', 60]], [6, ['SO-550', 24], ['SO-LB5', 4]], [1, ['CH-DS200', 10]], [7, ['EL-SVS100', 1]], [0, ['PU-SL43', 1]], [2, ['HD-110', 90], ['HD-EF110', 60]], [1, ['LO-BS', 20]]];
  supplySales.forEach(([ci, ...items], i) => {
    const date = ago(160 - i * 15), n = d.counters.invoice++;
    const iv = { id: id('iv'), no: 'INV-' + n, date, due: B.addDays(date, 30), client: C[ci], division: 'Supply', vat: true, title: 'Supply of goods', lines: items.map(([sku, q]) => { const p = d.products.find(x => x.sku === sku); return { desc: p.name, detail: sku, qty: q, unit: p.unit, price: p.price, product: p.id }; }) };
    inv.push(iv); if (i < 8) pays.push({ iv, frac: 1, date: B.addDays(date, 24) });
  });

  d.projects = [
    ['PRJ-031', '11 kV substation upgrade', 0, 'Electrical (NCC 5E)', 'Chingola', 1850000, 1420000, 64, 'In progress', 150, 70],
    ['PRJ-032', 'HDPE water pipeline, 4.2 km', 2, 'HDPE pipeline', 'Kitwe', 920000, 690000, 38, 'In progress', 60, 75],
    ['PRJ-033', '250 kWp solar hybrid system', 5, 'Solar', 'Ndola', 1240000, 960000, 15, 'Mobilising', 15, 120],
    ['PRJ-029', 'Staff housing block, 4 units', 1, 'Building (NCC 6B)', 'Kalulushi', 2600000, 2050000, 82, 'In progress', 240, 40],
    ['PRJ-027', 'Underground shotcreting, decline 3', 1, 'Shotcreting', 'Kalulushi', 780000, 560000, 100, 'Completed', 200, -30]
  ].map(([code, name, ci, type, site, value, budget, progress, status, startAgo, endIn]) => ({ id: 'pj_' + code, code, name, client: C[ci], type, site, value, budget, progress, status, start: ago(startAgo), end: B.addDays(T, endIn), lead: 's2', notes: '' }));
  d.projects.forEach(p => {
    const steps = p.status === 'Completed' ? [0.3, 0.4, 0.3] : p.progress > 50 ? [0.3, 0.3] : p.progress > 20 ? [0.3] : [];
    steps.forEach((f, k) => { const date = B.addDays(p.start, 20 + k * 45), n = d.counters.invoice++; const iv = { id: id('iv'), no: 'INV-' + n, date, due: B.addDays(date, 30), client: p.client, division: 'Projects', project: p.id, vat: true, title: p.name, lines: [{ desc: `${p.name}: progress claim ${k + 1}`, detail: p.code, qty: 1, unit: 'claim', price: Math.round(p.value * f) }] }; inv.push(iv); if (B.daysTo(date) < -35) pays.push({ iv, frac: 1, date: B.addDays(date, 30) }); });
  });
  d.invoices = inv.sort((a, b) => b.date.localeCompare(a.date));
  d.payments = pays.map(({ iv, frac, date }) => { return { id: id('py'), no: 'RCT-' + d.counters.receipt++, invoice: iv.id, date: date > T ? T : date, method: pick(['Bank transfer', 'Bank transfer', 'Cheque', 'Mobile money']), ref: 'UBA' + Math.floor(rnd() * 9e6 + 1e6), frac }; });

  d.quotes = [
    { id: 'q7487', no: '007487', date: T, valid: B.addDays(T, 30), client: 'c8', division: 'Logistics', status: 'Sent', vat: false, kind: 'freight', from: 'Lusaka', to: 'Mongu', service: 'Refrigerated truck with cooling unit', label: 'Refrigerated freight', eyebrow: 'Cold chain delivery', lines: [{ desc: 'Refrigerated truck hire, Lusaka to Mongu', detail: 'Temperature-controlled truck with the cooling unit running for the whole trip.', qty: 1, unit: 'trip', price: 53500 }], terms: '' },
    { id: 'q7486', no: '007486', date: ago(3), valid: B.addDays(T, 27), client: 'c0', division: 'Supply', status: 'Sent', vat: true, kind: 'supply', label: 'Supply of goods', lines: [{ desc: 'DTH hammer 4 inch', detail: 'RD-DTH4', qty: 2, unit: 'each', price: 26900, product: 'p_RD-DTH4' }, { desc: 'DTH button bit 115 mm', detail: 'RD-BB115', qty: 10, unit: 'each', price: 3600, product: 'p_RD-BB115' }], terms: '' },
    { id: 'q7485', no: '007485', date: ago(9), valid: B.addDays(T, 21), client: 'c6', division: 'Projects', status: 'Accepted', vat: true, kind: 'project', label: 'Engineering works', lines: [{ desc: 'Supply and install 100 kVA servo voltage stabiliser', detail: 'Including cabling, earthing and commissioning', qty: 1, unit: 'job', price: 112000 }], terms: '' },
    { id: 'q7484', no: '007484', date: ago(20), valid: B.addDays(T, 10), client: 'c4', division: 'Logistics', status: 'Draft', vat: true, kind: 'freight', from: 'Lusaka', to: 'Livingstone', service: 'Refrigerated truck', label: 'Refrigerated freight', lines: [{ desc: 'Refrigerated truck hire, Lusaka to Livingstone', detail: 'Weekly run, price per trip', qty: 4, unit: 'trip', price: 31800 }], terms: '' }
  ];

  d.pos = [
    { id: 'po1', no: 'PO-0093', date: ago(40), supplier: 'sp0', status: 'Received', lines: [{ product: 'p_RD-BB115', qty: 20, cost: 2350 }, { product: 'p_RD-R32', qty: 20, cost: 1900 }] },
    { id: 'po2', no: 'PO-0094', date: ago(12), supplier: 'sp1', status: 'Ordered', lines: [{ product: 'p_VF-BF200', qty: 8, cost: 4900 }, { product: 'p_PU-SL43', qty: 2, cost: 48000 }] },
    { id: 'po3', no: 'PO-0095', date: ago(2), supplier: 'sp0', status: 'Draft', lines: [{ product: 'p_RD-SA32', qty: 12, cost: 2200 }] }
  ];

  const TI = (desc, qty, unit, sup, cost, price) => ({ desc, qty, unit, supplier: sup, cost, price });
  d.tenders = [
    { ref: 'MOD/VIN/0149/23-H1', title: 'Supply of hydraulic hoses and fittings to defence workshops', entity: 'Ministry of Defence', cat: 'Tools and general machinery', closeIn: 9, status: 'Preparing', progress: 55, security: 12800,
      items: [TI('Hydraulic hose 1 inch 4SH', 900, 'metre', 'sp1', 380, 540), TI('Crimp fittings JIC 1 inch', 1600, 'each', 'sp1', 140, 215), TI('Hose crimping machine, 2 inch', 1, 'each', 'sp1', 68000, 92000)], need: ['Tax clearance certificate', 'NAPSA compliance certificate', 'ZPPA supplier registration', 'Defence vendor clearance', 'PACRA annual return 2026'] },
    { ref: 'ZPPA-KCC-2026-114', title: 'Rehabilitation of water reticulation, Chamboli', entity: 'Kitwe City Council', cat: 'Building and construction', closeIn: -6, status: 'Evaluation', progress: 100, security: 29600,
      items: [TI('HDPE pipe 110 mm PN10, 6 m', 520, 'length', 'sp3', 1320, 1820), TI('Electrofusion couplers 110 mm', 640, 'each', 'sp3', 210, 330), TI('Gate valves DN150', 24, 'each', 'sp1', 6400, 8700), TI('Labour and trenching', 1, 'lot', '', 210000, 318000)], need: ['Tax clearance certificate', 'NCC Grade 6, Category B (building)', 'ZPPA supplier registration', 'NAPSA compliance certificate'] },
    { ref: 'ZPPA-MOH-2026-071', title: 'Solar backup systems for six rural health posts', entity: 'Ministry of Health, Copperbelt', cat: 'Electronic components', closeIn: -40, status: 'Delivering', progress: 45, security: 17200,
      items: [TI('Solar panel 550 W', 72, 'each', 'sp5', 2150, 2900), TI('Lithium battery 5 kWh', 18, 'each', 'sp5', 17500, 23400), TI('Hybrid inverter 5 kW', 6, 'each', 'sp5', 14200, 19800), TI('Installation per site', 6, 'site', '', 9000, 15500)], need: ['Tax clearance certificate', 'NCC Grade 5, Category E (electrical)', 'Engineering practising licence 2026, Class C3', 'ZPPA supplier registration'] },
    { ref: 'ZPPA-UNZA-2026-019', title: 'Supply of laboratory testing equipment', entity: 'University laboratory', cat: 'Laboratory and testing equipment', closeIn: -55, status: 'Lost', progress: 100, security: 0,
      items: [TI('Portable water analysis kit', 4, 'each', 'sp2', 38000, 52000), TI('Benchtop pH and conductivity meter', 6, 'each', 'sp2', 9800, 14100)], need: ['Tax clearance certificate', 'ZPPA supplier registration'] },
    { ref: 'KRM-T-2027-002', title: 'Industrial cleaning of concentrator plant', entity: 'Kafue Ridge Mining Plc', cat: 'Industrial cleaning services', closeIn: 21, status: 'Found', progress: 10, security: 0,
      items: [TI('High-pressure cleaning crew, per shift', 40, 'shift', '', 6200, 9400), TI('Dust suppressant, 200 L drum', 30, 'drum', 'sp2', 4800, 6800)], need: ['Tax clearance certificate', "Workers' compensation certificate", 'NAPSA compliance certificate'] }
  ].map((t, i) => ({ id: 'tn' + i, ref: t.ref, title: t.title, entity: t.entity, cat: t.cat, closing: B.addDays(T, t.closeIn), status: t.status, progress: t.progress, security: t.security, items: t.items, need: t.need, clarify: B.addDays(T, t.closeIn - 7), site: t.closeIn > 0 ? B.addDays(T, Math.max(1, t.closeIn - 5)) : '', owner: i % 2 ? 's0' : 's2', notes: '', log: [{ date: B.addDays(T, t.closeIn - 20), text: 'Bid documents bought and added' }] }));

  d.docs = B.clientData?.docs() || []; // Bandachi's own compliance papers, in the private build only

  // overheads, project costs and payroll for the past five months
  const months = B.calc.months(6);
  months.forEach((m, k) => {
    const day = k === 5 ? Math.min(+T.slice(8), 15) : 5;
    const ex = (div, cat, amount, payee, extra = {}) => d.expenses.push({ id: id('ex'), date: `${m}-${B.pad(day, 2)}`, division: div, cat, amount: Math.round(amount), payee, note: '', receipt: rnd() < 0.93 ? 'R' + Math.floor(rnd() * 9e4 + 1e4) : '', ...extra });
    ex('Admin', 'Rent', 12000, 'Bowmaker House, Kitwe'); ex('Admin', 'Rent', 9500, 'Corporate office, Lusaka'); ex('Admin', 'Utilities & internet', 3200 + rnd() * 900, 'ZESCO and ISP');
    ex('Logistics', 'Insurance', 14800, 'Fleet insurer'); ex('Logistics', 'Tracking', 2450, 'Fleet tracking');
    d.projects.filter(p => p.status !== 'Completed' || k < 3).forEach(p => ex('Projects', 'Project materials', p.budget * (0.06 + rnd() * 0.05), 'Various', { project: p.id }));
    ex('Supply', 'Freight & clearing', 6000 + rnd() * 9000, 'Clearing agent');
    if (k < 5) { const lines = d.staff.map(s => ({ staff: s.id, ...B.calc.pay(s) })); d.payroll.push({ id: id('pr'), month: m, date: `${m}-26`, lines, locked: true }); }
  });
  d.services = d.trucks.slice(0, 6).map((t, i) => ({ id: id('sv'), date: ago(20 + i * 18), truck: t.id, work: pick(['Full service and filters', 'Brake pads and drums', 'Tyres (4)', 'Gearbox repair', 'Cooling unit service']), garage: pick(['Kitwe Truck Centre', 'Lusaka Diesel Works']), cost: Math.round(4500 + rnd() * 21000), odo: t.odo - 2000 - i * 300 }));
  d.fuel = d.trips.filter(t => t.status !== 'Planned').slice(-24).map(t => ({ id: id('fu'), date: t.depart, truck: t.truck, litres: t.fuelL, price: t.fuelPrice, station: pick(['Puma Kitwe', 'Total Lusaka', 'Engen Ndola', 'Mount Meru Kapiri']), odo: 0, trip: t.id }));
  d.letters = [{ id: 'lt1', no: 'BEL/LTR/041', date: ago(4), to: 'The Procurement Manager\nKafue Ridge Mining Plc\nP.O. Box 21100, Chingola', subject: 'Introduction of Bandachi Enterprises Limited as a supplier', body: 'Dear Sir or Madam,\n\nWe write to introduce Bandachi Enterprises Limited, a citizen-owned Zambian company that supplies rock drilling tools, mining chemicals, pumps, valves, HDPE systems and electrical power equipment, and that moves cargo across Zambia and the region with its own fleet.\n\nWe hold current registrations with ZPPA, NCC (Grade 5 electrical and Grade 6 building) and the Engineering Registration Board. Our company profile is attached for your review.\n\nWe would welcome the chance to quote on your next requirement.\n\nYours faithfully,', sign: 'Nkonde Kapambwe', role: 'For: Bandachi Enterprises Limited' }];
  d.expenses.push({ id: id('ex'), date: ago(6), division: 'Logistics', cat: 'Repairs', amount: 38500, payee: 'Roadside mechanic, Kabwe', note: 'Clutch on BCK 4418 ZM', receipt: '' });
  B.seedAccess(d); B.seedWork(d); B.seedEnquiries(d); B.seedChat(d); B.seedJobs(d); B.seedLogi(d); B.x.seed(d); B.x2.seed(d);
  d.activity = [{ id: id('a'), at: new Date().toISOString(), text: 'Sample data loaded' }];
  return d;
};
B.seedFix = d => { // payments were seeded as fractions; turn them into amounts now that totals can be worked out
  d.payments.forEach(p => { if (p.frac != null) { const iv = d.invoices.find(i => i.id === p.invoice); p.amount = B.round(B.calc.totals(iv).total * p.frac); delete p.frac; } });
  // past pay runs are paid, except November's NHIMA, so the demo shows a statutory payment that is due
  d.payroll.forEach((r, k, all) => { const du = B.calc.dues(r); r.paid = {}; [...du.people, ...du.bodies].forEach(x => { if (!x.yearly && !(k === all.length - 1 && x.key === 'nhima')) r.paid[x.key] = r.date; }); });
};

})();