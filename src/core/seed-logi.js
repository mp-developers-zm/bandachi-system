/* core/seed-logi */
(()=>{
/* Sample logistics data for the demo: trailer, tracker links, driver licences, km readings on fuel, advances, tyres, Congo runs, hired trucks, parts, a truck loan, delivery notes */
B.seedLogi = d => {
  const T = B.today(), ago = n => B.addDays(T, -n), id = p => p + B.uid(), S = d.settings, H = h => { const x = new Date(Date.now() - h * 36e5); return `${B.ymd(x)}T${B.pad(x.getHours(), 2)}:${B.pad(x.getMinutes(), 2)}`; };
  const tr = d.trucks, drv = d.staff.filter(s => s.role === 'Driver');
  d.trucks.push({ id: 't7', reg: 'BDF 3315 ZM', model: 'Afrit tri-axle', type: 'Trailer', cap: 34, odo: 0, roadTax: B.addDays(T, 120), insurance: B.addDays(T, 200), fitness: B.addDays(T, 64), permit: '', status: 'Available', driver: '' });
  tr.slice(0, 6).forEach((t, i) => { t.kmpl = t.type === 'Dropside' ? 4 : t.type === 'Lowbed' ? 2.2 : 2.6; t.track = 'https://tracking.example.com/unit/' + t.reg.replace(/\s/g, ''); if (i === 4) t.serviceDate = B.addDays(T, 5); });
  drv.forEach((s, i) => { s.phone = '097' + (5400000 + i * 13711); s.licNo = 'ZM-DL-' + (40218 + i * 97); s.allowance = S.allowance; s.passport = i < 3; });
  // km on the clock for each fill, counted back from today's reading
  tr.forEach(t => { let odo = B.n(t.odo); d.fuel.filter(f => f.truck === t.id).sort((a, b) => b.date.localeCompare(a.date)).forEach(f => { f.odo = odo; const trip = d.trips.find(x => x.id === f.trip); odo -= B.n(trip?.km) * 2 || 400; }); });
  // a dollar-priced Congo trip and a trip done on a hired truck
  const live = d.trips.filter(t => ['In transit', 'Loading'].includes(t.status));
  d.trips.push({ id: id('tr'), no: 'TR-' + B.pad(d.counters.trip++, 4), client: 'c0', from: 'Chingola', to: 'Lubumbashi', km: 290, tonnes: 32, cargo: 'Copper cathodes', basis: 'Per tonne', unit: 95, currency: 'USD', fx: S.usdRate, rate: 3040, truck: 't1', trailer: 't7', driver: drv[1].id, depart: ago(1), ret: B.addDays(T, 2), status: 'In transit', fuelL: 240, fuelPrice: S.fuelPrice, tolls: 620, allow: 4 * S.allowance, border: 5200, other: 0, po: 'KRM-PO-77120', odoStart: B.n(tr[1].odo) - 120 });
  d.trips.push({ id: id('tr'), no: 'TR-' + B.pad(d.counters.trip++, 4), client: 'c3', from: 'Ndola', to: 'Solwezi', km: 320, tonnes: 30, cargo: 'Cement, 600 bags', basis: 'Per trip', currency: 'ZMW', rate: 24500, hired: false, truck: "t1", hireVendor: 'Kalulu Haulage', hireReg: 'BAH 9021 ZM', hireDriver: 'Peter Mumba', hireCost: 17800, depart: ago(3), ret: ago(1), status: 'Delivered', tolls: 0, allow: 0, border: 0, other: 0 });
  // advances given to drivers for live trips
  live.slice(0, 3).forEach((t, i) => d.advances.push({ id: id('ad'), driver: t.driver, trip: t.id, date: t.depart, amount: [2500, 1800, 3200][i], kind: 'given', note: 'Fuel top-up and allowance' }));
  d.advances.push({ id: id('ad'), driver: drv[3].id, date: ago(9), amount: 1500, kind: 'given', note: 'Border fees' }, { id: id('ad'), driver: drv[3].id, date: ago(6), amount: 400, kind: 'returned', note: 'Change brought back' });
  // tyres
  const brands = ['Bridgestone', 'Michelin', 'Double Coin', 'Firestone'];
  tr.slice(0, 5).forEach((t, i) => ['Steer left', 'Steer right', 'Drive 1 left out', 'Drive 1 right out'].forEach((pos, k) => d.tyres.push({ id: id('ty'), serial: `${['BS', 'MI', 'DC', 'FS'][k]}${23400 + i * 17 + k}`, brand: brands[k], size: '315/80R22.5', status: 'Fitted', truck: t.id, pos, fitOdo: B.n(t.odo) - [42000, 61000, 95000, 18000][(i + k) % 4], kmPrev: k === 2 ? 12000 : 0, date: ago(60 + i * 20 + k * 5), cost: [7900, 9400, 5600, 7200][k] })));
  d.tyres.push({ id: id('ty'), serial: 'DC23999', brand: 'Double Coin', size: '315/80R22.5', status: 'Spare', truck: '', pos: 'Spare wheel', fitOdo: 0, kmPrev: 0, date: ago(15), cost: 5600 });
  // Congo ⇄ Zambia runs (two arrived, one on the road, one at the border, one late, one planned)
  const run = (o) => ({ id: id('rn'), no: 'CZ-' + B.pad(d.counters.run++, 4), border: 'Kasumbalesa', agent: 'Copperbelt Clearing Ltd', resp: 'Brian Kaunda', respPhone: '0966100200', hist: [], ...o });
  const arrived = (dir, depH, hrs, t, dv) => run({ dir, from: dir === 'zc' ? 'Kitwe' : 'Lubumbashi', to: dir === 'zc' ? 'Lubumbashi' : 'Kitwe', depart: H(depH), departed: H(depH), arrived: H(depH - hrs), borderIn: H(depH - 5), borderOut: H(depH - 12), status: 'arrived', truck: t, driver: dv, cargo: dir === 'zc' ? 'Mining reagents, 30 t' : 'Copper concentrate, 34 t', client: 'c1', docRef: 'T1-' + (88100 + depH), appr: { name: 'Admin', at: H(depH + 2) }, hist: [{ at: H(depH), st: 'road', who: 'Emmanuel Chola' }, { at: H(depH - 5), st: 'border', who: 'Emmanuel Chola' }, { at: H(depH - hrs), st: 'arrived', who: 'Emmanuel Chola' }] });
  // hired trucks
  // parts store
  const part = (name, code, unit, min, fits, moves) => d.parts.push({ id: id('pt'), name, code, unit, min, fits, shelf: 'A' + (d.parts.length + 1), moves: moves.map(m => ({ at: B.uid(), ...m })) });
  part('Oil filter', 'SC-1873016', 'each', 4, 'Scania R460', [{ type: 'in', qty: 10, cost: 420, date: ago(50), supplier: 'Kitwe Truck Centre' }, { type: 'out', qty: 2, cost: 420, date: ago(40), truck: 't0', note: 'Service' }, { type: 'out', qty: 2, cost: 420, date: ago(20), truck: 't1', note: 'Service' }, { type: 'out', qty: 3, cost: 420, date: ago(8), truck: 't0', note: 'Service' }]);
  part('Brake pads, front axle set', 'MAN-81508206', 'set', 2, 'MAN TGS', [{ type: 'in', qty: 4, cost: 2850, date: ago(35), supplier: 'Lusaka Diesel Works', credit: true, due: ago(5) }, { type: 'out', qty: 1, cost: 2850, date: ago(30), truck: 't2', note: 'Brake job' }]);
  part('Engine oil 15W-40', 'OIL-20L', '20 L drum', 6, 'All trucks', [{ type: 'in', qty: 12, cost: 1650, date: ago(45), supplier: 'Puma Lubricants' }, { type: 'out', qty: 5, cost: 1650, date: ago(30), truck: 't4' }, { type: 'out', qty: 3, cost: 1650, date: ago(10), truck: 't3' }]);
  part('Air dryer cartridge', 'WAB-4324102227', 'each', 2, 'Scania, Volvo', [{ type: 'in', qty: 3, cost: 980, date: ago(25), supplier: 'Kitwe Truck Centre', credit: true, due: B.addDays(T, 10) }]);
  part('Fan belt', 'GT-6PK1873', 'each', 3, 'Isuzu FVZ', [{ type: 'in', qty: 4, cost: 310, date: ago(60), supplier: 'Kitwe Truck Centre' }, { type: 'out', qty: 2, cost: 310, date: ago(12), truck: 't5' }]);
  d.services[1] && Object.assign(d.services[1], { credit: true, due: B.addDays(T, 6) });
  // a truck loan
  d.loans.push({ id: id('ln'), lender: 'Zanaco Asset Finance', purpose: 'Volvo FH 440 and lowbed', principal: 1450000, rate: 24, months: 36, start: ago(400), account: 'AF-0098812', pays: Array.from({ length: 13 }, (_, k) => ({ date: B.ymd(new Date(B.date(ago(400)).getFullYear(), B.date(ago(400)).getMonth() + k + 1, B.date(ago(400)).getDate())), principal: Math.round(28000 + k * 620), interest: Math.round(29000 - k * 620) })) });
  // delivery notes for two delivered trips
  d.trips.filter(t => ['Delivered', 'POD received'].includes(t.status)).slice(0, 2).forEach((t, i) => { const w = { id: id('dn'), no: 'DN-' + B.pad(d.counters.dn++, 4), trip: t.id, client: t.client, date: t.depart, truck: t.truck, driver: t.driver, from: t.from, to: t.to, status: i ? 'Signed' : 'Delivered', items: [{ desc: t.cargo, qty: t.tonnes, unit: 'tonnes' }], po: t.po || '' }; if (i) Object.assign(w, { receivedBy: 'Stores clerk', signedOn: t.ret }); d.waybills.push(w); t.dn = w.id; });
};

})();